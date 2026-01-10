import { Transaction } from '../../domain/entities/Transaction';

/**
 * Puerto (Port): ITransactionRepository
 * Define la interfaz para el repositorio de transacciones
 * La implementación concreta estará en la capa de infraestructura
 */
export interface ITransactionRepository {
  /**
   * Guarda una nueva transacción
   */
  save(transaction: Transaction, userId: string): Promise<Transaction>;

  /**
   * Busca una transacción por ID
   */
  findById(id: number, userId: string): Promise<Transaction | null>;

  /**
   * Obtiene todas las transacciones
   */
  findAll(userId: string): Promise<Transaction[]>;

  /**
   * Busca transacciones por rango de fechas
   */
  findByDateRange(startDate: Date, endDate: Date, userId: string): Promise<Transaction[]>;

  /**
   * Busca transacciones por mes y año
   */
  findByMonth(year: number, month: number, userId: string): Promise<Transaction[]>;

  /**
   * Actualiza una transacción existente
   */
  update(id: number, transaction: Partial<Transaction>, userId: string): Promise<Transaction | null>;

  /**
   * Elimina una transacción
   */
  delete(id: number, userId: string): Promise<boolean>;
}

