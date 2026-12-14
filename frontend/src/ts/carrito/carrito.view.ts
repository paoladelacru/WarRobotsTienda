import { ItemCarrito, ResumenCarrito } from './carrito.model';

export interface AccionesItemCarrito {
    onIncrementar: (sku: string) => void;
    onDecrementar: (sku: string) => void;
    onEliminar: (sku: string) => void;
}

export class CarritoView {
    // Referencias tipadas estrictas del DOM (HTML5)
    public modal: HTMLDialogElement;
    public btnAbrir: HTMLButtonElement;
    public btnCerrar: HTMLButtonElement;
    public badgeContador: HTMLElement;
    public contenedorItems: HTMLElement;

    // Elementos de resumen y totales
    public subtotalTexto: HTMLElement;
    public filaDescuento: HTMLElement;
    public descuentoTexto: HTMLElement;
    public totalTexto: HTMLElement;

    // Elementos del cupón
    public inputCupon: HTMLInputElement;
    public btnCupon: HTMLButtonElement;
    public mensajeCupon: HTMLElement;

    // Botones de acción
    public btnVaciar: HTMLButtonElement;
    public btnComprar: HTMLButtonElement;

    constructor() {
        // Captura y tipado seguro del DOM
        this.modal = document.getElementById('cart-modal') as HTMLDialogElement;
        this.btnAbrir = document.getElementById('btn-open-cart') as HTMLButtonElement;
        this.btnCerrar = document.getElementById('btn-close-cart') as HTMLButtonElement;
        this.badgeContador = document.getElementById('cart-badge') as HTMLElement;
        this.contenedorItems = document.getElementById('cart-items-container') as HTMLElement;

        this.subtotalTexto = document.getElementById('cart-subtotal') as HTMLElement;
        this.filaDescuento = document.getElementById('cart-discount-row') as HTMLElement;
        this.descuentoTexto = document.getElementById('cart-discount') as HTMLElement;
        this.totalTexto = document.getElementById('cart-total') as HTMLElement;

        this.inputCupon = document.getElementById('coupon-input') as HTMLInputElement;
        this.btnCupon = document.getElementById('btn-apply-coupon') as HTMLButtonElement;
        this.mensajeCupon = document.getElementById('coupon-message') as HTMLElement;

        this.btnVaciar = document.getElementById('btn-clear-cart') as HTMLButtonElement;
        this.btnComprar = document.getElementById('btn-checkout') as HTMLButtonElement;

        if (!this.modal || !this.btnAbrir || !this.btnCerrar || !this.contenedorItems) {
            throw new Error('[CarritoView] No se encontraron elementos críticos del carrito en el DOM');
        }
    }

    private limpiarContenedor(contenedor: HTMLElement): void {
        while (contenedor.firstChild) {
            contenedor.removeChild(contenedor.firstChild);
        }
    }

    public abrirModal(): void {
        this.modal.showModal();
    }

    public cerrarModal(): void {
        this.modal.close();
    }

    public actualizarBadge(cantidadTotal: number): void {
        this.badgeContador.textContent = String(cantidadTotal);
        this.badgeContador.setAttribute('aria-label', `${cantidadTotal} componentes en el carrito`);
    }

    /**
     * Renderiza la lista de ítems dentro del carrito de forma segura (sin innerHTML)
     */
    public renderizarItems(resumen: ResumenCarrito, acciones: AccionesItemCarrito): void {
        this.limpiarContenedor(this.contenedorItems);

        if (resumen.items.length === 0) {
            const emptyDiv = document.createElement('div');
            emptyDiv.classList.add('cart-items__empty');

            const p = document.createElement('p');
            p.textContent = '🛒 Tu carrito está vacío.';

            const small = document.createElement('small');
            small.textContent = 'Explora el catálogo y adquiere piezas para tu robot.';

            emptyDiv.appendChild(p);
            emptyDiv.appendChild(small);
            this.contenedorItems.appendChild(emptyDiv);
            return;
        }

        resumen.items.forEach(item => {
            const itemElement = this.crearElementoItem(item, acciones);
            this.contenedorItems.appendChild(itemElement);
        });
    }

