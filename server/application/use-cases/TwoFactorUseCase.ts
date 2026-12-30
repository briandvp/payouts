import { TwoFactorSettings } from '../../domain/entities/TwoFactorSettings';
import { ITwoFactorRepository } from '../../ports/repositories/ITwoFactorRepository';
import { TotpService } from '../../infrastructure/security/TotpService';

interface FailedAttemptBucket {
  count: number;
  resetAt: number;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000; // 5 minutos

/**
 * Casos de Uso de Autenticación de Dos Factores (2FA / TOTP).
 */
export class TwoFactorUseCase {
  private readonly failedAttempts = new Map<string, FailedAttemptBucket>();

  constructor(
    private readonly repository: ITwoFactorRepository,
    private readonly totpService: TotpService = new TotpService()
  ) {}

  private normalizeUserId(userId: string): string {
    return userId.trim().toLowerCase();
  }

  private assertNotRateLimited(userId: string): void {
    const key = this.normalizeUserId(userId);
    const bucket = this.failedAttempts.get(key);
    const now = Date.now();

    if (bucket && now < bucket.resetAt && bucket.count >= MAX_FAILED_ATTEMPTS) {
      const remainingSec = Math.ceil((bucket.resetAt - now) / 1000);
      throw new Error(
        `Demasiados intentos fallidos. Intentá nuevamente en ${remainingSec} segundos.`
      );
    }

    if (bucket && now >= bucket.resetAt) {
      this.failedAttempts.delete(key);
    }
  }

