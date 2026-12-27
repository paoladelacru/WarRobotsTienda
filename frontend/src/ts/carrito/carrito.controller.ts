import { ProductoFrontend, ApiService } from '../shared/api.service';
import { ModalSistema } from '../shared/modal.service';
import { ItemCarrito, ResumenCarrito } from './carrito.model';
import { CarritoView } from './carrito.view';

export class CarritoController {
    private view: CarritoView;
    private items: ItemCarrito[] = [];
    private cuponActivo: { codigo: string; descuento: number } | null = null;
    private saldoActual: number = 1000;
    private onCompraExitosa?: () => Promise<void> | void;
    private readonly STORAGE_KEY = 'warbots_cart_data';

    constructor(onCompraExitosa?: () => Promise<void> | void) {
        this.view = new CarritoView();
        this.onCompraExitosa = onCompraExitosa;
        this.cargarDeStorage();
        this.vincularEventos();
        this.actualizarTodo();
        void this.sincronizarSaldo();
    }

    /**
     * Sincroniza la billetera visual del encabezado con el saldo real del backend
     */
    private async sincronizarSaldo(): Promise<void> {
        try {
            const respuesta = await ApiService.obtenerSaldo();
            this.actualizarSaldoUI(respuesta.saldo);
        } catch {
            this.actualizarSaldoUI(this.saldoActual);
        }
    }

    private actualizarSaldoUI(nuevoSaldo: number): void {
        this.saldoActual = nuevoSaldo;
        const balanceElem = document.getElementById('wallet-balance');
        if (balanceElem) {
            balanceElem.textContent = `$${nuevoSaldo.toLocaleString()} CR`;
        }
    }

    /**
     * Vincula los clics de los botones principales del modal
     */
    private vincularEventos(): void {
        // Abrir y cerrar modal
        this.view.btnAbrir.addEventListener('click', () => this.view.abrirModal());
        this.view.btnCerrar.addEventListener('click', () => this.view.cerrarModal());

        // Botón para aplicar cupón de descuento (API 04)
        this.view.btnCupon.addEventListener('click', () => this.aplicarCupon());

        // Botón para vaciar todo el carrito
        this.view.btnVaciar.addEventListener('click', () => this.vaciarCarrito());

        // Botón para confirmar compra final (Checkout APIs 02 y 03)
        this.view.btnComprar.addEventListener('click', () => this.procesarCheckout());
    }

    /**
     * Agrega un robot o componente al carrito desde el catálogo
     */
    public agregarProducto(producto: ProductoFrontend): void {
        const itemExistente = this.items.find(i => i.producto.sku === producto.sku);

        if (itemExistente) {
            // Regla oficial: la chatarra es pieza única embargada
            if (producto.es_chatarra) {
                void ModalSistema.advertencia(
                    'Pieza Única de Chatarrería',
                    `La pieza de chatarra '${producto.nombre_item}' es única. No puedes añadir más de 1 unidad.`
                );
                return;
            }

            // Validar stock disponible
            if (itemExistente.cantidad >= producto.stock_disponible) {
                void ModalSistema.advertencia(
                    'Stock Insuficiente',
                    `No hay más unidades disponibles de este componente (Stock: ${producto.stock_disponible}).`
                );
                return;
            }

            itemExistente.cantidad += 1;
        } else {
            this.items.push({ producto, cantidad: 1 });
        }

        this.guardarEnStorage();
        this.actualizarTodo();
        this.view.abrirModal(); // Abre el modal automáticamente para darle feedback al piloto
    }

    /**
     * Incrementa la cantidad de un ítem
     */
    public incrementar(sku: string): void {
        const item = this.items.find(i => i.producto.sku === sku);
        if (item && item.cantidad < item.producto.stock_disponible) {
            item.cantidad += 1;
            this.guardarEnStorage();
            this.actualizarTodo();
        }
    }

    /**
     * Disminuye la cantidad o lo elimina si llega a 0
     */
    public decrementar(sku: string): void {
        const item = this.items.find(i => i.producto.sku === sku);
        if (item) {
            item.cantidad -= 1;
            if (item.cantidad <= 0) {
                this.eliminar(sku);
                return;
            }
            this.guardarEnStorage();
            this.actualizarTodo();
        }
    }

    /**
     * Elimina un producto por completo del carrito
     */
    public eliminar(sku: string): void {
        this.items = this.items.filter(i => i.producto.sku !== sku);
        this.guardarEnStorage();
        this.actualizarTodo();
    }

    /**
     * Vacía todo el carrito
     */
    public vaciarCarrito(): void {
        if (this.items.length === 0) return;
        this.items = [];
        this.cuponActivo = null;
        this.view.limpiarCupon();
        this.guardarEnStorage();
        this.actualizarTodo();
    }

