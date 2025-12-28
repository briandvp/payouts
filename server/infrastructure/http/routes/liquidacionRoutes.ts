import { Router } from 'express';
import { LiquidacionController } from '../controllers/LiquidacionController';
import { ILiquidacionRepository } from '../../../ports/repositories/ILiquidacionRepository';

export const createLiquidacionRoutes = (repository: ILiquidacionRepository): Router => {
    const router = Router();
    const controller = new LiquidacionController(repository);

    // CRUD básico
    router.get('/', (req, res) => controller.list(req, res));
    router.get('/:id', (req, res) => controller.getById(req, res));
    router.post('/', (req, res) => controller.create(req, res));
    router.put('/:id', (req, res) => controller.update(req, res));
    router.delete('/:id', (req, res) => controller.delete(req, res));

    // Acciones de estado
    router.post('/:id/approve', (req, res) => controller.approve(req, res));
    router.post('/:id/reject', (req, res) => controller.reject(req, res));
    router.post('/:id/pay', (req, res) => controller.markAsPaid(req, res));

    return router;
};
