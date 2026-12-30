import crypto from 'crypto';
import QRCode from 'qrcode';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BACKUP_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Sin 0, O, 1, I para evitar confusión
const TOTP_PERIOD_SECONDS = 30;
const TOTP_DIGITS = 6;
const DEFAULT_ISSUER = 'Payouts';

export interface TotpVerificationResult {
  valid: boolean;
  matchedStep?: number;
  replayed?: boolean;
}

/**
 * Servicio criptográfico TOTP (RFC 6238) + Base32 (RFC 4648) + Códigos de Respaldo + Cifrado AES-256-GCM.
 */
export class TotpService {
  private readonly encryptionKey: Buffer;

  constructor(encryptionSecret?: string) {
    const rawKey =
      encryptionSecret ||
      process.env.TWO_FACTOR_ENCRYPTION_KEY ||
      process.env.DATABASE_URL ||
      'payouts-local-2fa-fallback-key';
    this.encryptionKey = crypto.createHash('sha256').update(rawKey).digest();
  }

  /**
   * Genera un secreto aleatorio criptográficamente seguro de 160 bits en Base32.
   */
  public generateSecret(byteLength = 20): string {
    const bytes = crypto.randomBytes(byteLength);
    return this.base32Encode(bytes);
  }

  /**
   * Formatea el secreto Base32 en grupos de 4 caracteres para facilitar lectura manual.
   */
  public formatSecret(secret: string): string {
    const clean = secret.replace(/\s+/g, '').toUpperCase();
    return clean.match(/.{1,4}/g)?.join(' ') ?? clean;
  }

  /**
   * Construye el URI otpauth:// estándar compatible con Google Authenticator, Authy, 1Password, etc.
   */
  public buildOtpAuthUri(accountName: string, secret: string, issuer = DEFAULT_ISSUER): string {
    const cleanSecret = secret.replace(/\s+/g, '').toUpperCase();
    const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
    const params = new URLSearchParams({
      secret: cleanSecret,
      issuer,
      algorithm: 'SHA1',
      digits: String(TOTP_DIGITS),
      period: String(TOTP_PERIOD_SECONDS)
    });
    return `otpauth://totp/${label}?${params.toString()}`;
  }

  /**
   * Genera un Data URL PNG de código QR localmente (el secreto nunca sale a servicios externos).
   */
  public async generateQrDataUrl(otpAuthUri: string): Promise<string> {
    return QRCode.toDataURL(otpAuthUri, {
      errorCorrectionLevel: 'M',
      width: 220,
      margin: 2,
      color: {
        dark: '#1e3a5f',
        light: '#ffffff'
      }
    });
  }

  /**
   * Genera el código TOTP de 6 dígitos para un paso de tiempo específico.
   */
  public generateTotpForStep(secret: string, step: number): string {
    const key = this.base32Decode(secret);
    const counter = Buffer.alloc(8);
    // Escribir entero de 64 bits big-endian
    const high = Math.floor(step / 0x100000000);
    const low = step >>> 0;
    counter.writeUInt32BE(high, 0);
    counter.writeUInt32BE(low, 4);

    const hmac = crypto.createHmac('sha1', key).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binaryCode =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);

