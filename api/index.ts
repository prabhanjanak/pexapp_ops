import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { router as apiRouter } from '../pxapp/server/routes.js';
import { initializeDatabase } from '../pxapp/server/db.js';
import { opExcellenceRouter, initializeOpExcellence } from '../pxapp/server/opExcellence.js';

dotenv.config();

const app = express();

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Email', 'X-User-Id', 'X-Forwarded-User', 'X-Proxy-Secret']
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serverless initialization for both public DB and op_excellence module
let initPromise: Promise<any> | null = null;
app.use(async (_req, _res, next) => {
  if (!initPromise) {
    initPromise = Promise.allSettled([
      initializeDatabase(1, 300).catch((err) => {
        console.error('[Vercel PostgreSQL Init Warning]', err.message);
      }),
      initializeOpExcellence().catch((err) => {
        console.error('[Vercel OpEx Init Warning]', err.message);
      })
    ]);
  }
  await initPromise;
  next();
});

// Module 3: Sankara Operational Excellence Platform sub-path mount
app.use('/op-excellence', opExcellenceRouter);

// Route mount points (handles /api/* as well as direct paths)
app.use('/api', apiRouter);
app.use('/', apiRouter);

export default app;
