import { MonthlyReport } from '../../domain/entities/MonthlyReport';
import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';

/**
 * Caso de Uso: GetMonthlyStatsUseCase
 * Obtiene estadísticas de un mes específico
 */
export class GetMonthlyStatsUseCase {
  constructor(private transactionRepository: ITransactionRepository) { }

  async execute(year: number, month: number, userId: string) {
    const transactions = await this.transactionRepository.findByMonth(year, month, userId);
    const report = new MonthlyReport(year, month, transactions);

    return {
      year,
      month,
      monthName: report.getMonthName(),
      total: report.getTotal(),
      count: report.getCount(),
      byCategory: report.getByCategory(),
      transactions: transactions.map(t => t.toPlainObject())
    };
  }
}

