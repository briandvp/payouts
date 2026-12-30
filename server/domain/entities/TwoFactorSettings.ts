/**
 * Entidad de Dominio: TwoFactorSettings
 * Representa la configuración de autenticación de dos factores (TOTP) de un usuario.
 */
export interface TwoFactorSettingsProps {
  userId: string;
  enabled: boolean;
  secretEncrypted: string | null;
  pendingSecretEncrypted: string | null;
  backupCodesHashes: string[];
  lastUsedStep: number | null;
  enabledAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class TwoFactorSettings {
  public readonly userId: string;
  public readonly enabled: boolean;
  public readonly secretEncrypted: string | null;
  public readonly pendingSecretEncrypted: string | null;
  public readonly backupCodesHashes: string[];
  public readonly lastUsedStep: number | null;
  public readonly enabledAt: Date | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  private constructor(props: TwoFactorSettingsProps) {
    this.userId = props.userId.trim().toLowerCase();
    this.enabled = props.enabled;
    this.secretEncrypted = props.secretEncrypted;
    this.pendingSecretEncrypted = props.pendingSecretEncrypted;
    this.backupCodesHashes = props.backupCodesHashes;
    this.lastUsedStep = props.lastUsedStep;
    this.enabledAt = props.enabledAt;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }

  public static create(props: TwoFactorSettingsProps): TwoFactorSettings {
    if (!props.userId || !props.userId.trim()) {
      throw new Error('El userId es requerido para la configuración 2FA');
    }
    return new TwoFactorSettings(props);
  }

  public toPublicStatus() {
    return {
      enabled: this.enabled,
      enabledAt: this.enabledAt ? this.enabledAt.toISOString() : null,
      backupCodesRemaining: this.backupCodesHashes.length,
      updatedAt: this.updatedAt.toISOString()
    };
  }
}
