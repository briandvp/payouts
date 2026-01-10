import { Transaction } from '../../domain/entities/Transaction';
import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';

/**
 * Caso de Uso: CreateTransactionUseCase
 * Implementa la lógica de negocio para crear una transacción
 * No depende de detalles de implementación (base de datos, HTTP, etc.)
 */
export class CreateTransactionUseCase {
  constructor(private transactionRepository: ITransactionRepository) { }

  async execute(input: {
    userId: string;
    amount: number;
    description: string;
    category: string;
    date: string | Date;
    discountPercentage?: number;
    details?: any;
  }): Promise<Transaction> {
    // Crear la entidad de dominio (valida reglas de negocio)
    const transaction = Transaction.create({
      userId: input.userId,
      amount: input.amount,
      description: input.description,
      category: input.category,
      date: input.date,
      discountPercentage: input.discountPercentage ?? 0,
      details: input.details
    });

    // Persistir usando el repositorio (puerto)
    return await this.transactionRepository.save(transaction, input.userId);
  }
}

