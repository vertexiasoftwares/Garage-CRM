/**
 * Garage CRM Suite - Local LAN Frontend Production Server
 * Automatically detects active LAN IPv4 address, serves the React production
 * build on port 8080 (0.0.0.0), and opens the default browser to http://192.168.x.x:8080/
 */

const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { exec } = require('child_process');

const DEFAULT_PORT = 8080;
const FALLBACK_PORT = 8081;

// ─── 1. DYNAMIC LAN IP DETECTION ──────────────────────────────────────────────
function getActiveLanIpv4() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [ifName, addrs] of Object.entries(interfaces)) {
    if (!addrs || !Array.isArray(addrs)) continue;
    const lowerName = ifName.toLowerCase();

    // Check for virtual/container adapters to deprioritize
    const isVirtual =
      lowerName.includes('virtualbox') ||
      lowerName.includes('vmware') ||
      lowerName.includes('vethernet') ||
      lowerName.includes('wsl') ||
      lowerName.includes('hyper-v') ||
      lowerName.includes('docker') ||
      lowerName.includes('tailscale') ||
      lowerName.includes('zerotier');

    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        const ip = addr.address;

        // Skip link-local APIPA (169.254.x.x) and loopback
        if (ip.startsWith('169.254.') || ip.startsWith('127.')) continue;

        let priority = 1;

        // Prioritize standard RFC 1918 private IPv4 subnets
        if (ip.startsWith('192.168.')) {
          priority = 10;
        } else if (ip.startsWith('10.')) {
          priority = 8;
        } else if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(ip)) {
          priority = 7;
        }

        if (isVirtual) {
          priority -= 6;
        }

        // Boost physical Wi-Fi or Ethernet adapters
        if (lowerName.includes('wi-fi') || lowerName.includes('wifi') || lowerName.includes('wlan')) {
          priority += 4;
        } else if (lowerName.includes('ethernet') || lowerName.includes('eth') || lowerName.includes('local area connection')) {
          priority += 3;
        }

        candidates.push({ ip, ifName, priority });
      }
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);

  if (candidates.length > 0) {
    const selected = candidates[0];
    console.log(`[LAN DETECT] Detected active LAN interface: "${selected.ifName}" -> ${selected.ip}`);
    return selected.ip;
  }

  console.warn('[LAN DETECT] ⚠️ No active LAN IPv4 adapter found. Using localhost (127.0.0.1) as fallback.');
  return '127.0.0.1';
}

// ─── 2. RUNTIME CONFIGURATION ─────────────────────────────────────────────────
function loadAppConfig() {
  const productionApiUrl = process.env.VITE_API_URL || 'https://garage-crm-dqk8.vercel.app/api';
  const searchPaths = [
    path.join(__dirname, '..', 'app-config.json'),
    path.join(process.cwd(), 'app-config.json'),
    path.join(__dirname, 'app-config.json'),
  ];

  for (const p of searchPaths) {
    try {
      if (fs.existsSync(p)) {
        const data = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (data && typeof data === 'object') {
          // Electron uses relative "/api" with its built-in local proxy, whereas standalone
          // browser launcher serves static dist directly and must use the production API URL.
          if (!data.apiUrl || data.apiUrl.startsWith('/')) {
            return { ...data, apiUrl: productionApiUrl };
          }
          return data;
        }
      }
    } catch (_) {}
  }

  return {
    apiUrl: productionApiUrl,
  };
}

// ─── 3. RESOLVE DIST DIRECTORY ────────────────────────────────────────────────
function resolveDistPath() {
  const possiblePaths = [
    path.join(__dirname, '..', 'dist'),
    path.join(process.cwd(), 'dist'),
    path.join(__dirname, 'dist'),
    path.join(process.resourcesPath || '', 'app', 'dist'),
  ];

  for (const p of possiblePaths) {
    if (fs.existsSync(p) && fs.existsSync(path.join(p, 'index.html'))) {
      return p;
    }
  }

  return path.join(__dirname, '..', 'dist');
}

