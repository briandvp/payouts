import { Pool } from 'pg';
import { Liquidacion, LiquidacionReason, LiquidacionStatus } from '../../domain/entities/Liquidacion';
import { ILiquidacionRepository } from '../../ports/repositories/ILiquidacionRepository';

/**
 * Tipo para los registros de la base de datos
 */
interface LiquidacionRow {
    id: number;
    employee_name: string;
    employee_dni: string;
    salary: string | number;
    start_date: string;
    end_date: string;
    reason: string;
    status: string;
    details?: string;
    created_at?: string | Date;
    approved_at?: string | Date;
    approved_by?: string;
}

/**
 * Adaptador de Infraestructura: PostgresLiquidacionRepository
 * Implementa ILiquidacionRepository usando PostgreSQL (Neon)
 */
export class PostgresLiquidacionRepository implements ILiquidacionRepository {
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

    async save(liquidacion: Liquidacion): Promise<Liquidacion> {
        const sql = `
      INSERT INTO liquidaciones (employee_name, employee_dni, salary, start_date, end_date, reason, status, details)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

        const result = await this.pool.query(sql, [
            liquidacion.employeeName,
            liquidacion.employeeDni,
            liquidacion.salary,
            liquidacion.startDate.toISOString().split('T')[0],
            liquidacion.endDate.toISOString().split('T')[0],
            liquidacion.reason,
            liquidacion.status,
            liquidacion.details || null
        ]);

        return this.mapToEntity(result.rows[0]);
    }

    async findById(id: number): Promise<Liquidacion | null> {
        const sql = 'SELECT * FROM liquidaciones WHERE id = $1';
        const result = await this.pool.query(sql, [id]);

        return result.rows.length > 0 ? this.mapToEntity(result.rows[0]) : null;
    }

    async findAll(): Promise<Liquidacion[]> {
        const sql = 'SELECT * FROM liquidaciones ORDER BY created_at DESC';
        const result = await this.pool.query<LiquidacionRow>(sql);

        return result.rows.map((row) => this.mapToEntity(row));
    }

    async findByMonth(year: number, month: number): Promise<Liquidacion[]> {
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0);

        const sql = `
      SELECT * FROM liquidaciones 
      WHERE end_date >= $1 AND end_date <= $2
      ORDER BY end_date DESC, created_at DESC
    `;

        const start = startDate.toISOString().split('T')[0];
        const end = endDate.toISOString().split('T')[0];

        const result = await this.pool.query<LiquidacionRow>(sql, [start, end]);
        return result.rows.map((row) => this.mapToEntity(row));
    }

    async findByStatus(status: string): Promise<Liquidacion[]> {
        const sql = 'SELECT * FROM liquidaciones WHERE status = $1 ORDER BY created_at DESC';
        const result = await this.pool.query<LiquidacionRow>(sql, [status]);

        return result.rows.map((row) => this.mapToEntity(row));
    }

    async update(id: number, data: Partial<Liquidacion>): Promise<Liquidacion | null> {
        const existing = await this.findById(id);
        if (!existing) {
            return null;
        }

        const updates: string[] = [];
        const values: any[] = [];
        let paramIndex = 1;

        if (data.employeeName !== undefined) {
            updates.push(`employee_name = $${paramIndex++}`);
            values.push(data.employeeName);
        }
        if (data.employeeDni !== undefined) {
            updates.push(`employee_dni = $${paramIndex++}`);
            values.push(data.employeeDni);
        }
        if (data.salary !== undefined) {
            updates.push(`salary = $${paramIndex++}`);
            values.push(data.salary);
        }
        if (data.startDate !== undefined) {
            updates.push(`start_date = $${paramIndex++}`);
            values.push(data.startDate.toISOString().split('T')[0]);
        }
        if (data.endDate !== undefined) {
            updates.push(`end_date = $${paramIndex++}`);
            values.push(data.endDate.toISOString().split('T')[0]);
        }
        if (data.reason !== undefined) {
            updates.push(`reason = $${paramIndex++}`);
            values.push(data.reason);
        }
        if (data.status !== undefined) {
            updates.push(`status = $${paramIndex++}`);
            values.push(data.status);

            if (data.status === 'aprobada' || data.status === 'pagada') {
                updates.push(`approved_at = $${paramIndex++}`);
                values.push(new Date().toISOString());
            }
        }
        if (data.details !== undefined) {
            updates.push(`details = $${paramIndex++}`);
            values.push(data.details);
        }
        if (data.approvedBy !== undefined) {
            updates.push(`approved_by = $${paramIndex++}`);
            values.push(data.approvedBy);
        }

        if (updates.length === 0) {
            return existing;
        }

        values.push(id);
        const sql = `UPDATE liquidaciones SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`;

        const result = await this.pool.query(sql, values);
        return result.rows.length > 0 ? this.mapToEntity(result.rows[0]) : null;
    }

    async delete(id: number): Promise<boolean> {
        const sql = 'DELETE FROM liquidaciones WHERE id = $1';
        const result = await this.pool.query(sql, [id]);
        return (result.rowCount ?? 0) > 0;
    }

    private mapToEntity(data: LiquidacionRow): Liquidacion {
        return Liquidacion.create({
            id: data.id,
            employeeName: data.employee_name,
            employeeDni: data.employee_dni,
            salary: typeof data.salary === 'string' ? parseFloat(data.salary) : data.salary,
            startDate: data.start_date,
            endDate: data.end_date,
            reason: data.reason as LiquidacionReason,
            status: data.status as LiquidacionStatus,
            details: data.details,
            createdAt: data.created_at,
            approvedAt: data.approved_at,
            approvedBy: data.approved_by
        });
    }

    /**
     * Inicializa la tabla de liquidaciones en la base de datos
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
        CREATE TABLE IF NOT EXISTS liquidaciones (
          id SERIAL PRIMARY KEY,
          employee_name TEXT NOT NULL,
          employee_dni TEXT NOT NULL,
          salary DECIMAL(10, 2) NOT NULL,
          start_date DATE NOT NULL,
          end_date DATE NOT NULL,
          reason TEXT NOT NULL,
          status TEXT DEFAULT 'pendiente',
          details TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          approved_at TIMESTAMP,
          approved_by TEXT
        )
      `);

            console.log('✅ Tabla liquidaciones inicializada correctamente');
        } catch (error) {
            console.error('❌ Error al inicializar tabla liquidaciones:', error);
            throw error;
        } finally {
            await pool.end();
        }
    }

    async close(): Promise<void> {
        await this.pool.end();
    }
}
