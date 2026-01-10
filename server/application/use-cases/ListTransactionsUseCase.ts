import { Transaction } from '../../domain/entities/Transaction';
import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';

/**
 * Caso de Uso: ListTransactionsUseCase
 * Lista todas las transacciones
 */
export class ListTransactionsUseCase {
  constructor(private transactionRepository: ITransactionRepository) { }

  async execute(userId: string): Promise<Transaction[]> {
    return await this.transactionRepository.findAll(userId);
  }
}

