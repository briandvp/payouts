import { IReportGenerator } from '../../ports/report/IReportGenerator';
import { CsvReportGenerator } from './CsvReportGenerator';
import { PdfReportGenerator } from './PdfReportGenerator';

/**
 * Factory: ReportGeneratorFactory
 * Crea el generador de reportes apropiado según el formato solicitado
 */
export class ReportGeneratorFactory {
  /**
   * Crea un generador de reportes según el formato
   * @param format Formato del reporte ('csv' o 'pdf')
   * @returns Instancia del generador apropiado
   */
  static create(format: 'csv' | 'pdf'): IReportGenerator {
    switch (format) {
      case 'csv':
        return new CsvReportGenerator();
      case 'pdf':
        return new PdfReportGenerator();
      default:
        throw new Error(`Formato de reporte no soportado: ${format}`);
    }
  }
}