// ─── 4. PROBE RUNNING INSTANCE ────────────────────────────────────────────────
function checkExistingServer(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/launcher-info`, { timeout: 1200 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed && parsed.app === 'garage-crm') {
            resolve({
              isRunning: true,
              isGarage: true,
              hasUi: parsed.hasUi === true,
              data: parsed,
            });
            return;
          }
        } catch (_) {}
        resolve({ isRunning: true, isGarage: false, hasUi: false });
      });
    });

    req.on('error', () => resolve({ isRunning: false }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ isRunning: false });
    });
  });
}

// ─── 5. OPEN BROWSER UTILITY ──────────────────────────────────────────────────
function openDefaultBrowser(targetUrl) {
  if (process.argv.includes('--no-open') || process.env.GARAGE_NO_AUTO_OPEN === '1') {
    return;
  }
  console.log(`[LAUNCHER] Opening default browser to: ${targetUrl}`);
  if (process.platform === 'win32') {
    exec(`start "" "${targetUrl}"`, (err) => {
      if (err) console.error('[LAUNCHER] Error opening browser:', err.message);
    });
  } else if (process.platform === 'darwin') {
    exec(`open "${targetUrl}"`);
  } else {
    exec(`xdg-open "${targetUrl}"`);
  }
}

// ─── 6. CREATE HTTP SERVER ────────────────────────────────────────────────────
function createLanServer(options = {}) {
  const distRoot = options.distPath || resolveDistPath();
  const lanIp = options.lanIp || getActiveLanIpv4();
  const config = options.config || loadAppConfig();
  const port = options.port || DEFAULT_PORT;

  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
  };

  const server = http.createServer((req, res) => {
    // Enable CORS for LAN access
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);

    // Endpoint: /launcher-info (Health & duplicate detection)
    if (parsedUrl.pathname === '/launcher-info') {
      const hasUi = fs.existsSync(path.join(distRoot, 'index.html'));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        app: 'garage-crm',
        name: 'Garage CRM Suite',
        status: 'running',
        hasUi,
        lanIp,
        port,
        pid: process.pid,
        apiUrl: config.apiUrl,
        timestamp: new Date().toISOString(),
      }));
      return;
    }

    // Endpoint: /config.js (Runtime frontend configuration injection)
    if (parsedUrl.pathname === '/config.js') {
      const configScript = `// Auto-generated Garage CRM Suite Runtime Config
window.__GARAGE_CONFIG__ = {
  apiUrl: ${JSON.stringify(config.apiUrl || 'https://garage-crm-dqk8.vercel.app/api')},
  lanIp: ${JSON.stringify(lanIp)},
  port: ${port},
  loadedAt: ${JSON.stringify(new Date().toISOString())}
};
console.log("[GARAGE CONFIG] Runtime config active:", window.__GARAGE_CONFIG__);
`;
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
      res.end(configScript);
      return;
    }

    // Serve static files from distRoot
    const cleanPath = parsedUrl.pathname === '/' ? 'index.html' : parsedUrl.pathname.replace(/^\/+/, '');
    const filePath = path.join(distRoot, cleanPath);

    // Security: Prevent directory traversal outside distRoot
    const normalizedDist = path.resolve(distRoot);
    const normalizedFilePath = path.resolve(filePath);
    if (!normalizedFilePath.startsWith(normalizedDist)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }

    // Security: Block dotfiles, environment variables, source code, and backup files
    const basename = path.basename(normalizedFilePath).toLowerCase();
    if (
      basename.startsWith('.') ||
      basename.endsWith('.env') ||
      basename.endsWith('.bak') ||
      basename.endsWith('.key') ||
      basename.endsWith('.cert') ||
      basename.endsWith('.ts') ||
      basename.endsWith('.tsx') ||
      basename.endsWith('.cjs') ||
      basename.endsWith('.jsonl') ||
      basename.endsWith('.log')
    ) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Access denied');
      return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': mimeTypes[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400',
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // Single-Page Application (SPA) Fallback -> index.html
    const indexHtml = path.join(distRoot, 'index.html');
    if (fs.existsSync(indexHtml)) {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(indexHtml).pipe(res);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Garage CRM UI not built. Please run npm run build first.');
  });

  return { server, lanIp, port, distRoot };
}

// ─── 7. MAIN LAUNCH RUNNER ───────────────────────────────────────────────────
async function startLauncher(options = {}) {
  const lanIp = getActiveLanIpv4();
  const requestedPort = options.port || DEFAULT_PORT;

  // 1. Check if server is already running with valid UI
  const probe = await checkExistingServer(requestedPort);
  if (probe.isRunning && probe.isGarage && probe.hasUi) {
    const activeUrl = `http://${lanIp}:${requestedPort}/`;
    console.log(`[LAUNCHER] Garage CRM is already running on port ${requestedPort}.`);
    console.log(`[LAUNCHER] Redirecting to active instance at: ${activeUrl}`);
    openDefaultBrowser(activeUrl);
    return { alreadyRunning: true, url: activeUrl };
  }

  // 2. Select port (handle conflict if external or stale process holds 8080)
  let targetPort = requestedPort;
  if (probe.isRunning) {
    console.warn(`[LAUNCHER] ⚠️ Port ${requestedPort} is occupied by another or stale process. Falling back to port ${FALLBACK_PORT}.`);
    targetPort = FALLBACK_PORT;
  }

  // 3. Start server binding to 0.0.0.0
  const { server, distRoot } = createLanServer({ port: targetPort, lanIp });

  return new Promise((resolve, reject) => {
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[LAUNCHER] Port ${targetPort} is in use.`);
        if (targetPort !== FALLBACK_PORT) {
          console.log(`[LAUNCHER] Retrying on fallback port ${FALLBACK_PORT}...`);
          const fallback = createLanServer({ port: FALLBACK_PORT, lanIp });
          fallback.server.listen(FALLBACK_PORT, '0.0.0.0', () => {
            const browserUrl = `http://${lanIp}:${FALLBACK_PORT}/`;
            console.log(`\n======================================================`);
            console.log(`🚗 Garage CRM Suite - Production LAN Server Active!`);
            console.log(`🌐 Local & LAN Browser URL: ${browserUrl}`);
            console.log(`📁 Static UI Directory: ${distRoot}`);
            console.log(`📡 Network Interface Binding: 0.0.0.0:${FALLBACK_PORT}`);
            console.log(`======================================================\n`);
            openDefaultBrowser(browserUrl);
            resolve({ server: fallback.server, lanIp, port: FALLBACK_PORT, browserUrl });
          });
          return;
        }
      }
      reject(err);
    });

    server.listen(targetPort, '0.0.0.0', () => {
      const browserUrl = `http://${lanIp}:${targetPort}/`;
      console.log(`\n======================================================`);
      console.log(`🚗 Garage CRM Suite - Production LAN Server Active!`);
      console.log(`🌐 Local & LAN Browser URL: ${browserUrl}`);
      console.log(`📁 Static UI Directory: ${distRoot}`);
      console.log(`📡 Network Interface Binding: 0.0.0.0:${targetPort}`);
      console.log(`======================================================\n`);

      openDefaultBrowser(browserUrl);
      resolve({ server, lanIp, port: targetPort, browserUrl });
    });
  });
}

// If executed directly from command line / batch file
if (require.main === module) {
  startLauncher().catch((err) => {
    console.error('[LAUNCHER FATAL]', err.message);
    process.exit(1);
  });
}

module.exports = {
  getActiveLanIpv4,
  createLanServer,
  startLauncher,
  checkExistingServer,
  loadAppConfig,
};
