import { Request, Response } from 'express';
import { GenerateMonthlyReportUseCase } from '../../../application/use-cases/GenerateMonthlyReportUseCase';
import { GetMonthlyStatsUseCase } from '../../../application/use-cases/GetMonthlyStatsUseCase';
import { ITransactionRepository } from '../../../ports/repositories/ITransactionRepository';
import { ReportGeneratorFactory } from '../../reports/ReportGeneratorFactory';
import fs from 'fs';
import path from 'path';

/**
 * Controlador HTTP: ReportController
 * Adaptador que conecta las peticiones HTTP con los casos de uso de reportes
 */
export class ReportController {
  constructor(
    private transactionRepository: ITransactionRepository,
    private getStatsUseCase: GetMonthlyStatsUseCase
  ) { }

  /**
   * Extrae el userId del header de la petición
   * @param req Express Request
   * @returns userId string (default: 'default_user' si no se proporciona)
   */
  private getUserId(req: Request): string {
    const userId = req.headers['x-user-id'];
    if (typeof userId === 'string' && userId.trim()) {
      return userId.trim();
    }
    return 'default_user';
  }

  async generate(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);
      const format = req.params.format.toLowerCase() as 'csv' | 'pdf';

      if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
        res.status(400).json({ error: 'Año y mes inválidos' });
        return;
      }

      if (format !== 'csv' && format !== 'pdf') {
        res.status(400).json({ error: 'Formato inválido. Use "csv" o "pdf"' });
        return;
      }

      // Crear el generador apropiado según el formato
      const reportGenerator = ReportGeneratorFactory.create(format);
      const generateReportUseCase = new GenerateMonthlyReportUseCase(
        this.transactionRepository,
        reportGenerator
      );

      const filepath = await generateReportUseCase.execute(year, month, userId, format);

      // Verificar que el archivo existe antes de intentar descargarlo
      if (!fs.existsSync(filepath)) {
        res.status(500).json({ error: 'El archivo del reporte no se pudo generar' });
        return;
      }

      const filename = path.basename(filepath);
      res.download(filepath, filename, (err) => {
        if (err) {
          console.error('Error al enviar archivo:', err);
          // Limpiar archivo temporal después del error
          try {
            if (fs.existsSync(filepath)) {
              fs.unlinkSync(filepath);
            }
          } catch (cleanupError) {
            console.error('Error al limpiar archivo temporal:', cleanupError);
          }
          res.status(500).json({ error: 'Error al generar el reporte' });
        } else {
          // Limpiar archivo temporal después de enviarlo exitosamente
          setTimeout(() => {
            try {
              if (fs.existsSync(filepath)) {
                fs.unlinkSync(filepath);
              }
            } catch (cleanupError) {
              console.error('Error al limpiar archivo temporal:', cleanupError);
            }
          }, 1000);
        }
      });
    } catch (error: any) {
      console.error('Error en generate:', error);
      res.status(500).json({
        error: error.message || 'Error desconocido al generar el reporte',
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
    }
  }

  async getStats(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);

      if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
        res.status(400).json({ error: 'Año y mes inválidos' });
        return;
      }

      const stats = await this.getStatsUseCase.execute(year, month, userId);
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al obtener estadísticas' });
    }
  }

  async list(req: Request, res: Response): Promise<void> {
    try {
      const reportsDir = path.join(process.cwd(), 'reports');

      if (!fs.existsSync(reportsDir)) {
        res.json([]);
        return;
      }

      const files = fs.readdirSync(reportsDir)
        .filter(file => file.endsWith('.csv') || file.endsWith('.pdf'))
        .map(file => {
          const filepath = path.join(reportsDir, file);
          const stats = fs.statSync(filepath);
          return {
            filename: file,
            size: stats.size,
            created: stats.birthtime,
            format: file.endsWith('.pdf') ? 'pdf' : 'csv'
          };
        })
        .sort((a, b) => b.created.getTime() - a.created.getTime());

      res.json(files);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al listar reportes' });
    }
  }

  async download(req: Request, res: Response): Promise<void> {
    try {
      const filename = req.params.filename;
      const filepath = path.join(process.cwd(), 'reports', filename);

      if (!fs.existsSync(filepath)) {
        res.status(404).json({ error: 'Reporte no encontrado' });
        return;
      }

      res.download(filepath, (err) => {
        if (err) {
          console.error('Error al enviar archivo:', err);
          res.status(500).json({ error: 'Error al descargar el reporte' });
        }
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al descargar el reporte' });
    }
  }
}

