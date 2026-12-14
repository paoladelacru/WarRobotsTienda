import { type Request, type Response, type NextFunction } from 'express';

export interface AppError extends Error {
    status?: number;
}

/**
 * Middleware global tipado para manejo uniforme de errores (Blueprint oficial - Tema 12)
 */
export const errorHandler = (
    err: AppError,
    _req: Request,
    res: Response,
    _next: NextFunction
): void => {
    console.error('[API Error]:', err.message);
    const statusCode = err.status ?? 500;
    res.status(statusCode).json({
        success: false,
        message: err.message || 'Error interno del servidor.',
        outcome: []
    });
};
