import { Transaction } from '../../domain/entities/Transaction';
import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';

/**
 * Caso de Uso: UpdateTransactionUseCase
 * Actualiza una transacción existente
 */
export class UpdateTransactionUseCase {
  constructor(private transactionRepository: ITransactionRepository) { }

  async execute(
    id: number,
    userId: string,
    input: {
      amount?: number;
      description?: string;
      category?: string;
      date?: string | Date;
      discountPercentage?: number;
      details?: any;
    }
  ): Promise<Transaction | null> {
    const existing = await this.transactionRepository.findById(id, userId);

    if (!existing) {
      return null;
    }

    // Crear nueva entidad con los datos actualizados
    const updated = Transaction.create({
      id: existing.id,
      userId: existing.userId,
      amount: input.amount ?? existing.amount,
      description: input.description ?? existing.description,
      category: input.category ?? existing.category,
      date: input.date ?? existing.date,
      discountPercentage: input.discountPercentage !== undefined ? input.discountPercentage : existing.discountPercentage,
      details: input.details !== undefined ? input.details : existing.details,
      createdAt: existing.createdAt
    });

    return await this.transactionRepository.update(id, updated, userId);
  }
}

