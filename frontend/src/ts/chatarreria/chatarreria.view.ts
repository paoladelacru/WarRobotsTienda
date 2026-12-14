import { ProductoFrontend } from '../shared/api.service';
import { EventoLogChatarreria, PestanaChatarreria } from './chatarreria.model';

export class ChatarreriaView {
    // Referencias tipadas del modal <dialog>
    public modal: HTMLDialogElement;
    public btnAbrir: HTMLButtonElement;
    public btnCerrar: HTMLButtonElement;

    // Sub-pestañas internas del panel
    public tabStock: HTMLButtonElement;
    public tabEmbargo: HTMLButtonElement;
    public panelStock: HTMLElement;
    public panelEmbargo: HTMLElement;

    // Formulario API 07: Reabastecer Stock
    public formStock: HTMLFormElement;
    public selectSku: HTMLSelectElement;
    public inputUnidades: HTMLInputElement;
    public btnRestock: HTMLButtonElement;
    public mensajeStock: HTMLElement;

    // Formulario API 08: Simulador Webhook de Embargo (M4)
    public formEmbargo: HTMLFormElement;
    public inputRobotId: HTMLInputElement;
    public inputNombreItem: HTMLInputElement;
    public selectTipoPieza: HTMLSelectElement;
    public inputDurabilidad: HTMLInputElement;
    public inputFuerza: HTMLInputElement;
    public inputDefensa: HTMLInputElement;
    public inputPrecioLista: HTMLInputElement;
    public inputImagenUrl: HTMLInputElement;
    public inputDescripcion: HTMLTextAreaElement;
    public btnEmbargo: HTMLButtonElement;
    public btnPresetEmbargo: HTMLButtonElement;
    public mensajeEmbargo: HTMLElement;

    // Historial visual de operaciones de la sesión
    public contenedorLog: HTMLElement;

    constructor() {
        this.modal = document.getElementById('chatarreria-modal') as HTMLDialogElement;
        this.btnAbrir = document.getElementById('btn-open-chatarreria') as HTMLButtonElement;
        this.btnCerrar = document.getElementById('btn-close-chatarreria') as HTMLButtonElement;

        this.tabStock = document.getElementById('scrap-tab-stock') as HTMLButtonElement;
        this.tabEmbargo = document.getElementById('scrap-tab-embargo') as HTMLButtonElement;
        this.panelStock = document.getElementById('scrap-panel-stock') as HTMLElement;
        this.panelEmbargo = document.getElementById('scrap-panel-embargo') as HTMLElement;

        this.formStock = document.getElementById('form-restock') as HTMLFormElement;
        this.selectSku = document.getElementById('restock-sku') as HTMLSelectElement;
        this.inputUnidades = document.getElementById('restock-units') as HTMLInputElement;
        this.btnRestock = document.getElementById('btn-submit-restock') as HTMLButtonElement;
        this.mensajeStock = document.getElementById('restock-message') as HTMLElement;

        this.formEmbargo = document.getElementById('form-embargo') as HTMLFormElement;
        this.inputRobotId = document.getElementById('embargo-robot-id') as HTMLInputElement;
        this.inputNombreItem = document.getElementById('embargo-item-name') as HTMLInputElement;
        this.selectTipoPieza = document.getElementById('embargo-item-type') as HTMLSelectElement;
        this.inputDurabilidad = document.getElementById('embargo-hp') as HTMLInputElement;
        this.inputFuerza = document.getElementById('embargo-fuerza') as HTMLInputElement;
        this.inputDefensa = document.getElementById('embargo-defensa') as HTMLInputElement;
        this.inputPrecioLista = document.getElementById('embargo-precio') as HTMLInputElement;
        this.inputImagenUrl = document.getElementById('embargo-imagen') as HTMLInputElement;
        this.inputDescripcion = document.getElementById('embargo-descripcion') as HTMLTextAreaElement;
        this.btnEmbargo = document.getElementById('btn-submit-embargo') as HTMLButtonElement;
        this.btnPresetEmbargo = document.getElementById('btn-preset-embargo') as HTMLButtonElement;
        this.mensajeEmbargo = document.getElementById('embargo-message') as HTMLElement;

        this.contenedorLog = document.getElementById('chatarreria-log-list') as HTMLElement;

        if (!this.modal || !this.btnAbrir || !this.btnCerrar || !this.formStock || !this.formEmbargo) {
            throw new Error('[ChatarreriaView] No se encontraron elementos críticos del panel de chatarrería en el DOM');
        }
    }

    public abrirModal(): void {
        this.modal.showModal();
    }

    public cerrarModal(): void {
        this.modal.close();
    }

    /**
     * Cambia entre la pestaña de Reabastecimiento (API 07) y Embargos (API 08)
     */
    public cambiarPestana(pestana: PestanaChatarreria): void {
        const esStock = pestana === 'stock';

        this.tabStock.classList.toggle('scrap-tabs__btn--active', esStock);
        this.tabStock.setAttribute('aria-selected', String(esStock));
        this.panelStock.hidden = !esStock;

        this.tabEmbargo.classList.toggle('scrap-tabs__btn--active', !esStock);
        this.tabEmbargo.setAttribute('aria-selected', String(!esStock));
        this.panelEmbargo.hidden = esStock;
    }

