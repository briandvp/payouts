import { Swap } from '../../domain/entities/Swap';
import { ISwapRepository } from '../../ports/repositories/ISwapRepository';

interface SwapUpdateData {
    fromCurrency?: string;
    toCurrency?: string;
    amount?: number;
    rate?: number;
    date?: Date;
    notes?: string;
}

export class UpdateSwapUseCase {
    constructor(private readonly repository: ISwapRepository) { }

    async execute(id: number, data: {
        fromCurrency?: string;
        toCurrency?: string;
        amount?: number;
        rate?: number;
        date?: string;
        notes?: string;
    }): Promise<Swap | null> {
        const updateData: SwapUpdateData = {};

        if (data.fromCurrency) updateData.fromCurrency = data.fromCurrency;
        if (data.toCurrency) updateData.toCurrency = data.toCurrency;
        if (data.amount) updateData.amount = data.amount;
        if (data.rate) updateData.rate = data.rate;
        if (data.date) updateData.date = new Date(data.date);
        if (data.notes !== undefined) updateData.notes = data.notes;

        return this.repository.update(id, updateData as any);
    }
}
