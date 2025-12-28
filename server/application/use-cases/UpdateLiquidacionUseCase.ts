import { Liquidacion, LiquidacionReason, LiquidacionStatus } from '../../domain/entities/Liquidacion';
import { ILiquidacionRepository } from '../../ports/repositories/ILiquidacionRepository';

interface LiquidacionUpdateData {
    employeeName?: string;
    employeeDni?: string;
    salary?: number;
    startDate?: Date;
    endDate?: Date;
    reason?: LiquidacionReason;
    status?: LiquidacionStatus;
    details?: string;
    approvedBy?: string;
}

export class UpdateLiquidacionUseCase {
    constructor(private readonly repository: ILiquidacionRepository) { }

    async execute(id: number, data: {
        employeeName?: string;
        employeeDni?: string;
        salary?: number;
        startDate?: string;
        endDate?: string;
        reason?: LiquidacionReason;
        status?: LiquidacionStatus;
        details?: string;
        approvedBy?: string;
    }): Promise<Liquidacion | null> {
        const updateData: LiquidacionUpdateData = {};

        if (data.employeeName) updateData.employeeName = data.employeeName;
        if (data.employeeDni) updateData.employeeDni = data.employeeDni;
        if (data.salary) updateData.salary = data.salary;
        if (data.startDate) updateData.startDate = new Date(data.startDate);
        if (data.endDate) updateData.endDate = new Date(data.endDate);
        if (data.reason) updateData.reason = data.reason;
        if (data.status) updateData.status = data.status;
        if (data.details !== undefined) updateData.details = data.details;
        if (data.approvedBy) updateData.approvedBy = data.approvedBy;

        return this.repository.update(id, updateData as any);
    }
}
