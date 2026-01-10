import { Transaction } from '../../domain/entities/Transaction';
import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';

/**
 * Caso de Uso: GetTransactionUseCase
 * Obtiene una transacción por ID
 */
export class GetTransactionUseCase {
  constructor(private transactionRepository: ITransactionRepository) { }

  async execute(id: number, userId: string): Promise<Transaction | null> {
    return await this.transactionRepository.findById(id, userId);
  }
}

