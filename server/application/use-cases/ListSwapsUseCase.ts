import { Swap } from '../../domain/entities/Swap';
import { ISwapRepository } from '../../ports/repositories/ISwapRepository';

export class ListSwapsUseCase {
    constructor(private readonly repository: ISwapRepository) { }

    async execute(filters?: { year?: number; month?: number }): Promise<Swap[]> {
        if (filters?.year && filters?.month) {
            return this.repository.findByMonth(filters.year, filters.month);
        }
        return this.repository.findAll();
    }
}
