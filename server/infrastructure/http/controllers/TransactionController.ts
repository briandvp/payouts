import { Request, Response } from 'express';
import { CreateTransactionUseCase } from '../../../application/use-cases/CreateTransactionUseCase';
import { GetTransactionUseCase } from '../../../application/use-cases/GetTransactionUseCase';
import { ListTransactionsUseCase } from '../../../application/use-cases/ListTransactionsUseCase';
import { UpdateTransactionUseCase } from '../../../application/use-cases/UpdateTransactionUseCase';
import { DeleteTransactionUseCase } from '../../../application/use-cases/DeleteTransactionUseCase';

/**
 * Controlador HTTP: TransactionController
 * Adaptador que conecta las peticiones HTTP con los casos de uso
 */
export class TransactionController {
  constructor(
    private createUseCase: CreateTransactionUseCase,
    private getUseCase: GetTransactionUseCase,
    private listUseCase: ListTransactionsUseCase,
    private updateUseCase: UpdateTransactionUseCase,
    private deleteUseCase: DeleteTransactionUseCase
  ) { }

  /**
   * Extrae el userId del header de la petición
   * @param req Express Request
   * @returns userId string (default: 'default_user' si no se proporciona)
   */
  private getUserId(req: Request): string {
    const userId = req.headers['x-user-id'];
    if (typeof userId === 'string' && userId.trim()) {
      return userId.trim();
    }
    return 'default_user';
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const { amount, description, category, date, discountPercentage, details } = req.body;

      if (!amount || !description || !category || !date) {
        res.status(400).json({
          error: 'Faltan campos requeridos: amount, description, category, date'
        });
        return;
      }

      const transaction = await this.createUseCase.execute({
        userId,
        amount: parseFloat(amount),
        description,
        category,
        date,
        discountPercentage: discountPercentage !== undefined ? parseFloat(discountPercentage) : 0,
        details: details
      });

      res.status(201).json(transaction.toPlainObject());
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al crear la transacción' });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const id = parseInt(req.params.id);
      const transaction = await this.getUseCase.execute(id, userId);

      if (!transaction) {
        res.status(404).json({ error: 'Transacción no encontrada' });
        return;
      }

      res.json(transaction.toPlainObject());
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al obtener la transacción' });
    }
  }

  async list(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const transactions = await this.listUseCase.execute(userId);
      res.json(transactions.map(t => t.toPlainObject()));
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al obtener transacciones' });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const id = parseInt(req.params.id);
      const { amount, description, category, date, discountPercentage, details } = req.body;

      const transaction = await this.updateUseCase.execute(id, userId, {
        amount: amount !== undefined ? parseFloat(amount) : undefined,
        description,
        category,
        date,
        discountPercentage: discountPercentage !== undefined ? parseFloat(discountPercentage) : undefined,
        details: details !== undefined ? details : undefined
      });

      if (!transaction) {
        res.status(404).json({ error: 'Transacción no encontrada' });
        return;
      }

      res.json(transaction.toPlainObject());
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al actualizar la transacción' });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const id = parseInt(req.params.id);
      const deleted = await this.deleteUseCase.execute(id, userId);

      if (!deleted) {
        res.status(404).json({ error: 'Transacción no encontrada' });
        return;
      }

      res.json({ message: 'Transacción eliminada correctamente' });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Error al eliminar la transacción' });
    }
  }
}
