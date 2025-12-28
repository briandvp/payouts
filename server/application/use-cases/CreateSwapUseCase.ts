import { Swap } from '../../domain/entities/Swap';
import { ISwapRepository } from '../../ports/repositories/ISwapRepository';

export class CreateSwapUseCase {
    constructor(private readonly repository: ISwapRepository) { }

    async execute(data: {
        fromCurrency: string;
        toCurrency: string;
        amount: number;
        rate: number;
        date: string;
        notes?: string;
    }): Promise<Swap> {
        const swap = Swap.create(data);
        return this.repository.save(swap);
    }
}
