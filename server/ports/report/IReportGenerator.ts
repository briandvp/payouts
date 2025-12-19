import { MonthlyReport } from '../../domain/entities/MonthlyReport';

/**
 * Puerto (Port): IReportGenerator
 * Define la interfaz para generadores de reportes
 * Permite diferentes implementaciones (PDF, CSV, Excel, etc.)
 */
export interface IReportGenerator {
  /**
   * Genera un reporte mensual en el formato especificado
   * @param report El reporte mensual a generar
   * @param filepath Ruta donde guardar el archivo generado
   */
  generate(report: MonthlyReport, filepath: string): Promise<void>;
}

