import { ValidarMonto } from '../../shared/decorators/monto.decorator';
import {
    ValidarCuponRequest,
    ValidarCuponResponse,
    CompraFabricaRequest,
    CompraFabricaResponse,
    CompraChatarraRequest,
    CompraChatarraResponse,
    HistorialResponse,
    TransaccionCompra
} from '../../shared/models/compras';
import { ProductoRepository } from '../../shared/persistence/data/producto.repository';

const CUPONES_VALIDOS: Record<string, number> = {
    'WARBOTS10': 10,   // 10% de descuento
    'YISHENG20': 20,   // 20% de descuento especial
    'TITAN50': 50      // 50% de descuento
};

export class CompraService {
    @ValidarMonto('monto_carrito')
    public static validarCupon(datos: ValidarCuponRequest): ValidarCuponResponse {
        const codigo = datos.cupon_codigo.trim().toUpperCase();
        const porcentaje = CUPONES_VALIDOS[codigo]; const montoBase = datos.monto_carrito;

        if (!porcentaje) {
            return {
                valido: false,
                descuento_aplicado: 0,
                monto_final: datos.monto_carrito,
                mensaje: `El cupón '${codigo}' no es valido o ha expirado.`
            };
        }

        const descuento = Math.round((datos.monto_carrito * porcentaje) / 100);
        const nuevoTotal = Math.max(0, datos.monto_carrito - descuento);

        return {
            valido: true,
            descuento_aplicado: descuento,
            monto_final: nuevoTotal,
            mensaje: `Cupón '${codigo}' aplicado con total éxito (-${porcentaje}%).`
        };
    }


    // Almacén en memoria de transacciones y saldos simulados (hasta integrar M3)
    private static transacciones: TransaccionCompra[] = [];
    private static readonly SALDO_INICIAL = 1000;
    private static saldosJugadores: Map<string, number> = new Map();

    /**
     * Obtiene el saldo actual simulado de un piloto (inicializa en $1.000 CR)
     */
    public static obtenerSaldoJugador(jugador_id: string): number {
        if (!this.saldosJugadores.has(jugador_id)) {
            this.saldosJugadores.set(jugador_id, this.SALDO_INICIAL);
        }
        return this.saldosJugadores.get(jugador_id) ?? this.SALDO_INICIAL;
    }

    /**
     * Calcula el monto final aplicando un cupón si fue proporcionado
     */
    public static calcularCostoConCupon(costoBruto: number, cuponCodigo?: string): number {
        if (!cuponCodigo || cuponCodigo.trim() === '') {
            return costoBruto;
        }
        const codigo = cuponCodigo.trim().toUpperCase();
        const porcentaje = CUPONES_VALIDOS[codigo];
        if (!porcentaje) {
            throw new Error(`El cupón '${codigo}' no es válido o ha expirado.`);
        }
        const descuento = Math.round((costoBruto * porcentaje) / 100);
        return Math.max(0, costoBruto - descuento);
    }

    /**
     * Verifica que el piloto tenga saldo suficiente y descuenta el monto.
     * Si el saldo es insuficiente, registra el rechazo y niega la compra antes de tocar inventario.
     */
    public static verificarYDescontarSaldo(
        jugador_id: string,
        monto: number,
        sku: string,
        cantidad: number,
        origen: 'FABRICA' | 'CHATARRA'
    ): number {
        const saldoActual = this.obtenerSaldoJugador(jugador_id);

        if (saldoActual < monto) {
            this.transacciones.push({
                transaccion_id: `TX-REJ-${Date.now()}`,
                jugador_id,
                sku,
                cantidad,
                monto,
                fecha: new Date().toISOString(),
                origen,
                estado: 'RECHAZADA'
            });

            throw new Error(
                `Saldo insuficiente para completar la compra. Saldo disponible: $${saldoActual} CR, total requerido: $${monto} CR.`
            );
        }

        const nuevoSaldo = saldoActual - monto;
        this.saldosJugadores.set(jugador_id, nuevoSaldo);
        return nuevoSaldo;
    }

    /**
     * Registra una transacción completada en el historial de M1
     */
    public static registrarTransaccion(transaccion: TransaccionCompra): void {
        this.transacciones.push(transaccion);
    }


