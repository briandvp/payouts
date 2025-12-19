# 🏛️ Arquitectura Hexagonal - Documentación

Este documento explica en detalle la arquitectura hexagonal implementada en este proyecto.

## ¿Qué es la Arquitectura Hexagonal?

La **Arquitectura Hexagonal** (también conocida como **Ports & Adapters**) es un patrón arquitectónico que separa la lógica de negocio de los detalles técnicos. Fue creada por Alistair Cockburn y es ampliamente utilizada en sistemas bancarios y financieros.

## Principios Fundamentales

1. **El dominio es independiente**: La lógica de negocio no depende de frameworks, bases de datos, o tecnologías específicas
2. **Puertos definen contratos**: Las interfaces (puertos) definen qué necesita el sistema, no cómo se implementa
3. **Adaptadores implementan**: Los adaptadores conectan el sistema con el mundo exterior
4. **Inversión de dependencias**: El dominio no depende de la infraestructura, es al revés

## Estructura de Capas

```
┌─────────────────────────────────────────┐
│         INFRASTRUCTURE                  │
│  (Adaptadores - Mundo Exterior)        │
│  - HTTP Controllers                    │
│  - SQLite Repository                   │
│  - PDF/CSV Generators                  │
└──────────────┬──────────────────────────┘
               │ implementa
               ▼
┌─────────────────────────────────────────┐
│            PORTS                        │
│  (Interfaces - Contratos)              │
│  - ITransactionRepository              │
│  - IReportGenerator                    │
└──────────────┬──────────────────────────┘
               │ usa
               ▼
┌─────────────────────────────────────────┐
│         APPLICATION                     │
│  (Casos de Uso - Lógica de Aplicación) │
│  - CreateTransactionUseCase            │
│  - GenerateMonthlyReportUseCase        │
└──────────────┬──────────────────────────┘
               │ usa
               ▼
┌─────────────────────────────────────────┐
│           DOMAIN                        │
│  (Entidades - Lógica de Negocio)       │
│  - Transaction                          │
│  - MonthlyReport                        │
└─────────────────────────────────────────┘
```

## Capas Detalladas

### 1. Domain (Dominio) - El Núcleo

**Ubicación**: `server/domain/`

Contiene las **entidades de negocio** y sus reglas. Esta es la capa más importante y **NO debe depender de nada externo**.

#### Entidades:

- **Transaction**: Representa una transacción financiera
  - Valida que el monto sea positivo
  - Valida que la descripción y categoría existan
  - Contiene métodos de negocio como `isInMonth()`

- **MonthlyReport**: Representa un reporte mensual
  - Calcula totales
  - Agrupa por categoría
  - Contiene lógica de negocio relacionada con reportes

**Características**:
- ✅ No importa Express, SQLite, o cualquier framework
- ✅ Contiene validaciones de negocio
- ✅ Es fácil de testear sin dependencias externas

### 2. Application (Aplicación) - Casos de Uso

**Ubicación**: `server/application/use-cases/`

Contiene los **casos de uso** que orquestan las operaciones de negocio. Dependen solo de **interfaces** (puertos), no de implementaciones concretas.

#### Casos de Uso:

- **CreateTransactionUseCase**: Crea una nueva transacción
- **GetTransactionUseCase**: Obtiene una transacción por ID
- **ListTransactionsUseCase**: Lista todas las transacciones
- **UpdateTransactionUseCase**: Actualiza una transacción
- **DeleteTransactionUseCase**: Elimina una transacción
- **GenerateMonthlyReportUseCase**: Genera un reporte mensual
- **GetMonthlyStatsUseCase**: Obtiene estadísticas del mes

**Características**:
- ✅ Depende solo de interfaces (ITransactionRepository, IReportGenerator)
- ✅ No sabe si la base de datos es SQLite, PostgreSQL, o MongoDB
- ✅ No sabe si el reporte es PDF, CSV, o Excel
- ✅ Fácil de testear con mocks

### 3. Ports (Puertos) - Interfaces

**Ubicación**: `server/ports/`

Define los **contratos** que el dominio y la aplicación necesitan. Son interfaces que especifican QUÉ se necesita, no CÓMO se implementa.

#### Puertos:

- **ITransactionRepository**: Define métodos para persistir transacciones
  - `save()`, `findById()`, `findAll()`, `findByMonth()`, etc.

- **IReportGenerator**: Define métodos para generar reportes
  - `generate()`: Genera un reporte en el formato especificado

**Características**:
- ✅ Son solo interfaces TypeScript
- ✅ Definen contratos claros
- ✅ Permiten múltiples implementaciones

### 4. Infrastructure (Infraestructura) - Adaptadores

**Ubicación**: `server/infrastructure/`

