import { Router, Request, Response } from 'express';
import { leadRoutes } from '../modules/lead';
import { messageRoutes } from '../modules/message';
import { queueRoutes } from '../modules/queue';
import { aiRoutes } from '../modules/ai';
import { respondSuccess } from '../shared/utils/response';

// Routes to each module - add Aggregator module if cross-module queries grow
const gateway = Router();

gateway.use('/lead', leadRoutes);
gateway.use('/leads', leadRoutes);
gateway.use('/message', messageRoutes);
gateway.use('/queue', queueRoutes);
gateway.use('/ai', aiRoutes);

gateway.get('/health', (_req: Request, res: Response) => {
  respondSuccess(res, 200, {
    status: 'healthy',
    uptime: process.uptime(),
    modules: ['lead', 'message', 'queue', 'ai'],
  });
});

export default gateway;