    @ValidarMonto('cantidad')
    public static async comprarEnFabrica(datos: CompraFabricaRequest): Promise<CompraFabricaResponse> {

        const producto = await ProductoRepository.obtenerPorSku(datos.sku);

        if (!producto) {
            throw new Error(`El producto con SKU '${datos.sku}' no existe en el catálogo.`);
        }


        if (producto.es_chatarra) {
            throw new Error(`El ítem '${datos.sku}' es de La Chatarrería. Usa la API de compra de chatarra.`);
        }


        if (producto.stock_disponible < datos.cantidad) {
            throw new Error(`Stock insuficiente. Disponibles: ${producto.stock_disponible}, solicitados: ${datos.cantidad}`);
        }


        const costoBruto = producto.precio_final * datos.cantidad;
        const costoFinal = this.calcularCostoConCupon(costoBruto, datos.cupon_codigo);

        // Validar y descontar saldo ANTES de modificar el inventario
        const nuevoSaldo = this.verificarYDescontarSaldo(
            datos.jugador_id,
            costoFinal,
            datos.sku,
            datos.cantidad,
            'FABRICA'
        );

        producto.stock_disponible -= datos.cantidad;
        const todosLosProductos = await ProductoRepository.obtenerTodos();
        const index = todosLosProductos.findIndex(p => p.sku === producto.sku);
        if (index !== -1) {
            todosLosProductos[index] = producto;
            await ProductoRepository.guardarTodos(todosLosProductos);
        }


        const transaccionId = `TX-FAB-${Date.now()}`;
        const nuevaTransaccion: TransaccionCompra = {
            transaccion_id: transaccionId,
            jugador_id: datos.jugador_id,
            sku: datos.sku,
            cantidad: datos.cantidad,
            monto: costoFinal,
            fecha: new Date().toISOString(),
            origen: 'FABRICA',
            estado: 'COMPLETADA',
            saldo: nuevoSaldo
        };
        this.transacciones.push(nuevaTransaccion);

        console.log(`[Compra Fábrica] Compra exitosa. Transacción: ${transaccionId}, Monto: $${costoFinal}, Saldo restante: $${nuevoSaldo}`);

        return {
            transaccion_id: transaccionId,
            estado: 'COMPLETADA',
            saldo: nuevoSaldo
        };
    }

    public static async comprarEnChatarra(datos: CompraChatarraRequest): Promise<CompraChatarraResponse> {

        const todosLosProductos = await ProductoRepository.obtenerTodos();
        const producto = todosLosProductos.find(p =>
            p.sku === datos.item_chatarra_id || String(p._id) === datos.item_chatarra_id
        );

        if (!producto) {
            throw new Error(`La pieza de chatarra con ID '${datos.item_chatarra_id}' no fue encontrada.`);
        }

        if (!producto.es_chatarra) {
            throw new Error(`El ítem '${producto.sku}' no es chatarra. Usa la API de compra de fábrica.`);
        }

        if (producto.stock_disponible <= 0) {
            throw new Error(`La pieza de chatarra con ID '${producto.sku}' ya fue vendida.`);
        }

        const costoFinal = this.calcularCostoConCupon(producto.precio_final, datos.cupon_codigo);

        // Validar y descontar saldo ANTES de modificar el inventario
        const nuevoSaldo = this.verificarYDescontarSaldo(
            datos.jugador_id,
            costoFinal,
            producto.sku,
            1,
            'CHATARRA'
        );

        producto.stock_disponible -= 1;
        const index = todosLosProductos.findIndex(p => p.sku === producto.sku);
        if (index !== -1) {
            todosLosProductos[index] = producto;
            await ProductoRepository.guardarTodos(todosLosProductos);
        }

        const transaccionId = `TX-CHAT-${Date.now()}`;
        const nuevaTransaccion: TransaccionCompra = {
            transaccion_id: transaccionId,
            jugador_id: datos.jugador_id,
            sku: producto.sku,
            cantidad: 1,
            monto: costoFinal,
            fecha: new Date().toISOString(),
            origen: 'CHATARRA',
            estado: 'COMPLETADA',
            saldo: nuevoSaldo
        };
        this.transacciones.push(nuevaTransaccion);
        console.log(`[Compra Chatarra] Compra exitosa. Transacción: ${transaccionId}, Pieza: ${producto.sku}, Saldo restante: $${nuevoSaldo}`);

        return {
            transaccion_id: transaccionId,
            origen: 'CHATARRERIA',
            estado: 'COMPLETADA',
            saldo: nuevoSaldo
        };
    }

    public static obtenerHistorial(jugador_id: string): HistorialResponse {
        const comprasDelJugador = this.transacciones.filter(t => t.jugador_id === jugador_id && t.estado === 'COMPLETADA').map(t => ({
            sku: t.sku,
            fecha: t.fecha,
            monto: t.monto
        }));

        return {
            compras: comprasDelJugador
        };
    }
}