  private recordFailedAttempt(userId: string): void {
    const key = this.normalizeUserId(userId);
    const now = Date.now();
    const bucket = this.failedAttempts.get(key);

    if (!bucket || now >= bucket.resetAt) {
      this.failedAttempts.set(key, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
    } else {
      bucket.count += 1;
    }
  }

  private clearFailedAttempts(userId: string): void {
    this.failedAttempts.delete(this.normalizeUserId(userId));
  }

  async getStatus(userId: string) {
    const normalizedId = this.normalizeUserId(userId);
    const existing = await this.repository.findByUserId(normalizedId);

    if (!existing) {
      return {
        enabled: false,
        enabledAt: null,
        backupCodesRemaining: 0,
        updatedAt: null
      };
    }

    return existing.toPublicStatus();
  }

  async initiateSetup(userId: string) {
    const normalizedId = this.normalizeUserId(userId);
    const existing = await this.repository.findByUserId(normalizedId);

    if (existing?.enabled) {
      throw new Error('La autenticación de dos factores ya se encuentra activada.');
    }

    const secret = this.totpService.generateSecret();
    const formattedSecret = this.totpService.formatSecret(secret);
    const otpAuthUri = this.totpService.buildOtpAuthUri(normalizedId, secret, 'Payouts');
    const qrCodeDataUrl = await this.totpService.generateQrDataUrl(otpAuthUri);
    const encryptedPending = this.totpService.encryptSecret(secret);

    const updated = TwoFactorSettings.create({
      userId: normalizedId,
      enabled: false,
      secretEncrypted: existing?.secretEncrypted ?? null,
      pendingSecretEncrypted: encryptedPending,
      backupCodesHashes: existing?.backupCodesHashes ?? [],
      lastUsedStep: existing?.lastUsedStep ?? null,
      enabledAt: existing?.enabledAt ?? null
    });

    await this.repository.upsert(updated);

    return {
      secret,
      formattedSecret,
      otpAuthUri,
      qrCodeDataUrl,
      issuer: 'Payouts',
      accountName: normalizedId
    };
  }

  async confirmEnable(userId: string, code: string) {
    const normalizedId = this.normalizeUserId(userId);
    this.assertNotRateLimited(normalizedId);

    const existing = await this.repository.findByUserId(normalizedId);
    if (!existing || !existing.pendingSecretEncrypted) {
      throw new Error('No hay una configuración 2FA pendiente. Iniciá el proceso nuevamente.');
    }

    if (existing.enabled) {
      throw new Error('La autenticación de dos factores ya está activada.');
    }

    const pendingSecret = this.totpService.decryptSecret(existing.pendingSecretEncrypted);
    const verification = this.totpService.verifyTotpCode(pendingSecret, code, { window: 1 });

    if (!verification.valid) {
      this.recordFailedAttempt(normalizedId);
      throw new Error('Código de verificación inválido o expirado. Revisá tu app autenticadora.');
    }

    this.clearFailedAttempts(normalizedId);

    const backupCodes = this.totpService.generateBackupCodes(8);
    const backupCodesHashes = backupCodes.map((c) => this.totpService.hashBackupCode(c));
    const enabledAt = new Date();

    const activated = TwoFactorSettings.create({
      userId: normalizedId,
      enabled: true,
      secretEncrypted: existing.pendingSecretEncrypted,
      pendingSecretEncrypted: null,
      backupCodesHashes,
      lastUsedStep: verification.matchedStep ?? null,
      enabledAt
    });

    await this.repository.upsert(activated);

    return {
      enabled: true,
      enabledAt: enabledAt.toISOString(),
      backupCodes,
      backupCodesRemaining: backupCodes.length
    };
  }

  async verifyCode(userId: string, code: string) {
    const normalizedId = this.normalizeUserId(userId);
    this.assertNotRateLimited(normalizedId);

    const existing = await this.repository.findByUserId(normalizedId);
    if (!existing || !existing.enabled || !existing.secretEncrypted) {
      return { valid: true, method: 'not_enabled', backupCodesRemaining: 0 };
    }

    const secret = this.totpService.decryptSecret(existing.secretEncrypted);
    const totpCheck = this.totpService.verifyTotpCode(secret, code, {
      window: 1,
      lastUsedStep: existing.lastUsedStep
    });

    if (totpCheck.replayed) {
      this.recordFailedAttempt(normalizedId);
      return {
        valid: false,
        replayed: true,
        error: 'Este código ya fue utilizado. Esperá al siguiente código de 30 segundos.'
      };
    }

    if (totpCheck.valid) {
      this.clearFailedAttempts(normalizedId);
      const updated = TwoFactorSettings.create({
        userId: normalizedId,
        enabled: true,
        secretEncrypted: existing.secretEncrypted,
        pendingSecretEncrypted: existing.pendingSecretEncrypted,
        backupCodesHashes: existing.backupCodesHashes,
        lastUsedStep: totpCheck.matchedStep ?? existing.lastUsedStep,
        enabledAt: existing.enabledAt
      });
      await this.repository.upsert(updated);

      return {
        valid: true,
        method: 'totp',
        backupCodesRemaining: existing.backupCodesHashes.length
      };
    }

    // Si no es TOTP válido, intentar como código de respaldo de un solo uso
    const backupCheck = this.totpService.verifyAndConsumeBackupCode(
      code,
      existing.backupCodesHashes
    );

    if (backupCheck.valid) {
      this.clearFailedAttempts(normalizedId);
      const updated = TwoFactorSettings.create({
        userId: normalizedId,
        enabled: true,
        secretEncrypted: existing.secretEncrypted,
        pendingSecretEncrypted: existing.pendingSecretEncrypted,
        backupCodesHashes: backupCheck.remainingHashes,
        lastUsedStep: existing.lastUsedStep,
        enabledAt: existing.enabledAt
      });
      await this.repository.upsert(updated);

      return {
        valid: true,
        method: 'backup_code',
        backupCodesRemaining: backupCheck.remainingHashes.length
      };
    }

    this.recordFailedAttempt(normalizedId);
    return {
      valid: false,
      error: 'Código 2FA o código de respaldo inválido.'
    };
  }

  async disable(userId: string, code: string) {
    const normalizedId = this.normalizeUserId(userId);
    this.assertNotRateLimited(normalizedId);

    const existing = await this.repository.findByUserId(normalizedId);
    if (!existing || !existing.enabled || !existing.secretEncrypted) {
      return { enabled: false };
    }

    const secret = this.totpService.decryptSecret(existing.secretEncrypted);
    const totpCheck = this.totpService.verifyTotpCode(secret, code, {
      window: 1,
      lastUsedStep: existing.lastUsedStep
    });

    let authorized = totpCheck.valid;
    if (!authorized) {
      if (totpCheck.replayed) {
        this.recordFailedAttempt(normalizedId);
        throw new Error('Este código ya fue utilizado. Esperá al siguiente código de 30 segundos.');
      }
      const backupCheck = this.totpService.verifyAndConsumeBackupCode(
        code,
        existing.backupCodesHashes
      );
      authorized = backupCheck.valid;
    }

    if (!authorized) {
      this.recordFailedAttempt(normalizedId);
      throw new Error('Código inválido. Ingresá un código 2FA actual o un código de respaldo válido para desactivar.');
    }

    this.clearFailedAttempts(normalizedId);

    const disabled = TwoFactorSettings.create({
      userId: normalizedId,
      enabled: false,
      secretEncrypted: null,
      pendingSecretEncrypted: null,
      backupCodesHashes: [],
      lastUsedStep: null,
      enabledAt: null
    });

    await this.repository.upsert(disabled);

    return {
      enabled: false,
      enabledAt: null,
      backupCodesRemaining: 0
    };
  }

  async regenerateBackupCodes(userId: string, code: string) {
    const normalizedId = this.normalizeUserId(userId);
    this.assertNotRateLimited(normalizedId);

    const existing = await this.repository.findByUserId(normalizedId);
    if (!existing || !existing.enabled || !existing.secretEncrypted) {
      throw new Error('La autenticación de dos factores no está activada.');
    }

    const secret = this.totpService.decryptSecret(existing.secretEncrypted);
    const totpCheck = this.totpService.verifyTotpCode(secret, code, {
      window: 1,
      lastUsedStep: existing.lastUsedStep
    });

    if (totpCheck.replayed) {
      this.recordFailedAttempt(normalizedId);
      throw new Error('Este código ya fue utilizado. Esperá al siguiente código de 30 segundos.');
    }

    if (!totpCheck.valid) {
      this.recordFailedAttempt(normalizedId);
      throw new Error('Código 2FA inválido. Ingresá el código de 6 dígitos de tu app autenticadora.');
    }

    this.clearFailedAttempts(normalizedId);

    const backupCodes = this.totpService.generateBackupCodes(8);
    const backupCodesHashes = backupCodes.map((c) => this.totpService.hashBackupCode(c));

    const updated = TwoFactorSettings.create({
      userId: normalizedId,
      enabled: true,
      secretEncrypted: existing.secretEncrypted,
      pendingSecretEncrypted: null,
      backupCodesHashes,
      lastUsedStep: totpCheck.matchedStep ?? existing.lastUsedStep,
      enabledAt: existing.enabledAt
    });

    await this.repository.upsert(updated);

    return {
      backupCodes,
      backupCodesRemaining: backupCodes.length
    };
  }
}
