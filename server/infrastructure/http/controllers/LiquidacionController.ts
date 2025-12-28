import { Request, Response } from 'express';
import { CreateLiquidacionUseCase } from '../../../application/use-cases/CreateLiquidacionUseCase';
import { GetLiquidacionUseCase } from '../../../application/use-cases/GetLiquidacionUseCase';
import { ListLiquidacionesUseCase } from '../../../application/use-cases/ListLiquidacionesUseCase';
import { UpdateLiquidacionUseCase } from '../../../application/use-cases/UpdateLiquidacionUseCase';
import { DeleteLiquidacionUseCase } from '../../../application/use-cases/DeleteLiquidacionUseCase';
import { ILiquidacionRepository } from '../../../ports/repositories/ILiquidacionRepository';

/**
 * Adaptador HTTP: LiquidacionController
 * Maneja las peticiones HTTP relacionadas con liquidaciones
 */
export class LiquidacionController {
    private createUseCase: CreateLiquidacionUseCase;
    private getUseCase: GetLiquidacionUseCase;
    private listUseCase: ListLiquidacionesUseCase;
    private updateUseCase: UpdateLiquidacionUseCase;
    private deleteUseCase: DeleteLiquidacionUseCase;

    constructor(repository: ILiquidacionRepository) {
        this.createUseCase = new CreateLiquidacionUseCase(repository);
        this.getUseCase = new GetLiquidacionUseCase(repository);
        this.listUseCase = new ListLiquidacionesUseCase(repository);
        this.updateUseCase = new UpdateLiquidacionUseCase(repository);
        this.deleteUseCase = new DeleteLiquidacionUseCase(repository);
    }

    async create(req: Request, res: Response): Promise<void> {
        try {
            const { employeeName, employeeDni, salary, startDate, endDate, reason, details } = req.body;

            if (!employeeName || !employeeDni || !salary || !startDate || !endDate || !reason) {
                res.status(400).json({ error: 'Faltan campos requeridos' });
                return;
            }

            const liquidacion = await this.createUseCase.execute({
                employeeName,
                employeeDni,
                salary: parseFloat(salary),
                startDate,
                endDate,
                reason,
                details
            });

            res.status(201).json(liquidacion.toPlainObject());
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    }

    async getById(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);
            const liquidacion = await this.getUseCase.execute(id);

            if (!liquidacion) {
                res.status(404).json({ error: 'Liquidación no encontrada' });
                return;
            }

            res.json(liquidacion.toPlainObject());
        } catch (error: any) {
            res.status(500).json({ error: error.message });
        }
    }

    async list(req: Request, res: Response): Promise<void> {
        try {
            const { year, month, status } = req.query;

            const filters: { year?: number; month?: number; status?: string } = {};
            if (year) filters.year = parseInt(year as string);
            if (month) filters.month = parseInt(month as string);
            if (status) filters.status = status as string;

            const liquidaciones = await this.listUseCase.execute(filters);
            res.json(liquidaciones.map(l => l.toPlainObject()));
        } catch (error: any) {
            res.status(500).json({ error: error.message });
        }
    }

    async update(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);
            const data = req.body;

            const liquidacion = await this.updateUseCase.execute(id, data);

            if (!liquidacion) {
                res.status(404).json({ error: 'Liquidación no encontrada' });
                return;
            }

            res.json(liquidacion.toPlainObject());
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    }

    async approve(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);
            const { approvedBy } = req.body;

            const liquidacion = await this.updateUseCase.execute(id, {
                status: 'aprobada',
                approvedBy: approvedBy || 'Sistema'
            });

            if (!liquidacion) {
                res.status(404).json({ error: 'Liquidación no encontrada' });
                return;
            }

            res.json(liquidacion.toPlainObject());
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    }

    async reject(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);

            const liquidacion = await this.updateUseCase.execute(id, {
                status: 'rechazada'
            });

            if (!liquidacion) {
                res.status(404).json({ error: 'Liquidación no encontrada' });
                return;
            }

            res.json(liquidacion.toPlainObject());
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    }

    async markAsPaid(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);

            const liquidacion = await this.updateUseCase.execute(id, {
                status: 'pagada'
            });

            if (!liquidacion) {
                res.status(404).json({ error: 'Liquidación no encontrada' });
                return;
            }

            res.json(liquidacion.toPlainObject());
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    }

    async delete(req: Request, res: Response): Promise<void> {
        try {
            const id = parseInt(req.params.id);
            const deleted = await this.deleteUseCase.execute(id);

            if (!deleted) {
                res.status(404).json({ error: 'Liquidación no encontrada' });
                return;
            }

            res.json({ message: 'Liquidación eliminada correctamente' });
        } catch (error: any) {
            res.status(500).json({ error: error.message });
        }
    }
}
