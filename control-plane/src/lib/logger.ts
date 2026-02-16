import pino from 'pino';

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Main application logger
 * - Development: Pretty printed colored output
 * - Production: JSON for log aggregators (ELK, DataDog, etc.)
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || (isDev ? 'debug' : 'info'),

  // Pretty print in development
  transport: isDev
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname',
        },
      }
    : undefined,

  // Base fields included in every log
  base: {
    service: 'vaultbrix-control-plane',
    version: process.env.npm_package_version || '0.3.0',
    env: process.env.NODE_ENV || 'development',
  },

  // Redact sensitive fields
  redact: {
    paths: [
      'password',
      'token',
      'authorization',
      'cookie',
      'api_key',
      'apiKey',
      'secret',
      'jwt',
      'req.headers.authorization',
      'req.headers.cookie',
    ],
    remove: true,
  },

  // Custom serializers
  serializers: {
    err: pino.stdSerializers.err,
    req: (req) => ({
      method: req.method,
      url: req.url,
      headers: {
        'user-agent': req.headers?.['user-agent'],
        'content-type': req.headers?.['content-type'],
      },
    }),
    res: (res) => ({
      statusCode: res.statusCode,
    }),
  },
});

/**
 * Child loggers for different modules
 * Each includes module name in every log
 */
export const dbLogger = logger.child({ module: 'database' });
export const authLogger = logger.child({ module: 'auth' });
export const schedulerLogger = logger.child({ module: 'scheduler' });
export const httpLogger = logger.child({ module: 'http' });
export const billingLogger = logger.child({ module: 'billing' });
export const sniparaLogger = logger.child({ module: 'snipara' });
export const provisionerLogger = logger.child({ module: 'provisioner' });

/**
 * Request-scoped logger factory
 * Creates a child logger with request ID for tracing
 */
export function createRequestLogger(requestId: string, tenantId?: string) {
  return logger.child({
    requestId,
    tenantId,
    module: 'http',
  });
}

/**
 * Log levels helper
 */
export const LogLevel = {
  TRACE: 'trace',
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  FATAL: 'fatal',
} as const;

export type Logger = typeof logger;