    const otp = binaryCode % Math.pow(10, TOTP_DIGITS);
    return otp.toString().padStart(TOTP_DIGITS, '0');
  }

  /**
   * Genera el código TOTP actual (útil para pruebas).
   */
  public generateTotpCode(secret: string, nowMs = Date.now()): string {
    const step = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
    return this.generateTotpForStep(secret, step);
  }

  /**
   * Verifica un código TOTP de 6 dígitos con ventana de tolerancia (±1 paso = ±30s)
   * y protección contra reutilización (replay).
   */
  public verifyTotpCode(
    secret: string,
    inputCode: string,
    options?: { window?: number; lastUsedStep?: number | null; nowMs?: number }
  ): TotpVerificationResult {
    const normalized = inputCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(normalized)) {
      return { valid: false };
    }

    const window = options?.window ?? 1;
    const nowMs = options?.nowMs ?? Date.now();
    const currentStep = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
    const inputBuffer = Buffer.from(normalized, 'utf8');

    for (let offset = -window; offset <= window; offset++) {
      const candidateStep = currentStep + offset;
      if (candidateStep < 0) continue;

      const expected = this.generateTotpForStep(secret, candidateStep);
      const expectedBuffer = Buffer.from(expected, 'utf8');

      if (
        inputBuffer.length === expectedBuffer.length &&
        crypto.timingSafeEqual(inputBuffer, expectedBuffer)
      ) {
        if (options?.lastUsedStep !== undefined && options.lastUsedStep !== null && candidateStep <= options.lastUsedStep) {
          return { valid: false, replayed: true, matchedStep: candidateStep };
        }
        return { valid: true, matchedStep: candidateStep };
      }
    }

    return { valid: false };
  }

  /**
   * Genera códigos de respaldo de un solo uso con formato XXXX-XXXX.
   */
  public generateBackupCodes(count = 8): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      let raw = '';
      const bytes = crypto.randomBytes(8);
      for (let j = 0; j < 8; j++) {
        raw += BACKUP_CODE_ALPHABET[bytes[j] % BACKUP_CODE_ALPHABET.length];
      }
      codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
    }
    return codes;
  }

  /**
   * Hashea un código de respaldo con HMAC-SHA256 usando la clave del servidor.
   */
  public hashBackupCode(code: string): string {
    const normalized = code.replace(/[\s-]+/g, '').toUpperCase();
    return crypto
      .createHmac('sha256', this.encryptionKey)
      .update(`backup-code:${normalized}`)
      .digest('hex');
  }

  /**
   * Verifica un código de respaldo contra la lista de hashes y consume el código utilizado.
   */
  public verifyAndConsumeBackupCode(
    inputCode: string,
    storedHashes: string[]
  ): { valid: boolean; remainingHashes: string[] } {
    const normalized = inputCode.replace(/[\s-]+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(normalized) || storedHashes.length === 0) {
      return { valid: false, remainingHashes: storedHashes };
    }

    const candidateHash = this.hashBackupCode(normalized);
    const candidateBuf = Buffer.from(candidateHash, 'hex');

    let matchedIndex = -1;
    for (let i = 0; i < storedHashes.length; i++) {
      try {
        const storedBuf = Buffer.from(storedHashes[i], 'hex');
        if (storedBuf.length === candidateBuf.length && crypto.timingSafeEqual(storedBuf, candidateBuf)) {
          matchedIndex = i;
          break;
        }
      } catch {
        // Ignorar hashes malformados
      }
    }

    if (matchedIndex === -1) {
      return { valid: false, remainingHashes: storedHashes };
    }

    const remainingHashes = storedHashes.filter((_, idx) => idx !== matchedIndex);
    return { valid: true, remainingHashes };
  }

  /**
   * Cifra el secreto TOTP en reposo con AES-256-GCM.
   */
  public encryptSecret(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
  }

  /**
   * Descifra el secreto TOTP almacenado con AES-256-GCM.
   */
  public decryptSecret(ciphertext: string): string {
    const parts = ciphertext.split(':');
    if (parts.length !== 3) {
      throw new Error('Formato de secreto cifrado inválido');
    }
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(tagB64, 'base64');
    const encrypted = Buffer.from(dataB64, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', this.encryptionKey, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  }

  private base32Encode(buffer: Buffer): string {
    let bits = 0;
    let value = 0;
    let output = '';

    for (let i = 0; i < buffer.length; i++) {
      value = (value << 8) | buffer[i];
      bits += 8;

      while (bits >= 5) {
        output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }

    if (bits > 0) {
      output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }

    return output;
  }

  private base32Decode(input: string): Buffer {
    const clean = input.replace(/[\s=]+/g, '').toUpperCase();
    let bits = 0;
    let value = 0;
    const bytes: number[] = [];

    for (let i = 0; i < clean.length; i++) {
      const idx = BASE32_ALPHABET.indexOf(clean[i]);
      if (idx === -1) {
        throw new Error(`Carácter Base32 inválido: ${clean[i]}`);
      }
      value = (value << 5) | idx;
      bits += 5;

      if (bits >= 8) {
        bytes.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }

    return Buffer.from(bytes);
  }
}
