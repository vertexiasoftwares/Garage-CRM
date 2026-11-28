const crypto = require('crypto');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;

  if (!secret || typeof secret !== 'string' || secret.trim().length === 0) {
    if (isProduction) {
      throw new Error(
        'FATAL SECURITY CONFIGURATION ERROR: JWT_SECRET environment variable is mandatory in production. Application refusing to start.'
      );
    }
    return 'vertexia_garage_crm_jwt_local_development_secret_do_not_use_in_prod_992834710';
  }

  if (isProduction && secret.length < 32) {
    throw new Error(
      'FATAL SECURITY CONFIGURATION ERROR: JWT_SECRET must be at least 32 characters in production.'
    );
  }

  return secret;
}

const DEFAULT_EXPIRY_SECONDS = 7 * 24 * 60 * 60; // 7 days

function base64UrlEncode(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

function signToken(payload, secret = null, expiresInSeconds = DEFAULT_EXPIRY_SECONDS) {
  const resolvedSecret = secret || getJwtSecret();
  const now = Math.floor(Date.now() / 1000);
  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };

  const claims = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(claims));
  const data = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac('sha256', resolvedSecret)
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${data}.${signature}`;
}

function verifyToken(token, secret = null) {
  const resolvedSecret = secret || getJwtSecret();
  if (!token || typeof token !== 'string') {
    throw new Error('Missing or invalid token format.');
  }

  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token structure.');
  }

  const [encodedHeader, encodedPayload, signature] = parts;
  const data = `${encodedHeader}.${encodedPayload}`;

  const expectedSignature = crypto
    .createHmac('sha256', resolvedSecret)
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuffer = Buffer.from(signature);
  const expBuffer = Buffer.from(expectedSignature);

  if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
    throw new Error('Invalid token signature.');
  }

  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlDecode(encodedHeader));
    payload = JSON.parse(base64UrlDecode(encodedPayload));
  } catch (_) {
    throw new Error('Failed parsing token payload.');
  }

  if (header.alg !== 'HS256') {
    throw new Error(`Unsupported token algorithm: ${header.alg}`);
  }

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) {
    throw new Error('Token has expired. Please log in again.');
  }

  return payload;
}

module.exports = {
  signToken,
  verifyToken,
  getJwtSecret,
};
