/**
 * Entidad de Dominio: Swap
 * Representa un intercambio de divisas/monedas
 */

export class Swap {
    constructor(
        public readonly id: number | undefined,
        public readonly fromCurrency: string,
        public readonly toCurrency: string,
        public readonly amount: number,
        public readonly rate: number,
        public readonly date: Date,
        public readonly notes?: string,
        public readonly createdAt?: Date
    ) {
        this.validate();
    }

    private validate(): void {
        if (!this.fromCurrency || this.fromCurrency.trim().length === 0) {
            throw new Error('La moneda de origen es requerida');
        }

        if (!this.toCurrency || this.toCurrency.trim().length === 0) {
            throw new Error('La moneda de destino es requerida');
        }

        if (this.amount <= 0) {
            throw new Error('La cantidad debe ser mayor a cero');
        }

        if (this.rate <= 0) {
            throw new Error('La tasa debe ser mayor a cero');
        }

        if (isNaN(this.date.getTime())) {
            throw new Error('La fecha es inválida');
        }
    }

    /**
     * Calcula el resultado del swap
     */
    getResult(): number {
        return this.amount * this.rate;
    }

    /**
     * Factory method para crear un Swap desde datos primitivos
     */
    static create(data: {
        id?: number;
        fromCurrency: string;
        toCurrency: string;
        amount: number;
        rate: number;
        date: string | Date;
        notes?: string;
        createdAt?: string | Date;
    }): Swap {
        const date = typeof data.date === 'string' ? new Date(data.date) : data.date;
        const createdAt = data.createdAt
            ? (typeof data.createdAt === 'string' ? new Date(data.createdAt) : data.createdAt)
            : undefined;

        return new Swap(
            data.id,
            data.fromCurrency,
            data.toCurrency,
            data.amount,
            data.rate,
            date,
            data.notes,
            createdAt
        );
    }

    /**
     * Convierte la entidad a un objeto plano para persistencia
     */
    toPlainObject() {
        return {
            id: this.id,
            from: this.fromCurrency,
            to: this.toCurrency,
            amount: this.amount,
            rate: this.rate,
            result: this.getResult(),
            date: this.date.toISOString().split('T')[0],
            notes: this.notes,
            createdAt: this.createdAt?.toISOString()
        };
    }
}
