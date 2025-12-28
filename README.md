# Sistema de Registro de Transacciones (Payouts)

Sistema completo de registro de transacciones con arquitectura hexagonal (Ports & Adapters), separado en cliente y servidor.

## 🏗️ Arquitectura

Este proyecto implementa **Arquitectura Hexagonal** (también conocida como Ports & Adapters), la misma arquitectura utilizada por sistemas bancarios y financieros. Esta arquitectura separa la lógica de negocio de los detalles técnicos, permitiendo:

- **Independencia de frameworks**: El dominio no depende de Express, SQLite, etc.
- **Testabilidad**: Fácil de testear cada capa por separado
- **Flexibilidad**: Cambiar de base de datos o framework sin afectar el negocio
- **Mantenibilidad**: Código organizado y fácil de entender

### Estructura del Proyecto

```
payouts/
├── server/                    # Backend con Arquitectura Hexagonal
│   ├── domain/               # Capa de Dominio (Núcleo del negocio)
│   │   └── entities/         # Entidades de negocio (Transaction, MonthlyReport)
│   ├── application/          # Capa de Aplicación
│   │   └── use-cases/        # Casos de uso (lógica de aplicación)
│   ├── ports/                # Puertos (Interfaces)
│   │   ├── repositories/     # Interfaces de repositorios
│   │   └── report/           # Interfaces de generadores
│   └── infrastructure/       # Capa de Infraestructura (Adaptadores)
│       ├── database/         # Adaptador de base de datos (SQLite)
│       ├── reports/          # Adaptadores de reportes (PDF, CSV)
│       └── http/             # Adaptador HTTP (Express, Controllers, Routes)
│
└── client/                   # Frontend con Node.js + Express + TypeScript
    ├── src/
    │   └── server.ts        # Servidor Express (TypeScript)
    ├── public/              # Archivos estáticos
    │   ├── index.html
    │   ├── styles.css
    │   └── app.js
    ├── package.json
    └── tsconfig.json
```

## 📦 Tecnologías

### Backend (Server)
- **Node.js** + **TypeScript**
- **Express.js** - Framework web
- **SQLite** - Base de datos
- **PDFKit** - Generación de PDFs
- **csv-writer** - Generación de CSVs
- **date-fns** - Manejo de fechas

### Frontend (Client)
- **Node.js** + **TypeScript** + **Express.js** - Servidor web
- **HTML5** + **CSS3** + **JavaScript (Vanilla)** - Interfaz de usuario
- Diseño responsive y moderno

## 🚀 Instalación y Uso

### 1. Instalar dependencias del servidor

```bash
cd server
npm install
```

### 2. Configurar variables de entorno (opcional)

Crear archivo `server/.env`:
```
PORT=3000
NODE_ENV=development
DB_PATH=./data/payouts.db
```

### 3. Iniciar el servidor

```bash
cd server
npm run dev
```

El servidor estará disponible en `http://localhost:3000`

### 4. Instalar dependencias del cliente

```bash
cd client
npm install
```

### 5. Iniciar el cliente

```bash
cd client
npm run dev
```

El cliente estará disponible en `http://localhost:8080`

**Nota:** El cliente también usa TypeScript como el servidor, manteniendo consistencia en todo el proyecto.

## 🚀 Deploy en Vercel

Para información detallada sobre cómo hacer deploy en Vercel y solucionar errores comunes, consulta:

📖 **[DEPLOY_VERCEL.md](./DEPLOY_VERCEL.md)** - Guía completa de deploy con errores comunes y soluciones

### Resumen rápido:
1. Ejecutar `npm run build` antes de commit
2. Verificar que `public/` contiene todos los archivos necesarios
3. Configurar variables de entorno en Vercel Dashboard
4. Las rutas de Express NO deben tener prefijo `/api/` (Vercel ya lo maneja)

## 📡 API Endpoints

### Transacciones

- `GET /api/transactions` - Obtener todas las transacciones
- `GET /api/transactions/:id` - Obtener una transacción por ID
- `POST /api/transactions` - Crear una nueva transacción
- `PUT /api/transactions/:id` - Actualizar una transacción
- `DELETE /api/transactions/:id` - Eliminar una transacción

### Reportes

- `GET /api/reports/stats/:year/:month` - Obtener estadísticas del mes
- `GET /api/reports/generate/:year/:month/:format` - Generar reporte (csv o pdf)
- `GET /api/reports/list` - Listar reportes disponibles
- `GET /api/reports/download/:filename` - Descargar un reporte específico

## 🏛️ Arquitectura Hexagonal - Explicación

### Capas de la Arquitectura

#### 1. **Domain (Dominio)**
- Contiene las **entidades de negocio** y sus reglas
- **No depende de nada externo** (frameworks, bases de datos, etc.)
- Ejemplo: `Transaction`, `MonthlyReport`

#### 2. **Application (Aplicación)**
- Contiene los **casos de uso** (use cases)
- Orquesta las operaciones de negocio
- Depende solo de los **puertos** (interfaces), no de implementaciones
- Ejemplo: `CreateTransactionUseCase`, `GenerateMonthlyReportUseCase`

#### 3. **Ports (Puertos)**
- **Interfaces** que definen contratos
- El dominio y la aplicación definen qué necesitan (puertos de salida)
- Ejemplo: `ITransactionRepository`, `IReportGenerator`

#### 4. **Infrastructure (Infraestructura)**
- **Adaptadores** que implementan los puertos
- Conecta el sistema con el mundo exterior
- Ejemplo: `SqliteTransactionRepository`, `PdfReportGenerator`, `TransactionController`

### Flujo de Datos

```
HTTP Request
    ↓
Infrastructure (HTTP Controller)
    ↓
Application (Use Case)
    ↓
Domain (Entity)
    ↓
Ports (Interface)
    ↓
Infrastructure (Repository/Generator)
    ↓
External System (Database/File System)
```

### Ventajas de esta Arquitectura

1. **Desacoplamiento**: Cambiar de SQLite a PostgreSQL solo requiere cambiar el adaptador
2. **Testabilidad**: Puedes mockear los puertos fácilmente
3. **Escalabilidad**: Agregar nuevos formatos de reporte es solo crear un nuevo adaptador
4. **Mantenibilidad**: Cada capa tiene responsabilidades claras

## 📝 Ejemplos de Uso

### Crear una transacción (API)

```bash
curl -X POST http://localhost:3000/api/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 1500.50,
    "description": "Venta de productos",
    "category": "Ventas",
    "date": "2024-01-15"
  }'
```

### Generar reporte PDF

```bash
curl http://localhost:3000/api/reports/generate/2024/1/pdf -o reporte.pdf
```

### Obtener estadísticas

```bash
curl http://localhost:3000/api/reports/stats/2024/1
```

## 🔧 Scripts Disponibles

### Servidor

- `npm run dev` - Modo desarrollo con hot-reload
- `npm run build` - Compilar TypeScript
- `npm start` - Ejecutar versión compilada
- `npm run lint` - Ejecutar linter

## 📄 Licencia

ISC

## 🎓 Aprendizaje

Este proyecto es un excelente ejemplo para entender:
- Arquitectura Hexagonal (Ports & Adapters)
- Clean Architecture
- Dependency Inversion Principle
- Separation of Concerns
- Cómo los bancos estructuran sus sistemas
