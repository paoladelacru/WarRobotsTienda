import { ProductoFrontend } from '../shared/api.service';

export class CatalogoView {
    private gridContainer: HTMLElement;
    private countElement: HTMLElement;
    private headingElement: HTMLElement;
    private firmaRenderActual: string | null = null;

    constructor() {
        // Tipado estricto del DOM (Tema 3)
        this.gridContainer = document.getElementById('catalog-container') as HTMLElement;
        this.countElement = document.getElementById('catalog-count') as HTMLElement;
        this.headingElement = document.getElementById('catalog-heading') as HTMLElement;

        if (!this.gridContainer || !this.countElement || !this.headingElement) {
            throw new Error('No se encontraron elementos requeridos en el DOM');
        }
    }

    /**
     * Limpia de forma segura todos los nodos hijos sin usar innerHTML
     */
    private limpiarContenedor(contenedor: HTMLElement): void {
        while (contenedor.firstChild) {
            contenedor.removeChild(contenedor.firstChild);
        }
    }

    /**
     * Actualiza el encabezado y contador
     */
    public actualizarTitulo(esChatarra: boolean, total: number): void {
        this.headingElement.textContent = esChatarra
            ? '🔩 La Chatarrería / Piezas Reacondicionadas'
            : '🏭 Catálogo de Fábrica (100% Nuevos)';

        this.countElement.textContent = `Mostrando ${total} componente${total === 1 ? '' : 's'}`;
    }

    /**
     * Renderiza el estado de carga de forma segura (sin innerHTML)
     */
    public mostrarCargando(): void {
        this.firmaRenderActual = null;
        this.limpiarContenedor(this.gridContainer);

        const emptyDiv = document.createElement('div');
        emptyDiv.classList.add('catalog__empty');

        const p = document.createElement('p');
        p.textContent = '⚡ Sincronizando catálogo con el microservicio WAR-BOTS...';

        emptyDiv.appendChild(p);
        this.gridContainer.appendChild(emptyDiv);
    }

    /**
     * Renderiza la lista de tarjetas BEM de forma segura (sin innerHTML) evitando repintados innecesarios
     */
    public renderizarProductos(productos: ProductoFrontend[], onComprar: (producto: ProductoFrontend) => void): void {
        const nuevaFirma = productos
            .map(p => `${p.sku}:${p.stock_disponible}:${p.precio_final}:${p.durabilidad_actual}`)
            .join('|');

        // Si el resultado filtrado es exactamente el mismo que ya está en pantalla, no reconstruir el DOM
        if (this.firmaRenderActual === nuevaFirma) {
            return;
        }
        this.firmaRenderActual = nuevaFirma;

        if (productos.length === 0) {
            this.limpiarContenedor(this.gridContainer);
            const emptyDiv = document.createElement('div');
            emptyDiv.classList.add('catalog__empty');

            const p = document.createElement('p');
            p.textContent = '⚠️ No se encontraron piezas que coincidan con los filtros aplicados.';

            emptyDiv.appendChild(p);
            this.gridContainer.appendChild(emptyDiv);
            return;
        }

        const fragment = document.createDocumentFragment();
        productos.forEach(producto => {
            const card = this.crearTarjeta(producto, onComprar);
            fragment.appendChild(card);
        });

        this.limpiarContenedor(this.gridContainer);
        this.gridContainer.appendChild(fragment);
    }

