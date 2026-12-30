import type { VercelRequest, VercelResponse } from '@vercel/node';
import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Domain & Application
import { PostgresTransactionRepository } from '../server/infrastructure/database/PostgresTransactionRepository';
import { CreateTransactionUseCase } from '../server/application/use-cases/CreateTransactionUseCase';
import { GetTransactionUseCase } from '../server/application/use-cases/GetTransactionUseCase';
import { ListTransactionsUseCase } from '../server/application/use-cases/ListTransactionsUseCase';
import { UpdateTransactionUseCase } from '../server/application/use-cases/UpdateTransactionUseCase';
import { DeleteTransactionUseCase } from '../server/application/use-cases/DeleteTransactionUseCase';
import { GenerateMonthlyReportUseCase } from '../server/application/use-cases/GenerateMonthlyReportUseCase';
import { GetMonthlyStatsUseCase } from '../server/application/use-cases/GetMonthlyStatsUseCase';
import { ReportGeneratorFactory } from '../server/infrastructure/reports/ReportGeneratorFactory';

// Infrastructure
import { TransactionController } from '../server/infrastructure/http/controllers/TransactionController';
import { ReportController } from '../server/infrastructure/http/controllers/ReportController';
import { createTransactionRoutes } from '../server/infrastructure/http/routes/transactionRoutes';
import { createReportRoutes } from '../server/infrastructure/http/routes/reportRoutes';

// Liquidaciones
import { PostgresLiquidacionRepository } from '../server/infrastructure/database/PostgresLiquidacionRepository';
import { createLiquidacionRoutes } from '../server/infrastructure/http/routes/liquidacionRoutes';

// Swaps
import { PostgresSwapRepository } from '../server/infrastructure/database/PostgresSwapRepository';
import { createSwapRoutes } from '../server/infrastructure/http/routes/swapRoutes';

// Seguridad 2FA
import { PostgresTwoFactorRepository } from '../server/infrastructure/database/PostgresTwoFactorRepository';
import { createTwoFactorRoutes } from '../server/infrastructure/http/routes/twoFactorRoutes';

// Cargar variables de entorno (solo en desarrollo local)
// En Vercel, las variables de entorno se configuran en el dashboard:
// 1. Ve a tu proyecto en Vercel
// 2. Settings > Environment Variables
// 3. Agrega: DATABASE_URL, FRONTEND_URL, etc.
if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

// Crear app Express
const app = express();

// Middleware
app.use(cors({
  origin: [
    'http://localhost:8080',
    process.env.FRONTEND_URL || '*'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Id']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Dependency Injection - Arquitectura Hexagonal
const transactionRepository = new PostgresTransactionRepository();
const liquidacionRepository = new PostgresLiquidacionRepository();
const swapRepository = new PostgresSwapRepository();
const twoFactorRepository = new PostgresTwoFactorRepository();

// Casos de Uso
const createTransactionUseCase = new CreateTransactionUseCase(transactionRepository);
const getTransactionUseCase = new GetTransactionUseCase(transactionRepository);
const listTransactionsUseCase = new ListTransactionsUseCase(transactionRepository);
const updateTransactionUseCase = new UpdateTransactionUseCase(transactionRepository);
const deleteTransactionUseCase = new DeleteTransactionUseCase(transactionRepository);
const getMonthlyStatsUseCase = new GetMonthlyStatsUseCase(transactionRepository);

// Controladores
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

// Rutas - sin prefijo /api porque Vercel rewrite ya lo maneja
// El rewrite /api/(.*) -> /api/index.ts pasa solo la parte después de /api/
app.use('/transactions', createTransactionRoutes(transactionController) as any);
app.use('/reports', createReportRoutes(reportController) as any);
app.use('/liquidaciones', createLiquidacionRoutes(liquidacionRepository) as any);
app.use('/swaps', createSwapRoutes(swapRepository) as any);
app.use('/security/2fa', createTwoFactorRoutes(twoFactorRepository) as any);

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    message: 'Sistema de pagos funcionando',
    architecture: 'Hexagonal Architecture'
  });
});

// Inicializar base de datos (solo una vez)
let dbInitialized = false;

async function initializeDatabase() {
  if (!dbInitialized) {
    try {
      await Promise.all([
        PostgresTransactionRepository.initialize(),
        PostgresLiquidacionRepository.initialize(),
        PostgresSwapRepository.initialize(),
        PostgresTwoFactorRepository.initialize()
      ]);
      dbInitialized = true;
      console.log('✅ Base de datos inicializada (transactions, liquidaciones, swaps, user_two_factor)');
    } catch (error) {
      console.error('❌ Error al inicializar la base de datos:', error);
      // No lanzar error para que la función pueda seguir funcionando
    }
  }
}

// Handler para Vercel Serverless Functions
export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    // Inicializar DB en la primera llamada
    await initializeDatabase();

    // Vercel rewrite /api/(.*) -> /api/index.ts
    // La URL que llega puede ser /api/transactions o /transactions dependiendo de cómo Vercel lo maneje
    // Usamos req.url que contiene la ruta completa de la request original
    const originalUrl = req.url || '/';

    // Extraer la parte después de /api/ si existe
    // Si la URL es /api/transactions, necesitamos /transactions
    // Si la URL es /transactions, la dejamos así
    let urlToUse = originalUrl;
    if (originalUrl.startsWith('/api/')) {
      urlToUse = originalUrl.substring(5); // Remover '/api/'
    } else if (originalUrl.startsWith('/api')) {
      urlToUse = originalUrl.substring(4); // Remover '/api'
    }

    // Asegurarse de que empiece con /
    if (!urlToUse.startsWith('/')) {
      urlToUse = '/' + urlToUse;
    }

    // Log para debugging
    console.log(`[Vercel Handler] Method: ${req.method}, Original URL: ${originalUrl}, Adjusted URL: ${urlToUse}`);

    // Crear una request modificada para Express
    const expressReq = {
      ...req,
      url: urlToUse,
      originalUrl: urlToUse,
      path: urlToUse.split('?')[0], // path sin query string
      baseUrl: '',
      route: undefined
    } as any;

    // Pasar la request a Express
    return new Promise<void>((resolve, reject) => {
      app(expressReq, res as any, (err?: any) => {
        if (err) {
          console.error('[Vercel Handler] Express error:', err);
          // Si Express no manejó la request, responder con 404
          if (!res.headersSent) {
            res.status(404).json({
              error: 'Route not found',
              method: req.method,
              path: urlToUse,
              originalPath: originalUrl
            });
          }
          reject(err);
        } else {
          // Si Express no respondió, responder con 404
          if (!res.headersSent) {
            console.warn(`[Vercel Handler] No response sent for ${req.method} ${urlToUse}`);
            res.status(404).json({
              error: 'Route not found',
              method: req.method,
              path: urlToUse,
              originalPath: originalUrl
            });
          }
          resolve();
        }
      });
    });
  } catch (error) {
    console.error('[Vercel Handler] Unhandled error:', error);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
    throw error;
  }
}

