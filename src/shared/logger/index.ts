type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  timestamp: string;
}

// Swap transport() for CloudWatch/DataDog in production
class Logger {
  private serviceName = 'salespad-api';

  private transport(entry: LogEntry): void {
    const prefix = `[${entry.timestamp}] [${entry.level.toUpperCase()}]`;
    const contextStr = entry.context ? ` ${JSON.stringify(entry.context)}` : '';

    switch (entry.level) {
      case 'error':
        console.error(`${prefix} ${entry.message}${contextStr}`);
        break;
      case 'warn':
        console.warn(`${prefix} ${entry.message}${contextStr}`);
        break;
      case 'debug':
        console.debug(`${prefix} ${entry.message}${contextStr}`);
        break;
      default:
        console.log(`${prefix} ${entry.message}${contextStr}`);
    }
  }

  private log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    this.transport({
      level,
      message,
      context: { ...context, service: this.serviceName },
      timestamp: new Date().toISOString(),
    });
  }

  debug(message: string, context?: Record<string, unknown>): void {
    this.log('debug', message, context);
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context);
  }

  error(message: string, context?: Record<string, unknown>): void {
    this.log('error', message, context);
  }
}

export const logger = new Logger();
