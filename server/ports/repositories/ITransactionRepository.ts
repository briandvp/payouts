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
  save(transaction: Transaction): Promise<Transaction>;

  /**
   * Busca una transacción por ID
   */
  findById(id: number): Promise<Transaction | null>;

  /**
   * Obtiene todas las transacciones
   */
  findAll(): Promise<Transaction[]>;

  /**
   * Busca transacciones por rango de fechas
   */
  findByDateRange(startDate: Date, endDate: Date): Promise<Transaction[]>;

  /**
   * Busca transacciones por mes y año
   */
  findByMonth(year: number, month: number): Promise<Transaction[]>;

  /**
   * Actualiza una transacción existente
   */
  update(id: number, transaction: Partial<Transaction>): Promise<Transaction | null>;

  /**
   * Elimina una transacción
   */
  delete(id: number): Promise<boolean>;
}

