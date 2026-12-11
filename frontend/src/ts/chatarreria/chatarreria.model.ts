import { PiezaEmbargadaPayload, ProductoFrontend } from '../shared/api.service';

export type PestanaChatarreria = 'stock' | 'embargo';

export interface DatosReabastecimiento {
    sku: string;
    unidades_nuevas: number;
}

export interface DatosEmbargo {
    robot_id: string;
    piezas_embargadas: PiezaEmbargadaPayload[];
}

export interface EventoLogChatarreria {
    tipo: 'STOCK' | 'EMBARGO';
    titulo: string;
    detalle: string;
    hora: string;
}

export interface OpcionesChatarreria {
    productosCatalogo: ProductoFrontend[];
}
