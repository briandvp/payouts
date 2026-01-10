import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';

/**
 * Caso de Uso: DeleteTransactionUseCase
 * Elimina una transacción
 */
export class DeleteTransactionUseCase {
  constructor(private transactionRepository: ITransactionRepository) { }

  async execute(id: number, userId: string): Promise<boolean> {
    return await this.transactionRepository.delete(id, userId);
  }
}

