import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import authRoutes from './routes/auth';
import categoriesRoutes from './routes/categories';
import commerceRoutes from './routes/commerce';
import operationsRoutes from './routes/operations';
import productsRoutes from './routes/products';
import { eventBus } from './utils/eventBus';

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers compatible with AI Studio preview iframe
  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Restricted CORS (never wildcard '*' on authenticated endpoints)
  const allowedOrigins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    ...(process.env.APP_URL ? [process.env.APP_URL.replace(/\/$/, '')] : []),
  ]);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  // Rate limiting on auth and general API
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again in a few minutes.' },
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'API rate limit exceeded. Please slow down.' },
  });

  // Safe path-confined static serving for Multer uploaded product images
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = path.basename(req.params.filename || '');
    const resolved = path.resolve(uploadsDir, filename);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Real-time Server-Sent Events stream for instant product/category/order sync
  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const clientId = eventBus.subscribe(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      eventBus.unsubscribe(clientId);
    });
  });

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'GreenCart API', timestamp: new Date().toISOString() });
  });

  // REST API routes
  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/products', apiLimiter, productsRoutes);
  app.use('/api/categories', apiLimiter, categoriesRoutes);
  app.use('/api', apiLimiter, commerceRoutes);
  app.use('/api', apiLimiter, operationsRoutes);

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized error handler (including Multer errors)
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err?.status || (err?.name === 'MulterError' ? 400 : 500);
    const message = err?.message || 'Internal server error.';
    if (status >= 500) {
      console.error('[GreenCart API Error]', err);
    }
    res.status(status).json({ error: message });
  });

  return app;
}
