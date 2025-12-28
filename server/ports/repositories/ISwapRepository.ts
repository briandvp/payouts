import { Swap } from '../../domain/entities/Swap';

/**
 * Puerto (Port): ISwapRepository
 * Define la interfaz para el repositorio de swaps
 */
export interface ISwapRepository {
    /**
     * Guarda un nuevo swap
     */
    save(swap: Swap): Promise<Swap>;

    /**
     * Busca un swap por ID
     */
    findById(id: number): Promise<Swap | null>;

    /**
     * Obtiene todos los swaps
     */
    findAll(): Promise<Swap[]>;

    /**
     * Busca swaps por mes y año
     */
    findByMonth(year: number, month: number): Promise<Swap[]>;

    /**
     * Actualiza un swap existente
     */
    update(id: number, swap: Partial<Swap>): Promise<Swap | null>;

    /**
     * Elimina un swap
     */
    delete(id: number): Promise<boolean>;
}
