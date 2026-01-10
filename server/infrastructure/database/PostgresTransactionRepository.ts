import { Pool, QueryResult } from 'pg';
import { Transaction } from '../../domain/entities/Transaction';
import { ITransactionRepository } from '../../ports/repositories/ITransactionRepository';

/**
 * Tipo para los registros de la base de datos
 */
interface TransactionRow {
  id: number;
  user_id: string;
  amount: string | number;
  description: string;
  category: string;
  date: string;
  discount_percentage?: string | number;
  details?: any;
  created_at?: string | Date;
}

/**
 * Adaptador de Infraestructura: PostgresTransactionRepository
 * Implementa ITransactionRepository usando PostgreSQL (Neon)
 * Esta es la capa que conecta el dominio con PostgreSQL
 */
export class PostgresTransactionRepository implements ITransactionRepository {
  private pool: Pool;

  constructor() {
    // Obtener la cadena de conexión de las variables de entorno
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL no está configurada. Configura la variable de entorno con tu cadena de conexión de Neon.');
    }

    this.pool = new Pool({
      connectionString,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
    });
  }

  async save(transaction: Transaction, userId: string): Promise<Transaction> {
    const sql = `
      INSERT INTO transactions (user_id, amount, description, category, date, discount_percentage, details)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const result = await this.pool.query(sql, [
      userId,
      transaction.amount,
      transaction.description,
      transaction.category,
      transaction.date.toISOString().split('T')[0],
      transaction.discountPercentage,
      transaction.details ? JSON.stringify(transaction.details) : null
    ]);

    return this.mapToEntity(result.rows[0]);
  }

  async findById(id: number, userId: string): Promise<Transaction | null> {
    const sql = 'SELECT * FROM transactions WHERE id = $1 AND user_id = $2';
    const result = await this.pool.query(sql, [id, userId]);

    return result.rows.length > 0 ? this.mapToEntity(result.rows[0]) : null;
  }

  async findAll(userId: string): Promise<Transaction[]> {
    const sql = 'SELECT * FROM transactions WHERE user_id = $1 ORDER BY date DESC, created_at DESC';
    const result = await this.pool.query<TransactionRow>(sql, [userId]);

    return result.rows.map((row: TransactionRow) => this.mapToEntity(row));
  }

  async findByDateRange(startDate: Date, endDate: Date, userId: string): Promise<Transaction[]> {
    const sql = `
      SELECT * FROM transactions 
      WHERE user_id = $1 AND date >= $2 AND date <= $3
      ORDER BY date DESC, created_at DESC
    `;

    const start = startDate.toISOString().split('T')[0];
    const end = endDate.toISOString().split('T')[0];

    const result = await this.pool.query<TransactionRow>(sql, [userId, start, end]);
    return result.rows.map((row: TransactionRow) => this.mapToEntity(row));
  }

  async findByMonth(year: number, month: number, userId: string): Promise<Transaction[]> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    return this.findByDateRange(startDate, endDate, userId);
  }

  async update(id: number, transaction: Partial<Transaction>, userId: string): Promise<Transaction | null> {
    const existing = await this.findById(id, userId);
    if (!existing) {
      return null;
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (transaction.amount !== undefined) {
      updates.push(`amount = $${paramIndex++}`);
      values.push(transaction.amount);
    }
    if (transaction.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(transaction.description);
    }
    if (transaction.category !== undefined) {
      updates.push(`category = $${paramIndex++}`);
      values.push(transaction.category);
    }
    if (transaction.date !== undefined) {
      updates.push(`date = $${paramIndex++}`);
      values.push(transaction.date.toISOString().split('T')[0]);
    }
    if (transaction.discountPercentage !== undefined) {
      updates.push(`discount_percentage = $${paramIndex++}`);
      values.push(transaction.discountPercentage);
    }
    if (transaction.details !== undefined) {
      updates.push(`details = $${paramIndex++}`);
      values.push(transaction.details ? JSON.stringify(transaction.details) : null);
    }

    if (updates.length === 0) {
      return existing;
    }

    values.push(id);
    values.push(userId);
    const sql = `UPDATE transactions SET ${updates.join(', ')} WHERE id = $${paramIndex++} AND user_id = $${paramIndex} RETURNING *`;

    const result = await this.pool.query(sql, values);
    return result.rows.length > 0 ? this.mapToEntity(result.rows[0]) : null;
  }

  async delete(id: number, userId: string): Promise<boolean> {
    const sql = 'DELETE FROM transactions WHERE id = $1 AND user_id = $2';
    const result = await this.pool.query(sql, [id, userId]);
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Mapea un registro de la base de datos a una entidad de dominio
   */
  private mapToEntity(data: TransactionRow): Transaction {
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
      userId: data.user_id,
      amount: typeof data.amount === 'string' ? parseFloat(data.amount) : data.amount,
      description: data.description,
      category: data.category,
      date: data.date,
      discountPercentage: data.discount_percentage
        ? (typeof data.discount_percentage === 'string' ? parseFloat(data.discount_percentage) : data.discount_percentage)
        : 0,
      details: details,
      createdAt: data.created_at
    });
  }

  /**
   * Inicializa la base de datos creando las tablas necesarias
   */
  static async initialize(): Promise<void> {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL no está configurada');
    }

    const pool = new Pool({
      connectionString,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
    });

    try {
      // Crear tabla de transacciones con user_id
      await pool.query(`
        CREATE TABLE IF NOT EXISTS transactions (
          id SERIAL PRIMARY KEY,
          user_id VARCHAR(255) NOT NULL DEFAULT 'default_user',
          amount DECIMAL(10, 2) NOT NULL,
          description TEXT NOT NULL,
          category TEXT NOT NULL,
          date DATE NOT NULL,
          discount_percentage DECIMAL(5, 2) DEFAULT 0,
          details JSONB,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Agregar columna user_id si no existe (para bases de datos existentes)
      await pool.query(`
        ALTER TABLE transactions 
        ADD COLUMN IF NOT EXISTS user_id VARCHAR(255) NOT NULL DEFAULT 'default_user'
      `);

      // Agregar columnas si no existen (para bases de datos existentes)
      await pool.query(`
        ALTER TABLE transactions 
        ADD COLUMN IF NOT EXISTS discount_percentage DECIMAL(5, 2) DEFAULT 0
      `);

      await pool.query(`
        ALTER TABLE transactions 
        ADD COLUMN IF NOT EXISTS details JSONB
      `);

      // Crear índice para búsquedas por usuario
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id)
      `);

      console.log('✅ Base de datos PostgreSQL (Neon) inicializada correctamente');
    } catch (error) {
      console.error('❌ Error al inicializar la base de datos:', error);
      throw error;
    } finally {
      await pool.end();
    }
  }

  /**
   * Cierra la conexión del pool
   */
  async close(): Promise<void> {
    await this.pool.end();
  }
}
