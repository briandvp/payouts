import { ILiquidacionRepository } from '../../ports/repositories/ILiquidacionRepository';

export class DeleteLiquidacionUseCase {
    constructor(private readonly repository: ILiquidacionRepository) { }

    async execute(id: number): Promise<boolean> {
        return this.repository.delete(id);
    }
}
