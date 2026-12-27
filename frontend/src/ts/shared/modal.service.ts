export type TipoModalSistema = 'error' | 'warning' | 'success' | 'confirm';

interface OpcionesModalSistema {
    tipo: TipoModalSistema;
    titulo: string;
    mensaje: string;
    textoAceptar?: string;
    textoCancelar?: string;
    mostrarCancelar?: boolean;
}

/**
 * Servicio de ventana modal personalizada (<dialog>) con temática WAR-BOTS.
 * Reemplaza los alert() y confirm() nativos del navegador sin usar innerHTML.
 */
export class ModalSistema {
    private static modal: HTMLDialogElement | null = null;
    private static iconoEl: HTMLElement | null = null;
    private static tituloEl: HTMLElement | null = null;
    private static mensajeEl: HTMLElement | null = null;
    private static btnCerrar: HTMLButtonElement | null = null;
    private static btnCancelar: HTMLButtonElement | null = null;
    private static btnAceptar: HTMLButtonElement | null = null;

    private static inicializarReferencias(): void {
        if (this.modal) return;

        this.modal = document.getElementById('system-modal') as HTMLDialogElement | null;
        this.iconoEl = document.getElementById('system-modal-icon');
        this.tituloEl = document.getElementById('system-modal-title');
        this.mensajeEl = document.getElementById('system-modal-message');
        this.btnCerrar = document.getElementById('system-modal-btn-close') as HTMLButtonElement | null;
        this.btnCancelar = document.getElementById('system-modal-btn-cancel') as HTMLButtonElement | null;
        this.btnAceptar = document.getElementById('system-modal-btn-accept') as HTMLButtonElement | null;
    }

    private static limpiarMensaje(contenedor: HTMLElement): void {
        while (contenedor.firstChild) {
            contenedor.removeChild(contenedor.firstChild);
        }
    }

    public static mostrar(opciones: OpcionesModalSistema): Promise<boolean> {
        this.inicializarReferencias();

        if (
            !this.modal ||
            !this.iconoEl ||
            !this.tituloEl ||
            !this.mensajeEl ||
            !this.btnCerrar ||
            !this.btnCancelar ||
            !this.btnAceptar
        ) {
            console.error('[ModalSistema] Elementos del modal no encontrados en el DOM:', opciones.mensaje);
            return Promise.resolve(false);
        }

        const modal = this.modal;
        const btnCerrar = this.btnCerrar;
        const btnCancelar = this.btnCancelar;
        const btnAceptar = this.btnAceptar;

        // Aplicar modificador BEM según el tipo de notificación
        modal.classList.remove(
            'system-modal--error',
            'system-modal--warning',
            'system-modal--success',
            'system-modal--confirm'
        );
        modal.classList.add(`system-modal--${opciones.tipo}`);

        const iconos: Record<TipoModalSistema, string> = {
            error: '❌',
            warning: '⚠️',
            success: '✅',
            confirm: '🛒'
        };

        this.iconoEl.textContent = iconos[opciones.tipo];
        this.tituloEl.textContent = opciones.titulo;

        // Renderizar saltos de línea de forma segura con nodos <p>
        this.limpiarMensaje(this.mensajeEl);
        const lineas = opciones.mensaje.split('\n');
        lineas.forEach((linea) => {
            const p = document.createElement('p');
            p.classList.add('system-modal__line');
            p.textContent = linea.trim() === '' ? '\u00A0' : linea;
            this.mensajeEl?.appendChild(p);
        });

        const mostrarCancelar = Boolean(opciones.mostrarCancelar);
        btnCancelar.hidden = !mostrarCancelar;
        btnCancelar.textContent = opciones.textoCancelar || 'Cancelar';
        btnAceptar.textContent = opciones.textoAceptar || (mostrarCancelar ? 'Confirmar' : 'Entendido');

        return new Promise<boolean>((resolve) => {
            let resuelto = false;

            const cerrarConResultado = (resultado: boolean): void => {
                if (resuelto) return;
                resuelto = true;

                btnAceptar.removeEventListener('click', alAceptar);
                btnCancelar.removeEventListener('click', alCancelar);
                btnCerrar.removeEventListener('click', alCancelar);
                modal.removeEventListener('cancel', alEscape);

                if (modal.open) {
                    modal.close();
                }
                resolve(resultado);
            };

            const alAceptar = (): void => cerrarConResultado(true);
            const alCancelar = (): void => cerrarConResultado(false);
            const alEscape = (event: Event): void => {
                event.preventDefault();
                cerrarConResultado(false);
            };

            btnAceptar.addEventListener('click', alAceptar);
            btnCancelar.addEventListener('click', alCancelar);
            btnCerrar.addEventListener('click', alCancelar);
            modal.addEventListener('cancel', alEscape);

            if (!modal.open) {
                modal.showModal();
            }
        });
    }

    public static error(titulo: string, mensaje: string): Promise<boolean> {
        return this.mostrar({
            tipo: 'error',
            titulo,
            mensaje,
            textoAceptar: 'Cerrar'
        });
    }

    public static advertencia(titulo: string, mensaje: string): Promise<boolean> {
        return this.mostrar({
            tipo: 'warning',
            titulo,
            mensaje,
            textoAceptar: 'Entendido'
        });
    }

    public static exito(titulo: string, mensaje: string): Promise<boolean> {
        return this.mostrar({
            tipo: 'success',
            titulo,
            mensaje,
            textoAceptar: 'Aceptar'
        });
    }

    public static confirmar(titulo: string, mensaje: string): Promise<boolean> {
        return this.mostrar({
            tipo: 'confirm',
            titulo,
            mensaje,
            mostrarCancelar: true,
            textoCancelar: 'Cancelar',
            textoAceptar: 'Confirmar'
        });
    }
}
