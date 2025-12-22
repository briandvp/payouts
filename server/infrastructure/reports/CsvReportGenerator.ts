import fs from 'fs';
import path from 'path';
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

    // Función para escapar valores CSV (manejar comillas y comas)
    const escapeCsvValue = (value: string): string => {
      if (value.includes(',') || value.includes('"') || value.includes('\n')) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    };

    // Función para formatear fecha en formato DD/MM/YYYY (compatible con Excel)
    const formatDate = (date: Date): string => {
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}/${month}/${year}`;
    };

    // BOM UTF-8 para que Excel reconozca correctamente los caracteres especiales
    const BOM = '\uFEFF';
    
    // Construir el contenido CSV manualmente
    const lines: string[] = [];
    
    // Encabezados
    lines.push('ID,Fecha,Descripción,Categoría,Monto');
    
    // Datos de transacciones
    report.transactions.forEach(transaction => {
      const date = formatDate(transaction.date);
      const id = String(transaction.id || '');
      const description = escapeCsvValue(transaction.description);
      const category = escapeCsvValue(transaction.category);
      const amount = transaction.amount.toFixed(2);
      
      lines.push(`${id},${date},${description},${category},${amount}`);
    });
    
    // Agregar resumen
    lines.push('');
    lines.push('RESUMEN');
    lines.push(`Total de transacciones: ${report.getCount()}`);
    lines.push(`Total: ${report.getTotal().toFixed(2)}`);
    lines.push('');
    lines.push('Por categoría:');
    
    Object.entries(report.getByCategory()).forEach(([category, total]) => {
      lines.push(`${escapeCsvValue(category)}: ${total.toFixed(2)}`);
    });
    
    // Escribir archivo con BOM UTF-8
    const content = BOM + lines.join('\n');
    fs.writeFileSync(filepath, content, 'utf8');
  }
}
