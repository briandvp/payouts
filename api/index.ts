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
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Dependency Injection - Arquitectura Hexagonal
const transactionRepository = new PostgresTransactionRepository();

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

// Rutas - con prefijo /api
app.use('/api/transactions', createTransactionRoutes(transactionController) as any);
app.use('/api/reports', createReportRoutes(reportController) as any);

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
      await PostgresTransactionRepository.initialize();
      dbInitialized = true;
      console.log('✅ Base de datos inicializada');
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
    
    // Ajustar la URL: Vercel rewrite /api/(.*) pasa solo la parte después de /api/
    // Ejemplo: /api/transactions -> req.url será /transactions
    const originalUrl = req.url || '/';
    
    // Si la URL todavía tiene /api, removerlo (por si acaso)
    const urlToUse = originalUrl.startsWith('/api/') 
      ? originalUrl.replace('/api', '') 
      : originalUrl.startsWith('/api') 
        ? originalUrl.replace('/api', '') 
        : originalUrl;
    
    // Log para debugging (solo en desarrollo)
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Vercel Handler] Original URL: ${originalUrl}, Adjusted URL: ${urlToUse}`);
    }
    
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
              path: urlToUse,
              originalPath: originalUrl
            });
          }
          reject(err);
        } else {
          // Si Express no respondió, responder con 404
          if (!res.headersSent) {
            res.status(404).json({ 
              error: 'Route not found',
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

