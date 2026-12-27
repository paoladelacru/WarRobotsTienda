import { ApiService, PiezaEmbargadaPayload } from '../shared/api.service';
import { ModalSistema } from '../shared/modal.service';
import { EventoLogChatarreria } from './chatarreria.model';
import { ChatarreriaView } from './chatarreria.view';

export class ChatarreriaController {
    private view: ChatarreriaView;
    private historialEventos: EventoLogChatarreria[] = [];
    private onCatalogoActualizado: (cambiarAChatarra?: boolean) => Promise<void> | void;

    constructor(onCatalogoActualizado: (cambiarAChatarra?: boolean) => Promise<void> | void) {
        this.view = new ChatarreriaView();
        this.onCatalogoActualizado = onCatalogoActualizado;

        this.vincularEventos();
        this.view.cargarPresetEmbargo();
        this.view.renderizarLog(this.historialEventos);
    }

    private vincularEventos(): void {
        this.view.btnAbrir.addEventListener('click', () => {
            this.abrirPanel();
        });

        this.view.btnCerrar.addEventListener('click', () => {
            this.view.cerrarModal();
        });

        this.view.tabStock.addEventListener('click', () => {
            this.view.cambiarPestana('stock');
        });

        this.view.tabEmbargo.addEventListener('click', () => {
            this.view.cambiarPestana('embargo');
        });

        this.view.btnPresetEmbargo.addEventListener('click', () => {
            this.view.cargarPresetEmbargo();
            this.view.mostrarMensajeEmbargo('Datos de combate cargados. Listo para enviar webhook.', true);
        });

        this.view.formStock.addEventListener('submit', (event) => {
            event.preventDefault();
            this.procesarReabastecimiento();
        });

        this.view.formEmbargo.addEventListener('submit', (event) => {
            event.preventDefault();
            this.procesarWebhookEmbargo();
        });
    }

    /**
     * Abre el modal y sincroniza la lista completa de SKUs desde el catálogo
     */
    public async abrirPanel(): Promise<void> {
        this.view.abrirModal();
        await this.sincronizarProductosSelector();
    }

    public async sincronizarProductosSelector(): Promise<void> {
        try {
            const catalogo = await ApiService.obtenerCatalogo({});
            this.view.poblarSelectorProductos(catalogo.items);
        } catch (error) {
            const msg = error instanceof Error ? error.message : 'No se pudo cargar la lista de productos.';
            this.view.mostrarMensajeStock(msg, false);
            await ModalSistema.error('Error al Cargar Inventario', msg);
        }
    }

    /**
     * Ejecuta la API 07: PUT /api/v1/tienda/stock/actualizar
     */
    private async procesarReabastecimiento(): Promise<void> {
        const sku = this.view.selectSku.value.trim();
        const unidadesNuevas = Number(this.view.inputUnidades.value);

        if (!sku) {
            const msg = 'Selecciona un producto válido del inventario.';
            this.view.mostrarMensajeStock(msg, false);
            void ModalSistema.advertencia('Dato Requerido', msg);
            return;
        }

        if (!Number.isFinite(unidadesNuevas) || unidadesNuevas <= 0) {
            const msg = 'Ingresa una cantidad de unidades mayor a 0.';
            this.view.mostrarMensajeStock(msg, false);
            void ModalSistema.advertencia('Cantidad Inválida', msg);
            return;
        }

        try {
            this.view.btnRestock.disabled = true;
            this.view.btnRestock.textContent = 'Actualizando stock...';

            const respuesta = await ApiService.reabastecerStock(sku, unidadesNuevas);

            this.view.mostrarMensajeStock(
                `✅ Stock actualizado para ${respuesta.sku}. Nuevo stock disponible: ${respuesta.nuevo_stock} unidades.`,
                true
            );

            this.registrarEvento(
                'STOCK',
                `Reabastecimiento ${respuesta.sku}`,
                `+${unidadesNuevas} unidades añadidas (Total: ${respuesta.nuevo_stock}).`
            );

            await this.sincronizarProductosSelector();
            await this.onCatalogoActualizado(false);
        } catch (error) {
            const msg = error instanceof Error ? error.message : 'Error al reabastecer stock';
            this.view.mostrarMensajeStock(msg, false);
            await ModalSistema.error('Error al Reabastecer Stock', msg);
        } finally {
            this.view.btnRestock.disabled = false;
            this.view.btnRestock.textContent = 'Actualizar Inventario';
        }
    }

