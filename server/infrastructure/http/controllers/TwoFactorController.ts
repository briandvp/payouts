import { Request, Response } from 'express';
import { TwoFactorUseCase } from '../../../application/use-cases/TwoFactorUseCase';
import { ITwoFactorRepository } from '../../../ports/repositories/ITwoFactorRepository';

/**
 * Adaptador HTTP: TwoFactorController
 * Expone los endpoints REST para gestionar la seguridad 2FA (TOTP).
 */
export class TwoFactorController {
  private readonly useCase: TwoFactorUseCase;

  constructor(repository: ITwoFactorRepository) {
    this.useCase = new TwoFactorUseCase(repository);
  }

  private getUserId(req: Request): string | null {
    const headerUser = req.headers['x-user-id'];
    if (typeof headerUser === 'string' && headerUser.trim()) {
      return headerUser.trim().toLowerCase();
    }
    const bodyEmail = req.body?.email;
    if (typeof bodyEmail === 'string' && bodyEmail.trim()) {
      return bodyEmail.trim().toLowerCase();
    }
    return null;
  }

  async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      if (!userId) {
        res.status(400).json({ error: 'Usuario no identificado (header X-User-Id requerido)' });
        return;
      }

      const status = await this.useCase.getStatus(userId);
      res.json(status);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al obtener estado de 2FA' });
    }
  }

  async initiateSetup(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      if (!userId) {
        res.status(400).json({ error: 'Usuario no identificado' });
        return;
      }

      const setupData = await this.useCase.initiateSetup(userId);
      res.json(setupData);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Error al iniciar configuración 2FA' });
    }
  }

  async confirmEnable(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

      if (!userId) {
        res.status(400).json({ error: 'Usuario no identificado' });
        return;
      }

      if (!code) {
        res.status(400).json({ error: 'Ingresá el código de 6 dígitos de tu app autenticadora' });
        return;
      }

      const result = await this.useCase.confirmEnable(userId, code);
      res.json(result);
    } catch (error: any) {
      const status = error.message?.includes('Demasiados intentos') ? 429 : 400;
      res.status(status).json({ error: error.message || 'Error al activar 2FA' });
    }
  }

  async verifyCode(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

      if (!userId) {
        res.status(400).json({ error: 'Usuario no identificado' });
        return;
      }

      if (!code) {
        res.status(400).json({ error: 'Ingresá un código de verificación' });
        return;
      }

      const result = await this.useCase.verifyCode(userId, code);
      if (!result.valid) {
        res.status(401).json(result);
        return;
      }

      res.json(result);
    } catch (error: any) {
      const status = error.message?.includes('Demasiados intentos') ? 429 : 400;
      res.status(status).json({ valid: false, error: error.message || 'Error al verificar código 2FA' });
    }
  }

  async disable(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

      if (!userId) {
        res.status(400).json({ error: 'Usuario no identificado' });
        return;
      }

      if (!code) {
        res.status(400).json({ error: 'Ingresá tu código 2FA actual o un código de respaldo para desactivar' });
        return;
      }

      const result = await this.useCase.disable(userId, code);
      res.json(result);
    } catch (error: any) {
      const status = error.message?.includes('Demasiados intentos') ? 429 : 400;
      res.status(status).json({ error: error.message || 'Error al desactivar 2FA' });
    }
  }

  async regenerateBackupCodes(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

      if (!userId) {
        res.status(400).json({ error: 'Usuario no identificado' });
        return;
      }

      if (!code) {
        res.status(400).json({ error: 'Ingresá un código 2FA de 6 dígitos para regenerar códigos de respaldo' });
        return;
      }

      const result = await this.useCase.regenerateBackupCodes(userId, code);
      res.json(result);
    } catch (error: any) {
      const status = error.message?.includes('Demasiados intentos') ? 429 : 400;
      res.status(status).json({ error: error.message || 'Error al regenerar códigos de respaldo' });
    }
  }
}
