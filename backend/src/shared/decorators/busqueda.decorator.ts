interface ResultadoConTotal {
    total?: number;
    items?: unknown[];
}

/**
 * Type Guard (Tema 6) para inspeccionar resultados de búsqueda de forma segura sin usar 'any'
 */
function esResultadoConTotal(valor: unknown): valor is ResultadoConTotal {
    return typeof valor === 'object' && valor !== null;
}

function obtenerTotalItems(valor: unknown): number | string {
    if (!esResultadoConTotal(valor)) {
        return 'N/A';
    }
    if (typeof valor.total === 'number') {
        return valor.total;
    }
    if (Array.isArray(valor.items)) {
        return valor.items.length;
    }
    return 'N/A';
}

/**
 * Decorador de Método AOP: @LogBusqueda
 * Intercepta cualquier método de búsqueda/filtrado de catálogo,
 * registrando los filtros aplicados, la cantidad de resultados obtenidos
 * y el tiempo de respuesta en milisegundos.
 */
export function LogBusqueda() {
    return function (
        _target: object,
        propertyKey: string,
        descriptor: PropertyDescriptor
    ) {
        const metodoOriginal = descriptor.value as (...args: unknown[]) => unknown;

        descriptor.value = function (...args: unknown[]) {
            const inicio = performance.now();
            const filtros = args[0] ?? {};

            console.log(`\n[AOP @LogBusqueda] === INICIO DE CONSULTA ===`);
            console.log(`Método interceptado: ${propertyKey}`);
            console.log(`Filtros recibidos:`, JSON.stringify(filtros, null, 2));

            // Ejecutar el método original de búsqueda
            const resultado = metodoOriginal.apply(this, args);

            // Si el método devuelve una promesa (es asíncrono)
            if (resultado instanceof Promise) {
                return resultado.then((res: unknown) => {
                    const fin = performance.now();
                    console.log(`[AOP @LogBusqueda] Resultados encontrados: ${obtenerTotalItems(res)}`);
                    console.log(`Tiempo de respuesta: ${(fin - inicio).toFixed(2)} ms`);
                    console.log(`[AOP @LogBusqueda] === FIN DE CONSULTA ===\n`);
                    return res;
                });
            }

            // Si es sincrónico
            const fin = performance.now();
            console.log(`[AOP @LogBusqueda] Resultados encontrados: ${obtenerTotalItems(resultado)}`);
            console.log(`Tiempo de respuesta: ${(fin - inicio).toFixed(2)} ms`);
            console.log(`[AOP @LogBusqueda] === FIN DE CONSULTA ===\n`);

            return resultado;
        };

        return descriptor;
    };
}
