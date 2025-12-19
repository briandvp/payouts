import fs from 'fs';
import path from 'path';
import { createObjectCsvWriter } from 'csv-writer';
import { MonthlyReport } from '../../domain/entities/MonthlyReport';
import { IReportGenerator } from '../../ports/report/IReportGenerator';

/**
 * Adaptador de Infraestructura: CsvReportGenerator
 * Implementa IReportGenerator para generar reportes en formato CSV
 */
export class CsvReportGenerator implements IReportGenerator {
  async generate(report: MonthlyReport, filepath: string): Promise<void> {
    // Asegurar que el directorio existe
    const dir = path.dirname(filepath);
    if (!fs.existsSync(dir)) {
      try {
        fs.mkdirSync(dir, { recursive: true });
      } catch (error: any) {
        // Si es /tmp, no necesita crear el directorio (ya existe)
        if (dir !== '/tmp' && !dir.startsWith('/tmp/')) {
          throw new Error(`No se pudo crear el directorio ${dir}: ${error.message}`);
        }
      }
    }

    // Preparar datos para CSV
    const csvWriter = createObjectCsvWriter({
      path: filepath,
      header: [
        { id: 'id', title: 'ID' },
        { id: 'date', title: 'Fecha' },
        { id: 'description', title: 'Descripción' },
        { id: 'category', title: 'Categoría' },
        { id: 'amount', title: 'Monto' }
      ],
      encoding: 'utf8'
    });

    // Convertir transacciones a formato CSV
    const records = report.transactions.map(transaction => ({
      id: transaction.id || '',
      date: transaction.date.toISOString().split('T')[0],
      description: transaction.description,
      category: transaction.category,
      amount: transaction.amount.toFixed(2)
    }));

    await csvWriter.writeRecords(records);

    // Agregar resumen al final del archivo
    const summary = [
      '',
      'RESUMEN',
      `Total de transacciones: ${report.getCount()}`,
      `Total: ${report.getTotal().toFixed(2)}`,
      '',
      'Por categoría:',
      ...Object.entries(report.getByCategory()).map(([category, total]) => 
        `${category}: ${total.toFixed(2)}`
      )
    ].join('\n');

    fs.appendFileSync(filepath, summary, 'utf8');
  }
}