    /**
     * Construye un ítem individual con metodología BEM y manipulación segura del DOM (sin innerHTML)
     */
    private crearElementoItem(item: ItemCarrito, acciones: AccionesItemCarrito): HTMLElement {
        const article = document.createElement('article');
        article.classList.add('cart-item');

        const img = document.createElement('img');
        img.classList.add('cart-item__image');
        img.src = item.producto.imagen_url;
        img.alt = item.producto.nombre_item;

        const infoDiv = document.createElement('div');
        infoDiv.classList.add('cart-item__info');

        const titleSpan = document.createElement('span');
        titleSpan.classList.add('cart-item__title');
        titleSpan.textContent = item.producto.nombre_item;

        const priceSpan = document.createElement('span');
        priceSpan.classList.add('cart-item__price');
        priceSpan.textContent = `$${item.producto.precio_final} CR c/u`;

        infoDiv.appendChild(titleSpan);
        infoDiv.appendChild(priceSpan);

        const controlsDiv = document.createElement('div');
        controlsDiv.classList.add('cart-item__controls');

        const btnDec = document.createElement('button');
        btnDec.classList.add('cart-item__btn-qty', 'btn-dec');
        btnDec.type = 'button';
        btnDec.setAttribute('aria-label', 'Disminuir cantidad');
        btnDec.textContent = '-';
        btnDec.addEventListener('click', () => acciones.onDecrementar(item.producto.sku));

        const qtySpan = document.createElement('span');
        qtySpan.classList.add('cart-item__qty');
        qtySpan.textContent = String(item.cantidad);

        const btnInc = document.createElement('button');
        btnInc.classList.add('cart-item__btn-qty', 'btn-inc');
        btnInc.type = 'button';
        btnInc.setAttribute('aria-label', 'Aumentar cantidad');
        btnInc.textContent = '+';
        if (item.producto.es_chatarra) {
            btnInc.disabled = true;
            btnInc.title = 'La chatarra es pieza única';
        }
        btnInc.addEventListener('click', () => acciones.onIncrementar(item.producto.sku));

        const btnRemove = document.createElement('button');
        btnRemove.classList.add('cart-item__btn-remove');
        btnRemove.type = 'button';
        btnRemove.setAttribute('aria-label', `Eliminar ${item.producto.nombre_item}`);
        btnRemove.textContent = '🗑️';
        btnRemove.addEventListener('click', () => acciones.onEliminar(item.producto.sku));

        controlsDiv.appendChild(btnDec);
        controlsDiv.appendChild(qtySpan);
        controlsDiv.appendChild(btnInc);
        controlsDiv.appendChild(btnRemove);

        article.appendChild(img);
        article.appendChild(infoDiv);
        article.appendChild(controlsDiv);

        return article;
    }

    public actualizarTotales(resumen: ResumenCarrito): void {
        this.subtotalTexto.textContent = `$${resumen.totalBruto.toLocaleString()} CR`;
        this.totalTexto.textContent = `$${resumen.totalNeto.toLocaleString()} CR`;

        if (resumen.descuento > 0) {
            this.filaDescuento.style.display = 'flex';
            this.descuentoTexto.textContent = `-$${resumen.descuento.toLocaleString()} CR`;
        } else {
            this.filaDescuento.style.display = 'none';
        }
    }

    public mostrarMensajeCupon(mensaje: string, esExito: boolean): void {
        this.mensajeCupon.textContent = mensaje;
        this.mensajeCupon.classList.remove('coupon__message--success', 'coupon__message--error');
        this.mensajeCupon.classList.add(esExito ? 'coupon__message--success' : 'coupon__message--error');
    }

    public limpiarCupon(): void {
        this.inputCupon.value = '';
        this.mensajeCupon.textContent = '';
        this.mensajeCupon.classList.remove('coupon__message--success', 'coupon__message--error');
    }
}
