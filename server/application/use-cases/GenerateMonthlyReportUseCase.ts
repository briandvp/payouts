import { MonthlyReport } from '../../domain/entities/MonthlyReport';
import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';
import { IReportGenerator } from '../../ports/report/IReportGenerator';
import path from 'path';

/**
 * Caso de Uso: GenerateMonthlyReportUseCase
 * Genera un reporte mensual en el formato especificado
 */
export class GenerateMonthlyReportUseCase {
  constructor(
    private transactionRepository: ITransactionRepository,
    private reportGenerator: IReportGenerator
  ) { }

  async execute(
    year: number,
    month: number,
    userId: string,
    format: 'csv' | 'pdf'
  ): Promise<string> {
    // Obtener transacciones del mes
    const transactions = await this.transactionRepository.findByMonth(year, month, userId);

    if (transactions.length === 0) {
      throw new Error(`No hay transacciones para ${month}/${year}`);
    }

    // Crear entidad de dominio MonthlyReport
    const report = new MonthlyReport(year, month, transactions);

    // Generar nombre de archivo
    const monthName = report.getMonthName().replace(/\s+/g, '-').toLowerCase();
    const filename = `reporte-${monthName}.${format}`;

    // En Vercel/serverless, usar /tmp (único directorio escribible)
    // En desarrollo local, usar reports/ en el directorio del proyecto
    const isVercel = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
    const reportsDir = isVercel
      ? '/tmp'
      : path.join(process.cwd(), 'reports');
    const filepath = path.join(reportsDir, filename);

    // Generar archivo usando el generador apropiado
    await this.reportGenerator.generate(report, filepath);

    return filepath;
  }
}

