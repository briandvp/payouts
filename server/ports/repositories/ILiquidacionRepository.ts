import { Liquidacion } from '../../domain/entities/Liquidacion';

/**
 * Puerto (Port): ILiquidacionRepository
 * Define la interfaz para el repositorio de liquidaciones
 * La implementación concreta estará en la capa de infraestructura
 */
export interface ILiquidacionRepository {
    /**
     * Guarda una nueva liquidación
     */
    save(liquidacion: Liquidacion): Promise<Liquidacion>;

    /**
     * Busca una liquidación por ID
     */
    findById(id: number): Promise<Liquidacion | null>;

    /**
     * Obtiene todas las liquidaciones
     */
    findAll(): Promise<Liquidacion[]>;

    /**
     * Busca liquidaciones por mes y año
     */
    findByMonth(year: number, month: number): Promise<Liquidacion[]>;

    /**
     * Busca liquidaciones por estado
     */
    findByStatus(status: string): Promise<Liquidacion[]>;

    /**
     * Actualiza una liquidación existente
     */
    update(id: number, liquidacion: Partial<Liquidacion>): Promise<Liquidacion | null>;

    /**
     * Elimina una liquidación
     */
    delete(id: number): Promise<boolean>;
}
