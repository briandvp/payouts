import { Router } from 'express';
import { TwoFactorController } from '../controllers/TwoFactorController';
import { ITwoFactorRepository } from '../../../ports/repositories/ITwoFactorRepository';

export const createTwoFactorRoutes = (repository: ITwoFactorRepository): Router => {
  const router = Router();
  const controller = new TwoFactorController(repository);

  router.get('/status', (req, res) => controller.getStatus(req, res));
  router.post('/setup', (req, res) => controller.initiateSetup(req, res));
  router.post('/enable', (req, res) => controller.confirmEnable(req, res));
  router.post('/verify', (req, res) => controller.verifyCode(req, res));
  router.post('/disable', (req, res) => controller.disable(req, res));
  router.post('/backup-codes/regenerate', (req, res) => controller.regenerateBackupCodes(req, res));

  return router;
};
