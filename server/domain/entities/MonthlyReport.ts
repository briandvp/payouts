import { Transaction } from './Transaction';

/**
 * Entidad de Dominio: MonthlyReport
 * Representa un reporte mensual de transacciones
 */
export class MonthlyReport {
  constructor(
    public readonly year: number,
    public readonly month: number,
    public readonly transactions: Transaction[]
  ) {
    this.validate();
  }

  private validate(): void {
    if (this.year < 2000 || this.year > 2100) {
      throw new Error('Año inválido');
    }

    if (this.month < 1 || this.month > 12) {
      throw new Error('Mes inválido (debe estar entre 1 y 12)');
    }
  }

  /**
   * Calcula el total de todas las transacciones
   */
  getTotal(): number {
    return this.transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  }

  /**
   * Obtiene el conteo de transacciones
   */
  getCount(): number {
    return this.transactions.length;
  }

  /**
   * Agrupa transacciones por categoría con sus totales
   */
  getByCategory(): Record<string, number> {
    return this.transactions.reduce((acc, transaction) => {
      acc[transaction.category] = (acc[transaction.category] || 0) + transaction.amount;
      return acc;
    }, {} as Record<string, number>);
  }

  /**
   * Obtiene el nombre del mes
   */
  getMonthName(): string {
    const date = new Date(this.year, this.month - 1, 1);
    return date.toLocaleString('es-ES', { month: 'long', year: 'numeric' });
  }
}

