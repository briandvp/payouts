import { Liquidacion } from '../../domain/entities/Liquidacion';
import { ILiquidacionRepository } from '../../ports/repositories/ILiquidacionRepository';

export class ListLiquidacionesUseCase {
    constructor(private readonly repository: ILiquidacionRepository) { }

    async execute(filters?: { year?: number; month?: number; status?: string }): Promise<Liquidacion[]> {
        if (filters?.year && filters?.month) {
            return this.repository.findByMonth(filters.year, filters.month);
        }

        if (filters?.status) {
            return this.repository.findByStatus(filters.status);
        }

        return this.repository.findAll();
    }
}