    /**
     * Ejecuta la API 08: POST /api/v1/tienda/eventos/embargo
     */
    private async procesarWebhookEmbargo(): Promise<void> {
        const robotId = this.view.inputRobotId.value.trim();
        const nombreItem = this.view.inputNombreItem.value.trim();
        const tipo = this.view.selectTipoPieza.value as PiezaEmbargadaPayload['tipo'];
        const durabilidad = Number(this.view.inputDurabilidad.value);
        const fuerza = Number(this.view.inputFuerza.value);
        const defensa = Number(this.view.inputDefensa.value);
        const precioLista = Number(this.view.inputPrecioLista.value);
        const imagenUrl = this.view.inputImagenUrl.value.trim();
        const descripcion = this.view.inputDescripcion.value.trim();

        if (!robotId || !nombreItem || !imagenUrl) {
            const msg = 'Completa robot_id, nombre de pieza e imagen URL.';
            this.view.mostrarMensajeEmbargo(msg, false);
            void ModalSistema.advertencia('Campos Incompletos', msg);
            return;
        }

        if (!Number.isFinite(durabilidad) || durabilidad < 0 || durabilidad > 100) {
            const msg = 'La durabilidad (HP) debe estar entre 0 y 100.';
            this.view.mostrarMensajeEmbargo(msg, false);
            void ModalSistema.advertencia('Durabilidad Inválida', msg);
            return;
        }

        if (!Number.isFinite(precioLista) || precioLista < 1) {
            const msg = 'El precio de lista debe ser al menos 1 CR.';
            this.view.mostrarMensajeEmbargo(msg, false);
            void ModalSistema.advertencia('Precio Inválido', msg);
            return;
        }

        const pieza: PiezaEmbargadaPayload = {
            nombre_item: nombreItem,
            tipo,
            fuerza_bono: Math.min(200, Math.max(0, fuerza || 0)),
            defensa_bono: Math.min(200, Math.max(0, defensa || 0)),
            durabilidad_actual: durabilidad,
            precio_lista: precioLista,
            imagen_url: imagenUrl,
            descripcion: descripcion || `Pieza embargada del robot ${robotId}.`
        };

        try {
            this.view.btnEmbargo.disabled = true;
            this.view.btnEmbargo.textContent = 'Enviando Webhook M4...';

            const respuesta = await ApiService.enviarWebhookEmbargo(robotId, [pieza]);

            if (respuesta.recibido) {
                this.view.mostrarMensajeEmbargo(
                    `✅ Embargo recibido (recibido: true). '${nombreItem}' ingresó a La Chatarrería.`,
                    true
                );

                this.registrarEvento(
                    'EMBARGO',
                    `Robot ${robotId} embargado`,
                    `Pieza '${nombreItem}' (${durabilidad}% HP) publicada en La Chatarrería.`
                );

                await this.sincronizarProductosSelector();
                await this.onCatalogoActualizado(true);
            }
        } catch (error) {
            const msg = error instanceof Error ? error.message : 'Error al procesar webhook de embargo';
            this.view.mostrarMensajeEmbargo(msg, false);
            await ModalSistema.error('Error en Webhook de Embargo', msg);
        } finally {
            this.view.btnEmbargo.disabled = false;
            this.view.btnEmbargo.textContent = 'Simular Webhook de Embargo';
        }
    }

    private registrarEvento(tipo: 'STOCK' | 'EMBARGO', titulo: string, detalle: string): void {
        const hora = new Date().toLocaleTimeString('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });

        this.historialEventos.unshift({ tipo, titulo, detalle, hora });
        if (this.historialEventos.length > 6) {
            this.historialEventos = this.historialEventos.slice(0, 6);
        }
        this.view.renderizarLog(this.historialEventos);
    }
}
