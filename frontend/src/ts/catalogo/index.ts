import { ApiService, FiltrosFrontend, ProductoFrontend } from '../shared/api.service';
import { ModalSistema } from '../shared/modal.service';
import { CatalogoView } from './catalogo.view';
import { CarritoController } from '../carrito/carrito.controller';
import { ChatarreriaController } from '../chatarreria/chatarreria.controller';

class CatalogoApp {
    private view: CatalogoView;
    private carrito: CarritoController;
    private chatarreria: ChatarreriaController;
    private filtrosActuales: FiltrosFrontend = {
        es_chatarra: false,
        tipo: '',
        precio_max: 1500,
        busqueda: ''
    };

    // Referencias tipadas del DOM
    private tabFabrica: HTMLButtonElement;
    private tabChatarra: HTMLButtonElement;
    private inputSearch: HTMLInputElement;
    private selectType: HTMLSelectElement;
    private rangePrice: HTMLInputElement;
    private displayPrice: HTMLElement;
    private btnReset: HTMLButtonElement;
    private debounceTimer: number | null = null;
    private ultimaPeticionId: number = 0;

    constructor() {
        this.view = new CatalogoView();
        this.carrito = new CarritoController(async () => {
            await this.cargarCatalogo(false);
        });
        this.chatarreria = new ChatarreriaController(async (cambiarAChatarra) => {
            if (cambiarAChatarra && !this.filtrosActuales.es_chatarra) {
                this.cambiarPestana(true);
                return;
            }
            await this.cargarCatalogo(false);
        });

        // Captura segura de controles
        this.tabFabrica = document.getElementById('tab-fabrica') as HTMLButtonElement;
        this.tabChatarra = document.getElementById('tab-chatarra') as HTMLButtonElement;
        this.inputSearch = document.getElementById('filter-search') as HTMLInputElement;
        this.selectType = document.getElementById('filter-type') as HTMLSelectElement;
        this.rangePrice = document.getElementById('filter-price') as HTMLInputElement;
        this.displayPrice = document.getElementById('price-display') as HTMLElement;
        this.btnReset = document.getElementById('btn-reset-filters') as HTMLButtonElement;

        this.displayPrice.textContent = `$${Number(this.rangePrice.value)} CR`;
        this.vincularEventos();
        this.cargarCatalogo(true);
    }

    private programarCargaConDebounce(delayMs: number = 120): void {
        if (this.debounceTimer !== null) {
            window.clearTimeout(this.debounceTimer);
        }
        this.debounceTimer = window.setTimeout(() => {
            this.debounceTimer = null;
            void this.cargarCatalogo(false);
        }, delayMs);
    }

    private vincularEventos(): void {
        // Cambio a pestaña Fábrica
        this.tabFabrica.addEventListener('click', () => {
            this.cambiarPestana(false);
        });

        // Cambio a pestaña Chatarrería
        this.tabChatarra.addEventListener('click', () => {
            this.cambiarPestana(true);
        });

        // Búsqueda en vivo por texto con debounce para evitar parpadeo
        this.inputSearch.addEventListener('input', () => {
            this.filtrosActuales.busqueda = this.inputSearch.value;
            this.programarCargaConDebounce(150);
        });

        // Filtro por tipo/categoría
        this.selectType.addEventListener('change', () => {
            this.filtrosActuales.tipo = this.selectType.value;
            void this.cargarCatalogo(false);
        });

        // Filtro por precio máximo con debounce para suavizar el deslizador
        this.rangePrice.addEventListener('input', () => {
            const valor = Number(this.rangePrice.value);
            this.displayPrice.textContent = `$${valor} CR`;
            this.filtrosActuales.precio_max = valor;
            this.programarCargaConDebounce(120);
        });

        // Botón restablecer
        this.btnReset.addEventListener('click', () => {
            if (this.debounceTimer !== null) {
                window.clearTimeout(this.debounceTimer);
                this.debounceTimer = null;
            }
            this.inputSearch.value = '';
            this.selectType.value = '';
            this.rangePrice.value = '1500';
            this.displayPrice.textContent = '$1500 CR';

            this.filtrosActuales.busqueda = '';
            this.filtrosActuales.tipo = '';
            this.filtrosActuales.precio_max = 1500;
            void this.cargarCatalogo(false);
        });
    }

    private cambiarPestana(esChatarra: boolean): void {
        this.filtrosActuales.es_chatarra = esChatarra;

        if (esChatarra) {
            this.tabChatarra.classList.add('tabs__btn--active');
            this.tabChatarra.setAttribute('aria-selected', 'true');
            this.tabFabrica.classList.remove('tabs__btn--active');
            this.tabFabrica.setAttribute('aria-selected', 'false');
        } else {
            this.tabFabrica.classList.add('tabs__btn--active');
            this.tabFabrica.setAttribute('aria-selected', 'true');
            this.tabChatarra.classList.remove('tabs__btn--active');
            this.tabChatarra.setAttribute('aria-selected', 'false');
        }

        void this.cargarCatalogo(false);
    }

    private async cargarCatalogo(mostrarLoader: boolean = false): Promise<void> {
        const peticionId = ++this.ultimaPeticionId;

        try {
            if (mostrarLoader) {
                this.view.mostrarCargando();
            }
            const resultado = await ApiService.obtenerCatalogo(this.filtrosActuales);
            if (peticionId !== this.ultimaPeticionId) {
                return;
            }
            this.view.actualizarTitulo(Boolean(this.filtrosActuales.es_chatarra), resultado.total);
            this.view.renderizarProductos(resultado.items, (producto) => this.manejarCompra(producto));
        } catch (error) {
            if (peticionId !== this.ultimaPeticionId) {
                return;
            }
            console.error('Error cargando catálogo:', error);
            this.view.renderizarProductos([], () => { });
            void ModalSistema.error(
                'Error al Cargar Catálogo',
                error instanceof Error
                    ? `${error.message}. Verifica que el servidor backend (puerto 3000) y MongoDB estén activos.`
                    : 'No se pudo conectar con el servidor de la tienda.'
            );
        }
    }

    private manejarCompra(producto: ProductoFrontend): void {
        this.carrito.agregarProducto(producto);
    }
}

// Inicializar la aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    new CatalogoApp();
});