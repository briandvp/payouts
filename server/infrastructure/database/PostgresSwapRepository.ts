import { Pool } from 'pg';
import { Swap } from '../../domain/entities/Swap';
import { ISwapRepository } from '../../ports/repositories/ISwapRepository';

/**
 * Tipo para los registros de la base de datos
 */
interface SwapRow {
    id: number;
    from_currency: string;
    to_currency: string;
    amount: string | number;
    rate: string | number;
    date: string;
    notes?: string;
    created_at?: string | Date;
}

/**
 * Adaptador de Infraestructura: PostgresSwapRepository
 * Implementa ISwapRepository usando PostgreSQL (Neon)
 */
export class PostgresSwapRepository implements ISwapRepository {
    private pool: Pool;

    constructor() {
        const connectionString = process.env.DATABASE_URL;

        if (!connectionString) {
            throw new Error('DATABASE_URL no está configurada');
        }

        this.pool = new Pool({
            connectionString,
            ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
        });
    }

    async save(swap: Swap): Promise<Swap> {
        const sql = `
      INSERT INTO swaps (from_currency, to_currency, amount, rate, date, notes)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

        const result = await this.pool.query(sql, [
            swap.fromCurrency,
            swap.toCurrency,
            swap.amount,
            swap.rate,
            swap.date.toISOString().split('T')[0],
            swap.notes || null
        ]);

        return this.mapToEntity(result.rows[0]);
    }

    async findById(id: number): Promise<Swap | null> {
        const sql = 'SELECT * FROM swaps WHERE id = $1';
        const result = await this.pool.query(sql, [id]);

        return result.rows.length > 0 ? this.mapToEntity(result.rows[0]) : null;
    }

    async findAll(): Promise<Swap[]> {
        const sql = 'SELECT * FROM swaps ORDER BY date DESC, created_at DESC';
        const result = await this.pool.query<SwapRow>(sql);

        return result.rows.map((row) => this.mapToEntity(row));
    }

    async findByMonth(year: number, month: number): Promise<Swap[]> {
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0);

        const sql = `
      SELECT * FROM swaps 
      WHERE date >= $1 AND date <= $2
      ORDER BY date DESC, created_at DESC
    `;

        const start = startDate.toISOString().split('T')[0];
        const end = endDate.toISOString().split('T')[0];

        const result = await this.pool.query<SwapRow>(sql, [start, end]);
        return result.rows.map((row) => this.mapToEntity(row));
    }

    async update(id: number, data: Partial<Swap>): Promise<Swap | null> {
        const existing = await this.findById(id);
        if (!existing) {
            return null;
        }

        const updates: string[] = [];
        const values: any[] = [];
        let paramIndex = 1;

        if (data.fromCurrency !== undefined) {
            updates.push(`from_currency = $${paramIndex++}`);
            values.push(data.fromCurrency);
        }
        if (data.toCurrency !== undefined) {
            updates.push(`to_currency = $${paramIndex++}`);
            values.push(data.toCurrency);
        }
        if (data.amount !== undefined) {
            updates.push(`amount = $${paramIndex++}`);
            values.push(data.amount);
        }
        if (data.rate !== undefined) {
            updates.push(`rate = $${paramIndex++}`);
            values.push(data.rate);
        }
        if (data.date !== undefined) {
            updates.push(`date = $${paramIndex++}`);
            values.push(data.date.toISOString().split('T')[0]);
        }
        if (data.notes !== undefined) {
            updates.push(`notes = $${paramIndex++}`);
            values.push(data.notes);
        }

        if (updates.length === 0) {
            return existing;
        }

        values.push(id);
        const sql = `UPDATE swaps SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`;

        const result = await this.pool.query(sql, values);
        return result.rows.length > 0 ? this.mapToEntity(result.rows[0]) : null;
    }

    async delete(id: number): Promise<boolean> {
        const sql = 'DELETE FROM swaps WHERE id = $1';
        const result = await this.pool.query(sql, [id]);
        return (result.rowCount ?? 0) > 0;
    }

    private mapToEntity(data: SwapRow): Swap {
        return Swap.create({
            id: data.id,
            fromCurrency: data.from_currency,
            toCurrency: data.to_currency,
            amount: typeof data.amount === 'string' ? parseFloat(data.amount) : data.amount,
            rate: typeof data.rate === 'string' ? parseFloat(data.rate) : data.rate,
            date: data.date,
            notes: data.notes,
            createdAt: data.created_at
        });
    }

    /**
     * Inicializa la tabla de swaps en la base de datos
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
            await pool.query(`
        CREATE TABLE IF NOT EXISTS swaps (
          id SERIAL PRIMARY KEY,
          from_currency TEXT NOT NULL,
          to_currency TEXT NOT NULL,
          amount DECIMAL(15, 6) NOT NULL,
          rate DECIMAL(15, 6) NOT NULL,
          date DATE NOT NULL,
          notes TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

            console.log('✅ Tabla swaps inicializada correctamente');
        } catch (error) {
            console.error('❌ Error al inicializar tabla swaps:', error);
            throw error;
        } finally {
            await pool.end();
        }
    }

    async close(): Promise<void> {
        await this.pool.end();
    }
}
