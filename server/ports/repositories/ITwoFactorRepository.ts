import { TwoFactorSettings } from '../../domain/entities/TwoFactorSettings';

/**
 * Puerto de Repositorio: ITwoFactorRepository
 * Contrato para persistir la configuración de 2FA por usuario.
 */
export interface ITwoFactorRepository {
  findByUserId(userId: string): Promise<TwoFactorSettings | null>;
  upsert(settings: TwoFactorSettings): Promise<TwoFactorSettings>;
}
