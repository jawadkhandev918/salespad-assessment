import { Response } from 'express';
import { v4 as uuid } from 'uuid';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  meta: {
    timestamp: string;
    requestId: string;
  };
}

export function respondSuccess<T>(res: Response, statusCode: number, data: T): void {
  const response: ApiResponse<T> = {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: uuid(),
    },
  };
  res.status(statusCode).json(response);
}

export function respondError(res: Response, statusCode: number, error: string): void {
  const response: ApiResponse = {
    success: false,
    error,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: uuid(),
    },
  };
  res.status(statusCode).json(response);
}