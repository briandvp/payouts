import { Liquidacion } from '../../domain/entities/Liquidacion';
import { ILiquidacionRepository } from '../../ports/repositories/ILiquidacionRepository';

export class GetLiquidacionUseCase {
    constructor(private readonly repository: ILiquidacionRepository) { }

    async execute(id: number): Promise<Liquidacion | null> {
        return this.repository.findById(id);
    }
}
