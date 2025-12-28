import { Router } from 'express';
import { SwapController } from '../controllers/SwapController';
import { ISwapRepository } from '../../../ports/repositories/ISwapRepository';

export const createSwapRoutes = (repository: ISwapRepository): Router => {
    const router = Router();
    const controller = new SwapController(repository);

    // CRUD básico
    router.get('/', (req, res) => controller.list(req, res));
    router.get('/:id', (req, res) => controller.getById(req, res));
    router.post('/', (req, res) => controller.create(req, res));
    router.put('/:id', (req, res) => controller.update(req, res));
    router.delete('/:id', (req, res) => controller.delete(req, res));

    return router;
};
