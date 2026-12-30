import { Pool } from 'pg';
import { TwoFactorSettings } from '../../domain/entities/TwoFactorSettings';
import { ITwoFactorRepository } from '../../ports/repositories/ITwoFactorRepository';

interface TwoFactorRow {
  user_id: string;
  enabled: boolean;
  secret_encrypted: string | null;
  pending_secret_encrypted: string | null;
  backup_codes_hashes: string[] | string | null;
  last_used_step: string | number | null;
  enabled_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

/**
 * Adaptador de Infraestructura: PostgresTwoFactorRepository
 * Persiste la configuración 2FA de usuarios en PostgreSQL (Neon).
 */
export class PostgresTwoFactorRepository implements ITwoFactorRepository {
  private pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL no está configurada');
    }

    this.pool = new Pool({
      connectionString,
      ssl:
        process.env.NODE_ENV === 'production' || connectionString.includes('sslmode=require')
          ? { rejectUnauthorized: false }
          : false
    });
  }

  async findByUserId(userId: string): Promise<TwoFactorSettings | null> {
    const normalizedId = userId.trim().toLowerCase();
    const sql = 'SELECT * FROM user_two_factor WHERE user_id = $1';
    const result = await this.pool.query<TwoFactorRow>(sql, [normalizedId]);

    if (result.rows.length === 0) {
      return null;
    }

    return this.mapToEntity(result.rows[0]);
  }

  async upsert(settings: TwoFactorSettings): Promise<TwoFactorSettings> {
    const sql = `
      INSERT INTO user_two_factor (
        user_id,
        enabled,
        secret_encrypted,
        pending_secret_encrypted,
        backup_codes_hashes,
        last_used_step,
        enabled_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        enabled = EXCLUDED.enabled,
        secret_encrypted = EXCLUDED.secret_encrypted,
        pending_secret_encrypted = EXCLUDED.pending_secret_encrypted,
        backup_codes_hashes = EXCLUDED.backup_codes_hashes,
        last_used_step = EXCLUDED.last_used_step,
        enabled_at = EXCLUDED.enabled_at,
        updated_at = NOW()
      RETURNING *
    `;

    const result = await this.pool.query<TwoFactorRow>(sql, [
      settings.userId,
      settings.enabled,
      settings.secretEncrypted,
      settings.pendingSecretEncrypted,
      JSON.stringify(settings.backupCodesHashes),
      settings.lastUsedStep,
      settings.enabledAt ? settings.enabledAt.toISOString() : null
    ]);

    return this.mapToEntity(result.rows[0]);
  }

  private mapToEntity(row: TwoFactorRow): TwoFactorSettings {
    let backupHashes: string[] = [];
    if (Array.isArray(row.backup_codes_hashes)) {
      backupHashes = row.backup_codes_hashes;
    } else if (typeof row.backup_codes_hashes === 'string') {
      try {
        const parsed = JSON.parse(row.backup_codes_hashes);
        if (Array.isArray(parsed)) backupHashes = parsed;
      } catch {
        backupHashes = [];
      }
    }

    const lastUsedStep =
      row.last_used_step !== null && row.last_used_step !== undefined
        ? typeof row.last_used_step === 'string'
          ? parseInt(row.last_used_step, 10)
          : row.last_used_step
        : null;

    return TwoFactorSettings.create({
      userId: row.user_id,
      enabled: Boolean(row.enabled),
      secretEncrypted: row.secret_encrypted,
      pendingSecretEncrypted: row.pending_secret_encrypted,
      backupCodesHashes: backupHashes,
      lastUsedStep: Number.isNaN(lastUsedStep as number) ? null : lastUsedStep,
      enabledAt: row.enabled_at ? new Date(row.enabled_at) : null,
      createdAt: row.created_at ? new Date(row.created_at) : new Date(),
      updatedAt: row.updated_at ? new Date(row.updated_at) : new Date()
    });
  }

  static async initialize(): Promise<void> {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL no está configurada');
    }

    const pool = new Pool({
      connectionString,
      ssl:
        process.env.NODE_ENV === 'production' || connectionString.includes('sslmode=require')
          ? { rejectUnauthorized: false }
          : false
    });

    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS user_two_factor (
          user_id TEXT PRIMARY KEY,
          enabled BOOLEAN NOT NULL DEFAULT FALSE,
          secret_encrypted TEXT,
          pending_secret_encrypted TEXT,
          backup_codes_hashes JSONB NOT NULL DEFAULT '[]'::jsonb,
          last_used_step BIGINT,
          enabled_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      console.log('✅ Tabla user_two_factor inicializada correctamente');
    } catch (error) {
      console.error('❌ Error al inicializar tabla user_two_factor:', error);
      throw error;
    } finally {
      await pool.end();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
