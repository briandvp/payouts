import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

// Domain & Application
import { PostgresTransactionRepository } from '../database/PostgresTransactionRepository';
import { CreateTransactionUseCase } from '../../application/use-cases/CreateTransactionUseCase';
import { GetTransactionUseCase } from '../../application/use-cases/GetTransactionUseCase';
import { ListTransactionsUseCase } from '../../application/use-cases/ListTransactionsUseCase';
import { UpdateTransactionUseCase } from '../../application/use-cases/UpdateTransactionUseCase';
import { DeleteTransactionUseCase } from '../../application/use-cases/DeleteTransactionUseCase';
import { GenerateMonthlyReportUseCase } from '../../application/use-cases/GenerateMonthlyReportUseCase';
import { GetMonthlyStatsUseCase } from '../../application/use-cases/GetMonthlyStatsUseCase';
import { ReportGeneratorFactory } from '../reports/ReportGeneratorFactory';

// Infrastructure
import { TransactionController } from './controllers/TransactionController';
import { ReportController } from './controllers/ReportController';
import { createTransactionRoutes } from './routes/transactionRoutes';
import { createReportRoutes } from './routes/reportRoutes';

// Liquidaciones
import { PostgresLiquidacionRepository } from '../database/PostgresLiquidacionRepository';
import { createLiquidacionRoutes } from './routes/liquidacionRoutes';

// Swaps
import { PostgresSwapRepository } from '../database/PostgresSwapRepository';
import { createSwapRoutes } from './routes/swapRoutes';

// Seguridad 2FA
import { PostgresTwoFactorRepository } from '../database/PostgresTwoFactorRepository';
import { createTwoFactorRoutes } from './routes/twoFactorRoutes';

// Cargar variables de entorno desde server/.env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Dependency Injection - Arquitectura Hexagonal
// 1. Repositorio (Adaptador de Infraestructura)
// Usando PostgreSQL (Neon) en lugar de SQLite
const transactionRepository = new PostgresTransactionRepository();

// 2. Casos de Uso (Capa de Aplicación)
const createTransactionUseCase = new CreateTransactionUseCase(transactionRepository);
const getTransactionUseCase = new GetTransactionUseCase(transactionRepository);
const listTransactionsUseCase = new ListTransactionsUseCase(transactionRepository);
const updateTransactionUseCase = new UpdateTransactionUseCase(transactionRepository);
const deleteTransactionUseCase = new DeleteTransactionUseCase(transactionRepository);

// Factory para crear casos de uso de reportes dinámicamente según el formato
const createReportUseCase = (format: 'csv' | 'pdf') => {
  const reportGenerator = ReportGeneratorFactory.create(format);
  return new GenerateMonthlyReportUseCase(transactionRepository, reportGenerator);
};

// Para el controlador, crearemos el use case dinámicamente según el formato solicitado
// Por ahora usamos PDF como default
const getMonthlyStatsUseCase = new GetMonthlyStatsUseCase(transactionRepository);

// 3. Controladores (Adaptadores HTTP)
const transactionController = new TransactionController(
  createTransactionUseCase,
  getTransactionUseCase,
  listTransactionsUseCase,
  updateTransactionUseCase,
  deleteTransactionUseCase
);

const reportController = new ReportController(
  transactionRepository,
  getMonthlyStatsUseCase
);

// Repositorio de Liquidaciones
const liquidacionRepository = new PostgresLiquidacionRepository();

// Repositorio de Swaps
const swapRepository = new PostgresSwapRepository();

// Repositorio de Seguridad 2FA
const twoFactorRepository = new PostgresTwoFactorRepository();

// 4. Rutas (Adaptadores HTTP)
app.use('/api/transactions', createTransactionRoutes(transactionController));
app.use('/api/reports', createReportRoutes(reportController));
app.use('/api/liquidaciones', createLiquidacionRoutes(liquidacionRepository));
app.use('/api/swaps', createSwapRoutes(swapRepository));
app.use('/api/security/2fa', createTwoFactorRoutes(twoFactorRepository));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Sistema de pagos funcionando',
    architecture: 'Hexagonal Architecture'
  });
});

// Initialize database and start server
Promise.all([
  PostgresTransactionRepository.initialize(),
  PostgresLiquidacionRepository.initialize(),
  PostgresSwapRepository.initialize(),
  PostgresTwoFactorRepository.initialize()
])
  .then(() => {
    app.listen(PORT, () => {
      console.log('🚀 Servidor corriendo en http://localhost:' + PORT);
      console.log('📊 API disponible en http://localhost:' + PORT + '/api');
      console.log('🏗️  Arquitectura: Hexagonal (Ports & Adapters)');
      console.log('\n📁 Estructura:');
      console.log('   Domain: Entidades y reglas de negocio');
      console.log('   Application: Casos de uso');
      console.log('   Ports: Interfaces (repositorios, generadores)');
      console.log('   Infrastructure: Adaptadores (PostgreSQL/Neon, HTTP, PDF, CSV)');
      console.log('\n📋 Módulos: Transactions, Reports, Liquidaciones, Swaps');
    });
  })
  .catch((error) => {
    console.error('❌ Error al inicializar la base de datos:', error);
    process.exit(1);
  });

export default app;

