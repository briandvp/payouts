import { Transaction } from '../../domain/entities/Transaction';
import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';
import { dbRun, dbGet, dbAll, initializeDatabase } from './database';

/**
 * Adaptador de Infraestructura: SqliteTransactionRepository
 * Implementa ITransactionRepository usando SQLite
 * Esta es la capa que conecta el dominio con la tecnología específica
 */
export class SqliteTransactionRepository implements ITransactionRepository {
  async save(transaction: Transaction): Promise<Transaction> {
    const sql = `
      INSERT INTO transactions (amount, description, category, date, discount_percentage, details)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    await dbRun(sql, [
      transaction.amount,
      transaction.description,
      transaction.category,
      transaction.date.toISOString().split('T')[0],
      transaction.discountPercentage,
      transaction.details ? JSON.stringify(transaction.details) : null
    ]);

    const result = await dbGet(
      'SELECT * FROM transactions WHERE id = last_insert_rowid()'
    ) as any;

    return this.mapToEntity(result);
  }

  async findById(id: number): Promise<Transaction | null> {
    const sql = 'SELECT * FROM transactions WHERE id = ?';
    const result = await dbGet(sql, [id]) as any;
    
    return result ? this.mapToEntity(result) : null;
  }

  async findAll(): Promise<Transaction[]> {
    const sql = 'SELECT * FROM transactions ORDER BY date DESC, created_at DESC';
    const results = await dbAll(sql) as any[];
    
    return results.map(r => this.mapToEntity(r));
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<Transaction[]> {
    const sql = `
      SELECT * FROM transactions 
      WHERE date >= ? AND date <= ?
      ORDER BY date DESC, created_at DESC
    `;
    
    const start = startDate.toISOString().split('T')[0];
    const end = endDate.toISOString().split('T')[0];
    
    const results = await dbAll(sql, [start, end]) as any[];
    return results.map(r => this.mapToEntity(r));
  }

  async findByMonth(year: number, month: number): Promise<Transaction[]> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    return this.findByDateRange(startDate, endDate);
  }

  async update(id: number, transaction: Partial<Transaction>): Promise<Transaction | null> {
    const existing = await this.findById(id);
    if (!existing) {
      return null;
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (transaction.amount !== undefined) {
      updates.push('amount = ?');
      values.push(transaction.amount);
    }
    if (transaction.description !== undefined) {
      updates.push('description = ?');
      values.push(transaction.description);
    }
    if (transaction.category !== undefined) {
      updates.push('category = ?');
      values.push(transaction.category);
    }
    if (transaction.date !== undefined) {
      updates.push('date = ?');
      values.push(transaction.date.toISOString().split('T')[0]);
    }
    if (transaction.discountPercentage !== undefined) {
      updates.push('discount_percentage = ?');
      values.push(transaction.discountPercentage);
    }
    if (transaction.details !== undefined) {
      updates.push('details = ?');
      values.push(transaction.details ? JSON.stringify(transaction.details) : null);
    }

    if (updates.length === 0) {
      return existing;
    }

    values.push(id);
    const sql = `UPDATE transactions SET ${updates.join(', ')} WHERE id = ?`;
    
    await dbRun(sql, values);
    return this.findById(id);
  }

  async delete(id: number): Promise<boolean> {
    const sql = 'DELETE FROM transactions WHERE id = ?';
    const result = await dbRun(sql, [id]) as any;
    return result.changes > 0;
  }

  /**
   * Mapea un registro de la base de datos a una entidad de dominio
   */
  private mapToEntity(data: any): Transaction {
    let details = null;
    if (data.details) {
      try {
        details = typeof data.details === 'string' ? JSON.parse(data.details) : data.details;
      } catch (e) {
        console.warn('Error parsing transaction details:', e);
      }
    }
    
    return Transaction.create({
      id: data.id,
      amount: data.amount,
      description: data.description,
      category: data.category,
      date: data.date,
      discountPercentage: data.discount_percentage || 0,
      details: details,
      createdAt: data.created_at
    });
  }

  /**
   * Inicializa la base de datos (solo para setup)
   */
  static async initialize(): Promise<void> {
    return initializeDatabase();
  }
}

