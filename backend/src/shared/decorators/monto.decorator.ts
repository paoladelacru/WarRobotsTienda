/**
 * Type Guard (Tema 6) para verificar si un valor desconocido es un objeto indexable
 */
function esRegistroObjeto(valor: unknown): valor is Record<string, unknown> {
    return typeof valor === 'object' && valor !== null;
}

export function ValidarMonto(campo?: string) {
    return function (_target: object, propertyKey: string, descriptor: PropertyDescriptor) {
        const metodoOriginal = descriptor.value as (...args: unknown[]) => unknown;

        descriptor.value = function (...args: unknown[]) {
            let monto: unknown;
            const primerArg = args[0];

            if (campo && esRegistroObjeto(primerArg)) {
                monto = primerArg[campo];
            } else if (typeof primerArg === 'number') {
                monto = primerArg;
            } else if (esRegistroObjeto(primerArg)) {
                monto = primerArg.monto_carrito ?? primerArg.monto ?? primerArg.cantidad;
            }

            if (monto === undefined || typeof monto !== 'number' || Number.isNaN(monto)) {
                throw new Error(`[ValidarMonto] El monto es obligatorio y debe ser un número válido.`);
            }

            if (monto <= 0) {
                throw new Error(`[ValidarMonto] El monto debe ser mayor a 0. Recibido: ${monto}`);
            }

            console.log(`[ValidarMonto] Validación aprobada en '${propertyKey}'. Monto: ${monto}`);

            return metodoOriginal.apply(this, args);
        };

        return descriptor;
    };
}