Contiene los **adaptadores** que implementan los puertos y conectan el sistema con el mundo exterior.

#### Adaptadores:

**Base de Datos**:
- **SqliteTransactionRepository**: Implementa `ITransactionRepository` usando SQLite
  - Puede cambiarse fácilmente por PostgreSQLRepository, MongoDBRepository, etc.

**Reportes**:
- **CsvReportGenerator**: Implementa `IReportGenerator` para CSV
- **PdfReportGenerator**: Implementa `IReportGenerator` para PDF
- **ReportGeneratorFactory**: Factory para crear el generador apropiado

**HTTP**:
- **TransactionController**: Adaptador HTTP para transacciones
- **ReportController**: Adaptador HTTP para reportes
- **Routes**: Define las rutas de la API

**Características**:
- ✅ Implementa los puertos definidos
- ✅ Puede cambiarse sin afectar el dominio
- ✅ Conecta el sistema con tecnologías específicas

## Flujo de una Petición

### Ejemplo: Crear una Transacción

```
1. Cliente HTTP → POST /api/transactions
   ↓
2. Infrastructure/HTTP → TransactionController.create()
   ↓
3. Application → CreateTransactionUseCase.execute()
   ↓
4. Domain → Transaction.create() (valida reglas de negocio)
   ↓
5. Application → ITransactionRepository.save() (puerto)
   ↓
6. Infrastructure → SqliteTransactionRepository.save() (adaptador)
   ↓
7. SQLite Database → INSERT INTO transactions...
```

### Ejemplo: Generar Reporte PDF

```
1. Cliente HTTP → GET /api/reports/generate/2024/1/pdf
   ↓
2. Infrastructure/HTTP → ReportController.generate()
   ↓
3. Application → GenerateMonthlyReportUseCase.execute()
   ↓
4. Application → ITransactionRepository.findByMonth() (puerto)
   ↓
5. Infrastructure → SqliteTransactionRepository.findByMonth() (adaptador)
   ↓
6. Domain → MonthlyReport (calcula totales, agrupa por categoría)
   ↓
7. Application → IReportGenerator.generate() (puerto)
   ↓
8. Infrastructure → PdfReportGenerator.generate() (adaptador)
   ↓
9. File System → reporte-enero-2024.pdf
```

## Ventajas de esta Arquitectura

### 1. **Desacoplamiento**
- Cambiar de SQLite a PostgreSQL solo requiere cambiar el adaptador
- El dominio y los casos de uso no se ven afectados

### 2. **Testabilidad**
- Puedes testear el dominio sin base de datos
- Puedes mockear los puertos fácilmente
- Cada capa se testea independientemente

### 3. **Flexibilidad**
- Agregar un nuevo formato de reporte (Excel) es solo crear un nuevo adaptador
- Cambiar de Express a Fastify solo afecta la capa HTTP
- El negocio permanece intacto

### 4. **Mantenibilidad**
- Código organizado y fácil de entender
- Responsabilidades claras en cada capa
- Fácil de escalar y extender

### 5. **Independencia de Frameworks**
- El dominio no está atado a Express, SQLite, etc.
- Puedes cambiar tecnologías sin reescribir el negocio

## Comparación con Arquitectura Tradicional

### ❌ Arquitectura Tradicional (Acoplada)
```
Controller → Service → Repository → Database
```
- Todo está acoplado
- Cambiar la base de datos afecta todo
- Difícil de testear

### ✅ Arquitectura Hexagonal (Desacoplada)
```
HTTP Controller → Use Case → Domain Entity
                      ↓
                  Port (Interface)
                      ↓
              Infrastructure Adapter
```
- Capas independientes
- Cambiar adaptadores no afecta el dominio
- Fácil de testear

## Ejemplo Práctico: Cambiar de SQLite a PostgreSQL

Con arquitectura hexagonal, solo necesitas:

1. Crear `PostgresTransactionRepository` que implemente `ITransactionRepository`
2. Cambiar la inyección de dependencias en `server.ts`
3. **¡Listo!** El resto del código no cambia

```typescript
// Antes
const transactionRepository = new SqliteTransactionRepository();

// Después
const transactionRepository = new PostgresTransactionRepository();
```

El dominio, casos de uso, y controladores **no necesitan cambios**.

## Conclusión

La arquitectura hexagonal es perfecta para sistemas financieros porque:

- ✅ **Separación clara** entre negocio y tecnología
- ✅ **Fácil de mantener** y extender
- ✅ **Testeable** sin dependencias externas
- ✅ **Escalable** - puedes agregar nuevos adaptadores fácilmente
- ✅ **Profesional** - usada por bancos y empresas grandes

Esta es la misma arquitectura que usan los sistemas bancarios para manejar millones de transacciones de forma segura y mantenible.

