import { Liquidacion } from '../../domain/entities/Liquidacion';
import { ILiquidacionRepository } from '../../ports/repositories/ILiquidacionRepository';

export class CreateLiquidacionUseCase {
    constructor(private readonly repository: ILiquidacionRepository) { }

    async execute(data: {
        employeeName: string;
        employeeDni: string;
        salary: number;
        startDate: string;
        endDate: string;
        reason: 'renuncia' | 'despido' | 'terminacion_contrato' | 'mutuo_acuerdo';
        details?: string;
    }): Promise<Liquidacion> {
        const liquidacion = Liquidacion.create({
            ...data,
            status: 'pendiente'
        });

        return this.repository.save(liquidacion);
    }
}
