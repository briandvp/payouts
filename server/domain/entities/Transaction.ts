/**
 * Entidad de Dominio: Transaction
 * Representa una transacción en el dominio del negocio
 * No depende de frameworks ni tecnologías específicas
 */
export class Transaction {
  constructor(
    public readonly id: number | undefined,
    public readonly userId: string,
    public readonly amount: number,
    public readonly description: string,
    public readonly category: string,
    public readonly date: Date,
    public readonly discountPercentage: number = 0,
    public readonly details?: any, // JSON field for additional details (products, taxes, client info, etc.)
    public readonly createdAt?: Date
  ) {
    this.validate();
  }

  private validate(): void {
    if (!this.userId) {
      throw new Error('El ID de usuario es requerido');
    }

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

    if (this.discountPercentage < 0 || this.discountPercentage > 100) {
      throw new Error('El porcentaje de descuento debe estar entre 0 y 100');
    }
  }

  /**
   * Calcula el monto con descuento aplicado
   */
  getFinalAmount(): number {
    const discount = (this.amount * this.discountPercentage) / 100;
    return this.amount - discount;
  }

  /**
   * Calcula el monto del descuento
   */
  getDiscountAmount(): number {
    return (this.amount * this.discountPercentage) / 100;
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
    userId: string;
    amount: number;
    description: string;
    category: string;
    date: string | Date;
    discountPercentage?: number;
    details?: any;
    createdAt?: string | Date;
  }): Transaction {
    const date = typeof data.date === 'string' ? new Date(data.date) : data.date;
    const createdAt = data.createdAt
      ? (typeof data.createdAt === 'string' ? new Date(data.createdAt) : data.createdAt)
      : undefined;

    return new Transaction(
      data.id,
      data.userId,
      data.amount,
      data.description,
      data.category,
      date,
      data.discountPercentage ?? 0,
      data.details,
      createdAt
    );
  }

  /**
   * Convierte la entidad a un objeto plano para persistencia
   */
  toPlainObject(): {
    id?: number;
    userId: string;
    amount: number;
    description: string;
    category: string;
    date: string;
    discountPercentage: number;
    finalAmount: number;
    discountAmount: number;
    details?: any;
    createdAt?: string;
  } {
    return {
      id: this.id,
      userId: this.userId,
      amount: this.amount,
      description: this.description,
      category: this.category,
      date: this.date.toISOString().split('T')[0],
      discountPercentage: this.discountPercentage,
      finalAmount: this.getFinalAmount(),
      discountAmount: this.getDiscountAmount(),
      details: this.details,
      createdAt: this.createdAt?.toISOString()
    };
  }
}

