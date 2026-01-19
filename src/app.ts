import express from 'express';
import cors from 'cors';
import gateway from './gateway';
import { logger } from './shared/logger';
import { initializeEventListeners } from './shared/listeners';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    query: req.query,
    body: req.method !== 'GET' ? req.body : undefined,
  });
  next();
});

// API Gateway
app.use('/api', gateway);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not found',
  });
});

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({
    success: false,
    error: 'Internal server error',
  });
});

// Initialize cross-module event listeners
initializeEventListeners();

// Start server
app.listen(PORT, () => {
  logger.info(`Server started on port ${PORT}`);
  console.log('\nAvailable endpoints:');
  console.log('  POST /api/lead          - Create a lead');
  console.log('  GET  /api/lead/:id      - Get lead');
  console.log('  GET  /api/lead/:id/full - Get lead with full history');
  console.log('  GET  /api/leads         - List all leads');
  console.log('  POST /api/message/send  - Queue outbound message');
  console.log('  POST /api/message/reply - Simulate prospect reply');
  console.log('  POST /api/ai/reply      - Generate AI reply');
  console.log('  GET  /api/queue/lead/:id- Get jobs for lead');
  console.log('  GET  /api/health        - Health check\n');
});

export default app;
