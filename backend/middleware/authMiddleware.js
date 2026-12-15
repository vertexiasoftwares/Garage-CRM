/**
 * Authentication & Tenant Context Middleware
 *
 * Enforces signed JWT authentication on protected routes and establishes
 * request-scoped tenant isolation via AsyncLocalStorage.
 *
 * Derives tenant database connection STRICTLY from trusted JWT claims
 * (or local stored configuration on desktop fallback) — NEVER trusting
 * client-supplied headers or body parameters.
 */

const { verifyToken } = require('../utils/jwt');
const { tenantStorage, getTenantModels } = require('../utils/tenantModels');
const { getStoredDatabaseName } = require('../config/db');
require('../models/License');

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }
  const parts = authHeader.trim().split(' ');
  if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
    return parts[1];
  }
  return null;
}

function requireAuth(req, res, next) {
  const token = extractBearerToken(req);

  if (token) {
    try {
      const payload = verifyToken(token);

      if (!payload || !payload.sub || !payload.username || !payload.databaseName || !payload.role) {
        return res.status(401).json({
          success: false,
          code: 'AUTH_INVALID_TOKEN',
          message: 'Invalid session claims: user identity, role, or tenant database not resolved.',
        });
      }

      const tenantDbName = payload.databaseName;
      const tenant = getTenantModels(tenantDbName);

      req.user = payload;
      req.tenantDb = tenant.tenantDb;
      req.models = tenant.models;

      // Run remaining middleware and controller inside AsyncLocalStorage context
      return tenantStorage.run(
        {
          tenantDb: tenant.tenantDb,
          tenantDbName,
          models: tenant.models,
        },
        () => next()
      );
    } catch (err) {
      const isExpired = err.message && err.message.toLowerCase().includes('expired');
      return res.status(401).json({
        success: false,
        code: isExpired ? 'AUTH_TOKEN_EXPIRED' : 'AUTH_INVALID_TOKEN',
        message: err.message || 'Invalid or expired authentication token. Please log in again.',
      });
    }
  }

  // Fallback for local desktop single-user installations & LAN access
  const isCloudEnvironment = !!process.env.VERCEL;
  const isLoopback =
    req.ip === '127.0.0.1' ||
    req.ip === '::1' ||
    req.ip === '::ffff:127.0.0.1' ||
    req.hostname === 'localhost' ||
    req.hostname === '127.0.0.1';

  const isPrivateLan =
    isLoopback ||
    (typeof req.ip === 'string' && (
      req.ip.startsWith('192.168.') ||
      req.ip.startsWith('10.') ||
      req.ip.startsWith('::ffff:192.168.') ||
      req.ip.startsWith('::ffff:10.') ||
      /^172\.(1[6-9]|2[0-9]|3[01])\./.test(req.ip.replace(/^::ffff:/, ''))
    ));

  if (!isCloudEnvironment && (isLoopback || isPrivateLan)) {
    const localDbName = getStoredDatabaseName() || 'garage_system_master';
    const tenant = getTenantModels(localDbName);

    req.user = {
      sub: 'local_desktop_user',
      username: 'admin',
      role: 'owner',
      databaseName: localDbName,
      isDesktopFallback: true,
    };
    req.tenantDb = tenant.tenantDb;
    req.models = tenant.models;

    return tenantStorage.run(
      {
        tenantDb: tenant.tenantDb,
        tenantDbName: localDbName,
        models: tenant.models,
      },
      () => next()
    );
  }

  return res.status(401).json({
    success: false,
    code: 'AUTH_REQUIRED',
    message: 'Access denied. Valid Bearer authentication token is required.',
  });
}

function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required.',
      });
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'AUTH_FORBIDDEN',
        message: `Forbidden: role '${req.user.role}' lacks permission for this action.`,
      });
    }

    next();
  };
}

async function requireActiveLicense(req, res, next) {
  try {
    // 1. Check tenant-scoped License model (set by requireAuth via AsyncLocalStorage / req.models)
    const TenantLicense = req.models && req.models.License;
    if (TenantLicense) {
      const licenseDoc = await TenantLicense.findOne().sort({ createdAt: -1 }).catch(() => null);
      if (licenseDoc) {
        const statusStr = licenseDoc.status || 'ACTIVE';
        const isDatedExpired =
          licenseDoc.licenseType !== 'PERMANENT' &&
          licenseDoc.expiresAt &&
          new Date(licenseDoc.expiresAt).getTime() <= Date.now();
        if (
          statusStr === 'SUSPENDED' ||
          statusStr === 'EXPIRED' ||
          statusStr === 'DEVICE_RELEASED' ||
          isDatedExpired
        ) {
          return res.status(423).json({
            success: false,
            code: 'LICENSE_LOCKED',
            status: isDatedExpired ? 'EXPIRED' : statusStr,
            message:
              isDatedExpired || statusStr === 'EXPIRED'
                ? 'License has expired. Please renew with Vertexia.'
                : 'Software license is paused or released. Contact Vertexia support.',
          });
        }
        if (statusStr === 'ACTIVE') {
          return next();
        }
      }
    }

    // 2. Remote cloud sessions already verified central workshop license at login
    if (req.user && req.user.isRemoteSession) {
      return next();
    }

    // 3. Fallback for local desktop installations
    const licenseManager = require('../services/licenseManager');
    const status = await licenseManager.getStatus();
    if (!status.license || !status.license.accessAllowed) {
      return res.status(423).json({
        success: false,
        code: 'LICENSE_LOCKED',
        status: status.license?.status || 'LOCKED',
        message: status.license?.message || 'Software license has expired or is locked. Please renew with Vertexia.',
        license: status.license,
      });
    }
  } catch (err) {
    console.warn('[LICENSE GATE] Check notice:', err.message);
  }
  next();
}

module.exports = {
  requireAuth,
  requireRole,
  requireActiveLicense,
  extractBearerToken,
};