    /**
     * Construye una tarjeta HTML5 semántica con metodología BEM y manipulación segura del DOM (sin innerHTML)
     */
    private crearTarjeta(producto: ProductoFrontend, onComprar: (p: ProductoFrontend) => void): HTMLElement {
        const article = document.createElement('article');
        article.classList.add('card');
        if (producto.es_chatarra) {
            article.classList.add('card--chatarra');
        }

        // Determinar color de la barra de durabilidad (HP)
        const durabilidadPct = (producto.durabilidad_actual / (producto.durabilidad_max || 100)) * 100;
        let hpColorClass = 'card__hp-fill--high';
        if (durabilidadPct < 25) {
            hpColorClass = 'card__hp-fill--critical';
        } else if (durabilidadPct < 75) {
            hpColorClass = 'card__hp-fill--medium';
        }

        // 1. Contenedor de imagen
        const imgContainer = document.createElement('div');
        imgContainer.classList.add('card__image-container');

        const img = document.createElement('img');
        img.classList.add('card__image');
        img.src = producto.imagen_url;
        img.alt = producto.nombre_item;
        img.loading = 'lazy';

        const badge = document.createElement('span');
        badge.classList.add(
            'card__badge-origin',
            producto.es_chatarra ? 'card__badge-origin--chatarra' : 'card__badge-origin--fabrica'
        );
        badge.textContent = producto.es_chatarra
            ? `Descuento ${producto.descuento_porcentaje}%`
            : 'FÁBRICA NUEVO';

        imgContainer.appendChild(img);
        imgContainer.appendChild(badge);

        // 2. Cuerpo de la tarjeta
        const body = document.createElement('div');
        body.classList.add('card__body');

        const skuSpan = document.createElement('span');
        skuSpan.classList.add('card__sku');
        skuSpan.textContent = `${producto.sku} • ${producto.tipo.toUpperCase()} • Stock: ${producto.stock_disponible}`;
        body.appendChild(skuSpan);

        const title = document.createElement('h3');
        title.classList.add('card__title');
        title.textContent = producto.nombre_item;
        body.appendChild(title);

        if (producto.nombre_robot) {
            const robotName = document.createElement('p');
            robotName.classList.add('card__robot-name');
            robotName.textContent = `🤖 Ex-Robot: ${producto.nombre_robot}`;
            body.appendChild(robotName);
        }

        const desc = document.createElement('p');
        desc.classList.add('card__desc');
        desc.textContent = producto.descripcion || 'Sin descripción técnica disponible.';
        body.appendChild(desc);

        // Barra de vida / HP
        const hpBox = document.createElement('div');
        hpBox.classList.add('card__hp');

        const hpHeader = document.createElement('div');
        hpHeader.classList.add('card__hp-header');

        const hpLabel = document.createElement('span');
        hpLabel.textContent = 'Durabilidad (HP):';
        const hpValues = document.createElement('span');
        hpValues.textContent = `${producto.durabilidad_actual.toFixed(0)} / ${producto.durabilidad_max}`;

        hpHeader.appendChild(hpLabel);
        hpHeader.appendChild(hpValues);

        const hpBar = document.createElement('div');
        hpBar.classList.add('card__hp-bar');
        hpBar.setAttribute('role', 'progressbar');
        hpBar.setAttribute('aria-valuenow', String(durabilidadPct));
        hpBar.setAttribute('aria-valuemin', '0');
        hpBar.setAttribute('aria-valuemax', '100');

        const hpFill = document.createElement('div');
        hpFill.classList.add('card__hp-fill', hpColorClass);
        hpFill.style.width = `${durabilidadPct}%`;

        hpBar.appendChild(hpFill);
        hpBox.appendChild(hpHeader);
        hpBox.appendChild(hpBar);
        body.appendChild(hpBox);

        // Estadísticas de combate
        const stats = document.createElement('div');
        stats.classList.add('card__stats');

        const atkSpan = document.createElement('span');
        atkSpan.textContent = `⚔️ Ataque: +${producto.fuerza_bono}`;
        const defSpan = document.createElement('span');
        defSpan.textContent = `🛡️ Blindaje: +${producto.defensa_bono}`;

        stats.appendChild(atkSpan);
        stats.appendChild(defSpan);
        body.appendChild(stats);

        // 3. Pie de la tarjeta
        const footer = document.createElement('div');
        footer.classList.add('card__footer');

        const priceBox = document.createElement('div');
        priceBox.classList.add('card__price-box');

        if (producto.es_chatarra) {
            const oldPrice = document.createElement('span');
            oldPrice.classList.add('card__price-old');
            oldPrice.textContent = `$${producto.precio_lista} CR`;
            priceBox.appendChild(oldPrice);
        }

        const currentPrice = document.createElement('span');
        currentPrice.classList.add('card__price-current');
        currentPrice.textContent = `$${producto.precio_final} CR`;
        priceBox.appendChild(currentPrice);

        const btnBuy = document.createElement('button');
        btnBuy.classList.add('card__btn-buy');
        btnBuy.type = 'button';
        btnBuy.setAttribute('aria-label', `Comprar ${producto.nombre_item}`);
        btnBuy.disabled = producto.stock_disponible <= 0;
        btnBuy.textContent = producto.stock_disponible <= 0 ? 'Agotado' : 'Adquirir';
        btnBuy.addEventListener('click', () => onComprar(producto));

        footer.appendChild(priceBox);
        footer.appendChild(btnBuy);

        article.appendChild(imgContainer);
        article.appendChild(body);
        article.appendChild(footer);

        return article;
    }
}
