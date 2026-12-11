import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getEnv } from './config/env.js';
import { errorHandler, requestContext } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import productRoutes from './routes/productRoutes.js';
import purchaseRoutes from './routes/purchaseRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import saleRoutes from './routes/saleRoutes.js';
import supplierRoutes from './routes/supplierRoutes.js';

export function createApp(options = {}) {
  const env = options.env ?? getEnv();
  const app = express();
  app.locals.config = env;
  app.locals.databaseConnection = options.databaseConnection;

  app.disable('x-powered-by');
  if (env.nodeEnv === 'production') app.set('trust proxy', 1);
  app.use(requestContext);
  app.use(helmet());
  app.use(cors({
    origin: options.clientUrl ?? env.clientUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Idempotency-Key'],
  }));
  app.use(express.json({ limit: '1mb', strict: true }));
  app.use(cookieParser());

  const api = express.Router();
  api.use(healthRoutes);
  api.use('/auth', authRoutes);
  api.use('/products', productRoutes);
  api.use('/categories', categoryRoutes);
  api.use('/suppliers', supplierRoutes);
  api.use('/inventory', inventoryRoutes);
  api.use('/purchases', purchaseRoutes);
  api.use('/sales', saleRoutes);
  api.use('/reports', reportRoutes);
  app.use('/api', (_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  if (options.prepareDatabase) app.use('/api', options.prepareDatabase);
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
