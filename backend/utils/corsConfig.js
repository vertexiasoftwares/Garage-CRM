const ALLOWED_EXACT_ORIGINS = new Set([
  'http://localhost:8080',
  'http://localhost:8081',
  'http://127.0.0.1:8080',
  'http://127.0.0.1:8081',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://garage-crm-dqk8.vercel.app',
]);

// Allow private LAN origins used by LAN Mode (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
const LAN_ORIGIN_REGEX =
  /^https?:\/\/(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?::\d{1,5})?$/;

function getExtraConfiguredOrigins() {
  const raw = [process.env.FRONTEND_URL, process.env.CORS_ORIGINS, process.env.CORS_ORIGIN]
    .filter(Boolean)
    .join(',');
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function isOriginAllowed(origin) {
  if (!origin) return true; // Non-browser / same-origin / curl requests
  const normalized = String(origin).trim().replace(/\/+$/, '');
  if (ALLOWED_EXACT_ORIGINS.has(normalized)) return true;
  if (LAN_ORIGIN_REGEX.test(normalized)) return true;
  if (getExtraConfiguredOrigins().includes(normalized)) return true;
  return false;
}

const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 204,
};

/**
 * Applies CORS headers directly on Node/Express response objects so preflight
 * requests and early error responses (e.g. 500/503 before Express runs) retain headers.
 */
function applyCorsHeaders(req, res) {
  const origin = req && req.headers ? req.headers.origin : null;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Vary', 'Origin');
  }
}

module.exports = {
  isOriginAllowed,
  corsOptions,
  applyCorsHeaders,
};
