const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const appRoot = path.resolve(__dirname, '..');
const backendPort = 5000;
let frontendPort = 8080;

function getActiveLanIpv4() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [ifName, addrs] of Object.entries(interfaces)) {
    if (!addrs || !Array.isArray(addrs)) continue;
    const lowerName = ifName.toLowerCase();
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
        if (ip.startsWith('169.254.') || ip.startsWith('127.')) continue;

        let priority = 1;
        if (ip.startsWith('192.168.')) priority = 10;
        else if (ip.startsWith('10.')) priority = 8;
        else if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(ip)) priority = 7;

        if (isVirtual) priority -= 6;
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
  return candidates.length > 0 ? candidates[0].ip : '127.0.0.1';
}

const detectedLanIp = getActiveLanIpv4();

// 1. Start Backend
const backendScript = path.join(appRoot, 'backend', 'server.js');
const backendProcess = spawn(process.execPath, [backendScript], {
  cwd: path.join(appRoot, 'backend'),
  env: { ...process.env, PORT: String(backendPort) },
  stdio: 'inherit',
});

backendProcess.on('error', (err) => {
  console.error('[BACKEND ERROR]:', err.message);
});

// 2. Start Frontend HTTP Server
const staticRoot = path.join(appRoot, 'dist');
const configPath = path.join(appRoot, 'app-config.json');
let appConfig = { apiUrl: 'https://garage-cajxq4jty-tahaawan222s-projects.vercel.app/api' };
try {
  if (fs.existsSync(configPath)) {
    appConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  }
} catch (_) {}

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
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);

  if (parsedUrl.pathname === '/launcher-info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      app: 'garage-crm',
      status: 'running',
      lanIp: detectedLanIp,
      port: frontendPort,
      pid: process.pid,
      apiUrl: appConfig.apiUrl,
    }));
    return;
  }

  if (parsedUrl.pathname === '/config.js') {
    const configScript = `// Auto-generated Garage CRM Suite Runtime Config
window.__GARAGE_CONFIG__ = {
  apiUrl: "/api",
  lanIp: ${JSON.stringify(detectedLanIp)},
  port: ${frontendPort},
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

  if (parsedUrl.pathname.startsWith('/api/')) {
    const targetUrl = `http://127.0.0.1:${backendPort}${parsedUrl.pathname}${parsedUrl.search}`;
    const proxyReq = http.request(targetUrl, {
      method: req.method,
      headers: req.headers,
    }, (backendRes) => {
      res.writeHead(backendRes.statusCode, backendRes.headers);
      backendRes.pipe(res);
    });
    proxyReq.on('error', () => {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: false,
        message: 'Local backend service is unreachable or still starting on port 5000. Please ensure MongoDB is connected.',
      }));
    });
    req.pipe(proxyReq);
    return;
  }

  let safePath = path.normalize(decodeURIComponent(parsedUrl.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '\\') safePath = '/index.html';
  const filePath = path.join(staticRoot, safePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  const indexHtml = path.join(staticRoot, 'index.html');
  if (fs.existsSync(indexHtml)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    fs.createReadStream(indexHtml).pipe(res);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(frontendPort, '0.0.0.0', () => {
  console.log('\n========================================================');
  console.log('   GARAGE CRM SYSTEM - LAN SERVER RUNNING');
  console.log('========================================================');
  console.log(` > LAN URL:     http://${detectedLanIp}:${frontendPort}/`);
  console.log(` > Localhost:   http://localhost:${frontendPort}/`);
  console.log(` > Backend API: http://127.0.0.1:${backendPort}/api`);
  console.log('========================================================\n');
});

function cleanup() {
  console.log('\nStopping servers...');
  try { backendProcess.kill(); } catch (_) {}
  try { server.close(); } catch (_) {}
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
