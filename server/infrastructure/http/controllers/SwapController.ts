import { Request, Response } from 'express';
import { CreateSwapUseCase } from '../../../application/use-cases/CreateSwapUseCase';
import { GetSwapUseCase } from '../../../application/use-cases/GetSwapUseCase';
import { ListSwapsUseCase } from '../../../application/use-cases/ListSwapsUseCase';
import { UpdateSwapUseCase } from '../../../application/use-cases/UpdateSwapUseCase';
import { DeleteSwapUseCase } from '../../../application/use-cases/DeleteSwapUseCase';
import { ISwapRepository } from '../../../ports/repositories/ISwapRepository';

/**
 * Adaptador HTTP: SwapController
 * Maneja las peticiones HTTP relacionadas con swaps
 */
export class SwapController {
    private createUseCase: CreateSwapUseCase;
    private getUseCase: GetSwapUseCase;
    private listUseCase: ListSwapsUseCase;
    private updateUseCase: UpdateSwapUseCase;
    private deleteUseCase: DeleteSwapUseCase;

    constructor(repository: ISwapRepository) {
        this.createUseCase = new CreateSwapUseCase(repository);
        this.getUseCase = new GetSwapUseCase(repository);
        this.listUseCase = new ListSwapsUseCase(repository);
        this.updateUseCase = new UpdateSwapUseCase(repository);
        this.deleteUseCase = new DeleteSwapUseCase(repository);
    }

    async create(req: Request, res: Response): Promise<void> {
        try {
            // Support both naming conventions (from/to and fromCurrency/toCurrency)
            const fromCurrency = req.body.fromCurrency || req.body.from;
            const toCurrency = req.body.toCurrency || req.body.to;
            const { amount, rate, date, notes } = req.body;

            if (!fromCurrency || !toCurrency || !amount || !rate || !date) {
                res.status(400).json({ error: 'Faltan campos requeridos' });
                return;
            }

            const swap = await this.createUseCase.execute({
                fromCurrency,
                toCurrency,
                amount: parseFloat(amount),
                rate: parseFloat(rate),
                date,
                notes
            });

            res.status(201).json(swap.toPlainObject());
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    }

    async getById(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);
            const swap = await this.getUseCase.execute(id);

            if (!swap) {
                res.status(404).json({ error: 'Swap no encontrado' });
                return;
            }

            res.json(swap.toPlainObject());
        } catch (error: any) {
            res.status(500).json({ error: error.message });
        }
    }

    async list(req: Request, res: Response): Promise<void> {
        try {
            const { year, month } = req.query;

            const filters: { year?: number; month?: number } = {};
            if (year) filters.year = parseInt(year as string);
            if (month) filters.month = parseInt(month as string);

            const swaps = await this.listUseCase.execute(filters);
            res.json(swaps.map(s => s.toPlainObject()));
        } catch (error: any) {
            res.status(500).json({ error: error.message });
        }
    }

    async update(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);
            const fromCurrency = req.body.fromCurrency || req.body.from;
            const toCurrency = req.body.toCurrency || req.body.to;
            const data = {
                ...req.body,
                fromCurrency,
                toCurrency
            };

            const swap = await this.updateUseCase.execute(id, data);

            if (!swap) {
                res.status(404).json({ error: 'Swap no encontrado' });
                return;
            }

            res.json(swap.toPlainObject());
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    }

    async delete(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);
            const deleted = await this.deleteUseCase.execute(id);

            if (!deleted) {
                res.status(404).json({ error: 'Swap no encontrado' });
                return;
            }

            res.json({ message: 'Swap eliminado correctamente' });
        } catch (error: any) {
            res.status(500).json({ error: error.message });
        }
    }
}
