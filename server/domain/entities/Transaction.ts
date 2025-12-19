/**
 * Entidad de Dominio: Transaction
 * Representa una transacción en el dominio del negocio
 * No depende de frameworks ni tecnologías específicas
 */
export class Transaction {
  constructor(
    public readonly id: number | undefined,
    public readonly amount: number,
    public readonly description: string,
    public readonly category: string,
    public readonly date: Date,
    public readonly createdAt?: Date
  ) {
    this.validate();
  }

  private validate(): void {
    if (this.amount <= 0) {
      throw new Error('El monto debe ser mayor a cero');
    }

    if (!this.description || this.description.trim().length === 0) {
      throw new Error('La descripción es requerida');
    }

    if (!this.category || this.category.trim().length === 0) {
      throw new Error('La categoría es requerida');
    }

    if (isNaN(this.date.getTime())) {
      throw new Error('La fecha es inválida');
    }
  }

  /**
   * Calcula si la transacción es del mes especificado
   */
  isInMonth(year: number, month: number): boolean {
    return this.date.getFullYear() === year && 
           this.date.getMonth() + 1 === month;
  }

  /**
   * Factory method para crear una transacción desde datos primitivos
   */
  static create(data: {
    id?: number;
    amount: number;
    description: string;
    category: string;
    date: string | Date;
    createdAt?: string | Date;
  }): Transaction {
    const date = typeof data.date === 'string' ? new Date(data.date) : data.date;
    const createdAt = data.createdAt 
      ? (typeof data.createdAt === 'string' ? new Date(data.createdAt) : data.createdAt)
      : undefined;

    return new Transaction(
      data.id,
      data.amount,
      data.description,
      data.category,
      date,
      createdAt
    );
  }

  /**
   * Convierte la entidad a un objeto plano para persistencia
   */
  toPlainObject(): {
    id?: number;
    amount: number;
    description: string;
    category: string;
    date: string;
    createdAt?: string;
  } {
    return {
      id: this.id,
      amount: this.amount,
      description: this.description,
      category: this.category,
      date: this.date.toISOString().split('T')[0],
      createdAt: this.createdAt?.toISOString()
    };
  }
}

