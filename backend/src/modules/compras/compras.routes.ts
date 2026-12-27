import { Router } from 'express';
import { ComprasController } from './compras.controller';

const router = Router();
const controller = new ComprasController();

router.post('/comprar-fabrica', controller.comprarFabrica);
// router.post('/comprar-chatarra', controller.comprarChatarra); // Centralizado en modulo chatarreria (Andres)
router.post('/cupones/validar', controller.validarCupon);
router.get('/historial/:jugador_id', controller.obtenerHistorial);
router.get('/saldo/:jugador_id', controller.obtenerSaldo);

export default router;