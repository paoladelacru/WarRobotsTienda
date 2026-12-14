import 'reflect-metadata';
import express, { type Application, type Request, type Response } from 'express';
import cors from 'cors';
import catalogoRoutes from './modules/catalogo/catalogo.routes';
import comprasRoutes from './modules/compras/compras.routes';
import chatarreriaRoutes from './modules/chatarreria/chatarreria.routes';
import { errorHandler } from './middlewares/error.middleware';

const app: Application = express();

// Middlewares globales (Blueprint oficial - Tema 12)
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Ruta de bienvenida y diagnóstico (/health)
app.get('/api/v1', (_req: Request, res: Response) => {
    res.status(200).json({
        plataforma: 'WAR-BOTS',
        modulo: 'Módulo 1: Tienda Oficial & Compras Unificadas',
        estado: 'ONLINE'
    });
});

app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
});

// Rutas de los submódulos de la tienda
app.use('/api/v1/tienda', catalogoRoutes);
app.use('/api/v1/tienda', comprasRoutes);
app.use('/api/v1/tienda', chatarreriaRoutes);

// Middleware global de errores (siempre después de las rutas)
app.use(errorHandler);

export default app;
