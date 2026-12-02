import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const app = require('../backend/app');
const { connectDB } = require('../backend/config/db');
const { getJwtSecret } = require('../backend/utils/jwt');
const { applyCorsHeaders } = require('../backend/utils/corsConfig');

function sendJson(res, statusCode, data) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(statusCode).json(data);
  }
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  return res.end(JSON.stringify(data));
}

/**
 * Vercel Serverless Function entry point.
 * Bridges ESM project configuration (root "type": "module") with
 * the CommonJS Express backend architecture via node:module createRequire.
 */
export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  try {
    // 1. Mandatory security configuration verification
    try {
      getJwtSecret();
    } catch (err) {
      console.error('[VERCEL] Security configuration error:', err.message);
      return sendJson(res, 500, {
        success: false,
        code: 'CONFIG_ERROR',
        message: 'Server configuration error: JWT_SECRET environment variable is required in production.',
      });
    }

    // 2. Database connection with safe failure handling
    try {
      await connectDB();
    } catch (err) {
      console.error('[VERCEL] Database initialization error:', err.message);

      // Preserve existing /api/health endpoint functionality even during DB downtime
      const urlPath = (req.url || '').split('?')[0];
      const isHealthCheck = urlPath === '/api/health' || urlPath === '/health';
      if (isHealthCheck) {
        return app(req, res);
      }

      // Return safe 503 Service Unavailable for all database-dependent endpoints
      return sendJson(res, 503, {
        success: false,
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection is temporarily unavailable. Please retry shortly.',
      });
    }

    // 3. Delegate to Express app
    return app(req, res);
  } catch (err) {
    console.error('[VERCEL] Unhandled handler error:', err);
    return sendJson(res, 500, {
      success: false,
      code: 'INTERNAL_SERVER_ERROR',
      message: err?.message || 'Internal Server Error',
    });
  }
}

export { handler };
