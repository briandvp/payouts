import { Router } from 'express';
import { ReportController } from '../controllers/ReportController';

export const createReportRoutes = (controller: ReportController): Router => {
  const router = Router();

  router.get('/stats/:year/:month', (req, res) => controller.getStats(req, res));
  router.get('/generate/:year/:month/:format', (req, res) => controller.generate(req, res));
  router.get('/list', (req, res) => controller.list(req, res));
  router.get('/download/:filename', (req, res) => controller.download(req, res));

  return router;
};

