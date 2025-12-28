import { Swap } from '../../domain/entities/Swap';
import { ISwapRepository } from '../../ports/repositories/ISwapRepository';

export class GetSwapUseCase {
    constructor(private readonly repository: ISwapRepository) { }

    async execute(id: number): Promise<Swap | null> {
        return this.repository.findById(id);
    }
}
