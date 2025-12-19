import { Router } from 'express';
import { TransactionController } from '../controllers/TransactionController';

export const createTransactionRoutes = (controller: TransactionController): Router => {
  const router = Router();

  router.get('/', (req, res) => controller.list(req, res));
  router.get('/:id', (req, res) => controller.getById(req, res));
  router.post('/', (req, res) => controller.create(req, res));
  router.put('/:id', (req, res) => controller.update(req, res));
  router.delete('/:id', (req, res) => controller.delete(req, res));

  return router;
};

