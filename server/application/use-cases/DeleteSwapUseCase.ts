import { ISwapRepository } from '../../ports/repositories/ISwapRepository';

export class DeleteSwapUseCase {
    constructor(private readonly repository: ISwapRepository) { }

    async execute(id: number): Promise<boolean> {
        return this.repository.delete(id);
    }
}