    /**
     * Llena el selector de SKUs con los productos actuales del catálogo
     */
    public poblarSelectorProductos(productos: ProductoFrontend[]): void {
        const seleccionPrevia = this.selectSku.value;
        while (this.selectSku.firstChild) {
            this.selectSku.removeChild(this.selectSku.firstChild);
        }

        if (productos.length === 0) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'No hay productos disponibles en tienda_db';
            this.selectSku.appendChild(option);
            return;
        }

        productos.forEach((producto) => {
            const option = document.createElement('option');
            option.value = producto.sku;
            const origenTag = producto.es_chatarra ? '[CHATARRA]' : '[FÁBRICA]';
            option.textContent = `${origenTag} ${producto.sku} - ${producto.nombre_item} (Stock: ${producto.stock_disponible})`;
            this.selectSku.appendChild(option);
        });

        if (seleccionPrevia && productos.some((p) => p.sku === seleccionPrevia)) {
            this.selectSku.value = seleccionPrevia;
        }
    }

    /**
     * Carga datos de ejemplo válidos de un robot embargado (<25% HP) para pruebas rápidas
     */
    public cargarPresetEmbargo(): void {
        const ejemplos = [
            {
                robot: 'Crimson-Mecha-07',
                item: 'Cañón Railgun Averiado',
                tipo: 'arma',
                hp: 18,
                fuerza: 145,
                defensa: 15,
                precio: 700,
                imagen: 'https://placehold.co/400x300/1e293b/ff8400?text=Railgun+Chatarra',
                desc: 'Arma pesada recuperada tras impacto crítico en la Arena M4 (<25% HP).'
            },
            {
                robot: 'Valkyrie-X9',
                item: 'Chasis Titanio Abollado',
                tipo: 'chasis',
                hp: 22,
                fuerza: 60,
                defensa: 155,
                precio: 850,
                imagen: 'https://placehold.co/400x300/1e293b/ff8400?text=Chasis+Embargado',
                desc: 'Estructura blindada confiscada por daño severo en combate 1v1.'
            },
            {
                robot: 'Aegis-Delta',
                item: 'Generador Escudo Quemado',
                tipo: 'escudo',
                hp: 12,
                fuerza: 0,
                defensa: 170,
                precio: 520,
                imagen: 'https://placehold.co/400x300/1e293b/ff8400?text=Escudo+Usado',
                desc: 'Núcleo deflector con sobrecarga térmica procedente de desguace.'
            }
        ];

        const ejemplo = ejemplos[Math.floor(Math.random() * ejemplos.length)];
        this.inputRobotId.value = ejemplo.robot;
        this.inputNombreItem.value = ejemplo.item;
        this.selectTipoPieza.value = ejemplo.tipo;
        this.inputDurabilidad.value = String(ejemplo.hp);
        this.inputFuerza.value = String(ejemplo.fuerza);
        this.inputDefensa.value = String(ejemplo.defensa);
        this.inputPrecioLista.value = String(ejemplo.precio);
        this.inputImagenUrl.value = ejemplo.imagen;
        this.inputDescripcion.value = ejemplo.desc;
    }

    public mostrarMensajeStock(mensaje: string, esExito: boolean): void {
        this.mensajeStock.textContent = mensaje;
        this.mensajeStock.className = `coupon__message ${esExito ? 'coupon__message--success' : 'coupon__message--error'}`;
    }

    public mostrarMensajeEmbargo(mensaje: string, esExito: boolean): void {
        this.mensajeEmbargo.textContent = mensaje;
        this.mensajeEmbargo.className = `coupon__message ${esExito ? 'coupon__message--success' : 'coupon__message--error'}`;
    }

    public renderizarLog(eventos: EventoLogChatarreria[]): void {
        while (this.contenedorLog.firstChild) {
            this.contenedorLog.removeChild(this.contenedorLog.firstChild);
        }

        if (eventos.length === 0) {
            const emptyLi = document.createElement('li');
            emptyLi.classList.add('scrap-log__empty');
            emptyLi.textContent = 'Sin operaciones registradas en esta sesión.';
            this.contenedorLog.appendChild(emptyLi);
            return;
        }

        eventos.forEach((ev) => {
            const li = document.createElement('li');
            li.classList.add('scrap-log__item', `scrap-log__item--${ev.tipo.toLowerCase()}`);

            const topDiv = document.createElement('div');
            topDiv.classList.add('scrap-log__top');

            const badgeSpan = document.createElement('span');
            badgeSpan.classList.add('scrap-log__badge');
            badgeSpan.textContent = ev.tipo;

            const timeSpan = document.createElement('span');
            timeSpan.classList.add('scrap-log__time');
            timeSpan.textContent = ev.hora;

            topDiv.appendChild(badgeSpan);
            topDiv.appendChild(timeSpan);

            const titleStrong = document.createElement('strong');
            titleStrong.classList.add('scrap-log__title');
            titleStrong.textContent = ev.titulo;

            const detailP = document.createElement('p');
            detailP.classList.add('scrap-log__detail');
            detailP.textContent = ev.detalle;

            li.appendChild(topDiv);
            li.appendChild(titleStrong);
            li.appendChild(detailP);
            this.contenedorLog.appendChild(li);
        });
    }
}