    /**
     * Valida el cupón ingresado con el backend de compras (API 04)
     */
    private async aplicarCupon(): Promise<void> {
        const codigo = this.view.inputCupon.value.trim();
        if (!codigo) {
            this.view.mostrarMensajeCupon('Por favor ingresa un código de cupón.', false);
            return;
        }

        const resumen = this.calcularResumen();
        if (resumen.totalBruto <= 0) {
            this.view.mostrarMensajeCupon('Agrega productos al carrito antes de aplicar un cupón.', false);
            return;
        }

        try {
            // Llamada al backend con la intercepción AOP de @ValidarMonto
            const resultado = await ApiService.validarCupon(codigo, resumen.totalBruto);
            if (resultado.valido) {
                this.cuponActivo = { codigo, descuento: resultado.descuento_aplicado };
                this.view.mostrarMensajeCupon(resultado.mensaje || '¡Cupón aplicado!', true);
                this.actualizarTodo();
            }
        } catch (error) {
            this.cuponActivo = null;
            this.view.mostrarMensajeCupon(error instanceof Error ? error.message : 'Error al validar cupón', false);
            this.actualizarTodo();
        }
    }

    /**
     * Procesa la compra de todos los ítems consumiendo las APIs 02 y 03
     */
    private async procesarCheckout(): Promise<void> {
        if (this.items.length === 0) {
            void ModalSistema.advertencia('Carrito Vacío', 'El carrito está vacío.');
            return;
        }

        const resumen = this.calcularResumen();

        // Validación preventiva antes de confirmar o enviar peticiones parciales
        if (resumen.totalNeto > this.saldoActual) {
            await ModalSistema.error(
                'Saldo Insuficiente',
                `No tienes créditos suficientes para realizar esta compra.\n\nSaldo disponible: $${this.saldoActual.toLocaleString()} CR\nTotal del carrito: $${resumen.totalNeto.toLocaleString()} CR\nTe faltan: $${(resumen.totalNeto - this.saldoActual).toLocaleString()} CR`
            );
            return;
        }

        const confirmar = await ModalSistema.confirmar(
            'Confirmar Compra',
            `¿Deseas confirmar la compra por un total de $${resumen.totalNeto.toLocaleString()} CR?`
        );
        if (!confirmar) return;

        try {
            this.view.btnComprar.disabled = true;
            this.view.btnComprar.textContent = 'Procesando con Microservicio...';

            let ultimoSaldo = this.saldoActual;
            const recibos: string[] = [];
            const cuponCodigo = this.cuponActivo?.codigo;

            // Procesamos cada ítem según su origen (Fábrica vs Chatarra)
            for (const item of this.items) {
                if (item.producto.es_chatarra) {
                    // API 03: Compra de Chatarra
                    const res = await ApiService.comprarEnChatarra(item.producto.sku, 'piloto-nacho', cuponCodigo);
                    recibos.push(`• ${item.producto.nombre_item}: TX ${res.transaccion_id}`);
                    if (res.saldo !== undefined) ultimoSaldo = res.saldo;
                } else {
                    // API 02: Compra de Fábrica
                    const res = await ApiService.comprarEnFabrica(item.producto.sku, item.cantidad, 'piloto-nacho', cuponCodigo);
                    recibos.push(`• ${item.producto.nombre_item} (x${item.cantidad}): TX ${res.transaccion_id}`);
                    if (res.saldo !== undefined) ultimoSaldo = res.saldo;
                }
            }

            // Actualizar la billetera visual en el encabezado
            this.actualizarSaldoUI(ultimoSaldo);

            await ModalSistema.exito(
                '¡Compra Exitosa en WAR-BOTS!',
                `Transacciones registradas:\n${recibos.join('\n')}\n\nNuevo Saldo Piloto: $${ultimoSaldo.toLocaleString()} CR`
            );

            // Limpiar carrito tras la compra exitosa
            this.items = [];
            this.cuponActivo = null;
            this.view.limpiarCupon();
            this.guardarEnStorage();
            this.actualizarTodo();
            this.view.cerrarModal();

            if (this.onCompraExitosa) {
                await this.onCompraExitosa();
            }

        } catch (error) {
            await this.sincronizarSaldo();
            await ModalSistema.error(
                'Compra Denegada',
                error instanceof Error ? error.message : 'Error desconocido'
            );
        } finally {
            this.view.btnComprar.disabled = false;
            this.view.btnComprar.textContent = 'Confirmar Compra';
        }
    }

    /**
     * Calcula los totales financieros
     */
    private calcularResumen(): ResumenCarrito {
        const totalBruto = this.items.reduce((acc, item) => acc + (item.producto.precio_final * item.cantidad), 0);
        const cantidadTotal = this.items.reduce((acc, item) => acc + item.cantidad, 0);
        const descuento = this.cuponActivo ? this.cuponActivo.descuento : 0;
        const totalNeto = Math.max(0, totalBruto - descuento);

        return {
            items: this.items,
            totalBruto,
            descuento,
            totalNeto,
            cantidadTotal,
            cuponCodigo: this.cuponActivo?.codigo
        };
    }

    /**
     * Sincroniza la vista completa
     */
    private actualizarTodo(): void {
        const resumen = this.calcularResumen();
        this.view.actualizarBadge(resumen.cantidadTotal);
        this.view.renderizarItems(resumen, {
            onIncrementar: (sku) => this.incrementar(sku),
            onDecrementar: (sku) => this.decrementar(sku),
            onEliminar: (sku) => this.eliminar(sku)
        });
        this.view.actualizarTotales(resumen);
    }

    /**
     * Persistencia en el navegador (localStorage)
     */
    private guardarEnStorage(): void {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.items));
    }

    private cargarDeStorage(): void {
        try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            if (data) {
                this.items = JSON.parse(data);
            }
        } catch {
            this.items = [];
        }
    }
}