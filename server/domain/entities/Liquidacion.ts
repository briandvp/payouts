/**
 * Entidad de Dominio: Liquidacion
 * Representa una liquidación/finiquito de empleado
 * No depende de frameworks ni tecnologías específicas
 */

export type LiquidacionReason = 'renuncia' | 'despido' | 'terminacion_contrato' | 'mutuo_acuerdo';
export type LiquidacionStatus = 'pendiente' | 'aprobada' | 'rechazada' | 'pagada';

export interface LiquidacionCalculations {
    diasTrabajados: number;
    vacacionesProporcionales: number;
    aguinaldoProporcional: number;
    indemnizacion: number;
    totalBruto: number;
    deducciones: number;
    totalNeto: number;
}

export class Liquidacion {
    constructor(
        public readonly id: number | undefined,
        public readonly employeeName: string,
        public readonly employeeDni: string,
        public readonly salary: number,
        public readonly startDate: Date,
        public readonly endDate: Date,
        public readonly reason: LiquidacionReason,
        public readonly status: LiquidacionStatus = 'pendiente',
        public readonly details?: string,
        public readonly createdAt?: Date,
        public readonly approvedAt?: Date,
        public readonly approvedBy?: string
    ) {
        this.validate();
    }

    private validate(): void {
        if (!this.employeeName || this.employeeName.trim().length === 0) {
            throw new Error('El nombre del empleado es requerido');
        }

        if (!this.employeeDni || this.employeeDni.trim().length === 0) {
            throw new Error('El DNI del empleado es requerido');
        }

        if (this.salary <= 0) {
            throw new Error('El salario debe ser mayor a cero');
        }

        if (isNaN(this.startDate.getTime())) {
            throw new Error('La fecha de ingreso es inválida');
        }

        if (isNaN(this.endDate.getTime())) {
            throw new Error('La fecha de retiro es inválida');
        }

        if (this.endDate < this.startDate) {
            throw new Error('La fecha de retiro no puede ser anterior a la fecha de ingreso');
        }

        const validReasons: LiquidacionReason[] = ['renuncia', 'despido', 'terminacion_contrato', 'mutuo_acuerdo'];
        if (!validReasons.includes(this.reason)) {
            throw new Error('El motivo de liquidación no es válido');
        }

        const validStatuses: LiquidacionStatus[] = ['pendiente', 'aprobada', 'rechazada', 'pagada'];
        if (!validStatuses.includes(this.status)) {
            throw new Error('El estado de liquidación no es válido');
        }
    }

    /**
     * Calcula los días trabajados
     */
    getDiasTrabajados(): number {
        const diffTime = Math.abs(this.endDate.getTime() - this.startDate.getTime());
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    /**
     * Calcula los años trabajados
     */
    getAniosTrabajados(): number {
        return this.getDiasTrabajados() / 365;
    }

    /**
     * Calcula vacaciones proporcionales (14 días base por año)
     */
    getVacacionesProporcionales(): number {
        const diasVacacionesAnuales = 14;
        const diasProporcionales = (this.getDiasTrabajados() / 365) * diasVacacionesAnuales;
        const salarioDiario = this.salary / 30;
        return diasProporcionales * salarioDiario;
    }

    /**
     * Calcula aguinaldo proporcional (1 mes por año trabajado)
     */
    getAguinaldoProporcional(): number {
        const diasTrabajados = this.getDiasTrabajados();
        return (diasTrabajados / 365) * this.salary;
    }

    /**
     * Calcula indemnización según motivo
     * - Despido: 1 mes por año trabajado (mínimo 3 meses)
     * - Otros: 0
     */
    getIndemnizacion(): number {
        if (this.reason === 'despido') {
            const anios = this.getAniosTrabajados();
            const mesesIndemnizacion = Math.max(anios, 3); // Mínimo 3 meses
            return mesesIndemnizacion * this.salary;
        }
        return 0;
    }

    /**
     * Calcula el total bruto de la liquidación
     */
    getTotalBruto(): number {
        return this.getVacacionesProporcionales() +
            this.getAguinaldoProporcional() +
            this.getIndemnizacion();
    }

    /**
     * Calcula las deducciones (estimado 10% para aportes)
     */
    getDeducciones(): number {
        return this.getTotalBruto() * 0.10;
    }

    /**
     * Calcula el total neto a pagar
     */
    getTotalNeto(): number {
        return this.getTotalBruto() - this.getDeducciones();
    }

    /**
     * Obtiene todos los cálculos
     */
    getCalculations(): LiquidacionCalculations {
        return {
            diasTrabajados: this.getDiasTrabajados(),
            vacacionesProporcionales: this.getVacacionesProporcionales(),
            aguinaldoProporcional: this.getAguinaldoProporcional(),
            indemnizacion: this.getIndemnizacion(),
            totalBruto: this.getTotalBruto(),
            deducciones: this.getDeducciones(),
            totalNeto: this.getTotalNeto()
        };
    }

    /**
     * Factory method para crear una liquidación desde datos primitivos
     */
    static create(data: {
        id?: number;
        employeeName: string;
        employeeDni: string;
        salary: number;
        startDate: string | Date;
        endDate: string | Date;
        reason: LiquidacionReason;
        status?: LiquidacionStatus;
        details?: string;
        createdAt?: string | Date;
        approvedAt?: string | Date;
        approvedBy?: string;
    }): Liquidacion {
        const startDate = typeof data.startDate === 'string' ? new Date(data.startDate) : data.startDate;
        const endDate = typeof data.endDate === 'string' ? new Date(data.endDate) : data.endDate;
        const createdAt = data.createdAt
            ? (typeof data.createdAt === 'string' ? new Date(data.createdAt) : data.createdAt)
            : undefined;
        const approvedAt = data.approvedAt
            ? (typeof data.approvedAt === 'string' ? new Date(data.approvedAt) : data.approvedAt)
            : undefined;

        return new Liquidacion(
            data.id,
            data.employeeName,
            data.employeeDni,
            data.salary,
            startDate,
            endDate,
            data.reason,
            data.status ?? 'pendiente',
            data.details,
            createdAt,
            approvedAt,
            data.approvedBy
        );
    }

    /**
     * Convierte la entidad a un objeto plano para persistencia
     */
    toPlainObject() {
        const calculations = this.getCalculations();
        return {
            id: this.id,
            employeeName: this.employeeName,
            employeeDni: this.employeeDni,
            salary: this.salary,
            startDate: this.startDate.toISOString().split('T')[0],
            endDate: this.endDate.toISOString().split('T')[0],
            reason: this.reason,
            status: this.status,
            details: this.details,
            createdAt: this.createdAt?.toISOString(),
            approvedAt: this.approvedAt?.toISOString(),
            approvedBy: this.approvedBy,
            calculations
        };
    }
}
