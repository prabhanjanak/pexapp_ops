import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { initializeDatabase } from './db.js';
import { router as apiRouter } from './routes.js';
import { opExcellenceRouter, initializeOpExcellence } from './opExcellence.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

const app = express();
const PORT = parseInt(process.env.PORT || process.env.API_PORT || '3000', 10);

// High-performance Gzip compression middleware (WAN optimization for remote hospital units)
app.use((req, res, next) => {
  const acceptEncoding = (req.headers['accept-encoding'] as string) || '';
  if (!acceptEncoding.includes('gzip')) {
    return next();
  }

  const originalSend = res.send.bind(res);
  const originalJson = res.json.bind(res);

  res.json = (body: any): any => {
    try {
      const payload = typeof body === 'string' ? body : JSON.stringify(body);
      if (Buffer.byteLength(payload) < 1024) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return originalSend(payload);
      }
      zlib.gzip(Buffer.from(payload), (err, compressed) => {
        if (err) {
          originalSend(payload);
          return;
        }
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Vary', 'Accept-Encoding');
        res.removeHeader('Content-Length');
        originalSend(compressed);
      });
      return res;
    } catch (_) {
      return originalJson(body);
    }
  };

  next();
});

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Email', 'X-User-Id', 'X-Forwarded-User', 'X-Proxy-Secret']
}));
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// Request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api')) {
      console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// API Routes
app.use('/api', apiRouter);

// Module 3: Sankara Operational Excellence Platform sub-path mount
app.use('/op-excellence', opExcellenceRouter);

// Serve static frontend assets from dist in production
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  
  // SPA Catch-all (excluding /api and /op-excellence)
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/op-excellence')) {
      return next();
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  // Root fallback if dist has not been built yet
  app.get('/', (req, res) => {
    res.json({
      name: 'Sankara Eye Hospital - Project Patient Experience (PPE) API',
      status: 'online',
      version: '2.0.0',
      database: 'PostgreSQL',
      note: 'Frontend dist folder not found. Run "npm run build" to build client assets.'
    });
  });
}

// Start Server & Database Initialization
async function startServer() {
  try {
    console.log('====================================================');
    console.log('  SANKARA EYE HOSPITAL - PROJECT PATIENT EXPERIENCE ');
    console.log('               PM2 PRODUCTION SERVER                ');
    console.log('====================================================');
    
    await initializeDatabase();
    await initializeOpExcellence();
    
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`[Server] Express & SPA running on http://0.0.0.0:${PORT}`);
      console.log(`[Server] Health Endpoint:   http://localhost:${PORT}/api/health`);
      console.log(`[Server] Units Endpoint:    http://localhost:${PORT}/api/units`);
      console.log(`[Server] OpEx Sub-Path:     http://localhost:${PORT}/op-excellence/`);
      console.log('====================================================\n');
    });

    // Configure resilient timeouts for hospital WAN connections across India
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
    server.requestTimeout = 120000; // 120 seconds response / waiting time

    server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`[Server] Note: Port ${PORT} is already in use by active API server instance.`);
      } else {
        console.error('[Server] Server error:', err);
      }
    });
  } catch (error: any) {
    console.error('[Server] Fatal error initializing server/database:', error);
    process.exit(1);
  }
}

startServer();
