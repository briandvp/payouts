import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { MonthlyReport } from '../../domain/entities/MonthlyReport';
import { IReportGenerator } from '../../ports/report/IReportGenerator';

/**
 * Adaptador de Infraestructura: PdfReportGenerator
 * Implementa IReportGenerator para generar reportes en formato PDF
 */
export class PdfReportGenerator implements IReportGenerator {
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

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const stream = fs.createWriteStream(filepath);

      doc.pipe(stream);

      // Título
      doc.fontSize(20).text(`Reporte Mensual - ${report.getMonthName()}`, { align: 'center' });
      doc.moveDown(2);

      // Resumen
      doc.fontSize(16).text('Resumen', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(12)
        .text(`Total de transacciones: ${report.getCount()}`)
        .text(`Total: $${report.getTotal().toFixed(2)}`);
      doc.moveDown(2);

      // Por categoría
      doc.fontSize(16).text('Por Categoría', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(12);
      const byCategory = report.getByCategory();
      Object.entries(byCategory).forEach(([category, total]) => {
        doc.text(`${category}: $${total.toFixed(2)}`);
      });
      doc.moveDown(2);

      // Tabla de transacciones
      doc.fontSize(16).text('Transacciones', { underline: true });
      doc.moveDown(0.5);

      // Encabezados de tabla
      const tableTop = doc.y;
      doc.fontSize(10)
        .text('Fecha', 50, tableTop)
        .text('Descripción', 150, tableTop)
        .text('Categoría', 300, tableTop, { width: 100 })
        .text('Monto', 450, tableTop, { align: 'right', width: 80 });

      // Línea separadora
      doc.moveTo(50, doc.y + 5)
        .lineTo(530, doc.y + 5)
        .stroke();
      doc.moveDown(1);

      // Filas de transacciones
      let yPosition = doc.y;
      report.transactions.forEach((transaction, index) => {
        if (yPosition > 750) {
          // Nueva página si es necesario
          doc.addPage();
          yPosition = 50;
        }

        doc.fontSize(9)
          .text(transaction.date.toISOString().split('T')[0], 50, yPosition)
          .text(transaction.description, 150, yPosition, { width: 140 })
          .text(transaction.category, 300, yPosition, { width: 100 })
          .text(`$${transaction.amount.toFixed(2)}`, 450, yPosition, { align: 'right', width: 80 });

        yPosition += 20;
      });

      doc.end();

      stream.on('finish', () => resolve());
      stream.on('error', (err) => reject(err));
    });
  }
}
