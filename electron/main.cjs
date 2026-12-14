const { app, BrowserWindow, screen, ipcMain, dialog, shell } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

function debugLog(msg) {
  try {
    const p = path.join(app.getPath('userData'), 'electron_startup.log');
    fs.appendFileSync(p, `[${new Date().toISOString()}] ${msg}\n`);
  } catch (_) {}
}

debugLog('--- NEW PROCESS START ---');

// Enforce single instance
const hasSingleInstanceLock = app.requestSingleInstanceLock();
debugLog(`hasSingleInstanceLock: ${hasSingleInstanceLock}`);
if (!hasSingleInstanceLock) {
  debugLog('Exiting because single instance lock not acquired');
  app.quit();
}

app.setAppUserModelId('com.vertexia.garagecrm');

let mainWindow = null;
let backendProcess = null;
let frontendServer = null;
const backendPort = 5000;
let frontendPort = 8080;
let detectedLanIp = '127.0.0.1';

const os = require('os');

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

const appRoot = app.isPackaged
  ? path.join(process.resourcesPath, 'app')
  : path.resolve(__dirname, '..');

function startBackend() {
  const serverScript = path.join(appRoot, 'backend', 'server.js');
  if (!fs.existsSync(serverScript)) {
    debugLog(`Backend script missing: ${serverScript}`);
    return;
  }

  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    NODE_ENV: 'production',
    PORT: String(backendPort),
  };

  debugLog(`Starting backend: ${serverScript}`);
  try {
    backendProcess = spawn(process.execPath, [serverScript], {
      cwd: path.join(appRoot, 'backend'),
      env,
      stdio: 'ignore',
      windowsHide: true,
    });
  } catch (e) {
    debugLog(`Failed spawn with execPath: ${e.message}`);
    try {
      backendProcess = spawn('node', [serverScript], {
        cwd: path.join(appRoot, 'backend'),
        env,
        stdio: 'ignore',
        windowsHide: true,
      });
    } catch (e2) {
      debugLog(`Failed spawn with node: ${e2.message}`);
    }
  }

  if (backendProcess) {
    backendProcess.on('error', (err) => {
      debugLog(`Backend process error: ${err.message}`);
    });
  }
}

function waitForBackend(url, timeoutMs = 12000) {
  const start = Date.now();
  return new Promise((resolve) => {
    const check = () => {
      http.get(url, (res) => {
        if (res.statusCode >= 200 && res.statusCode < 400) {
          resolve(true);
        } else {
          retry();
        }
      }).on('error', retry);
    };

    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        console.warn('Backend wait finished without confirmation, proceeding.');
        resolve(false);
      } else {
        setTimeout(check, 250);
      }
    };

    check();
  });
}

function startFrontend() {
  return new Promise((resolve, reject) => {
    detectedLanIp = getActiveLanIpv4();
    debugLog(`[LAN DETECT] Detected active LAN IPv4: ${detectedLanIp}`);

    const staticRoot = path.join(appRoot, 'dist');
    const configPath = path.join(appRoot, 'app-config.json');
    let appConfig = { apiUrl: '/api' };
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

    frontendServer = http.createServer((req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);

      // 1. Launcher Info endpoint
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

      // 2. Runtime Config endpoint
      if (parsedUrl.pathname === '/config.js') {
        const configScript = `// Auto-generated Garage CRM Suite Runtime Config
window.__GARAGE_CONFIG__ = {
  apiUrl: ${JSON.stringify(appConfig.apiUrl || '/api')},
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

      // 3. Fallback proxy to local backend if still running locally
      if (parsedUrl.pathname.startsWith('/api/')) {
        const targetUrl = `http://127.0.0.1:${backendPort}${parsedUrl.pathname}${parsedUrl.search}`;
        const proxyReq = http.request(targetUrl, {
          method: req.method,
          headers: req.headers,
        }, (backendRes) => {
          res.writeHead(backendRes.statusCode, backendRes.headers);
          backendRes.pipe(res);
        });

        proxyReq.on('error', (err) => {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, message: 'Backend unreachable', error: err.message }));
        });

        req.pipe(proxyReq);
        return;
      }

      // 4. Serve static frontend assets from dist/
      const cleanPath = parsedUrl.pathname === '/' ? 'index.html' : parsedUrl.pathname.replace(/^\/+/, '');
      const filePath = path.join(staticRoot, cleanPath);

      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': mimeTypes[ext] || 'application/octet-stream',
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400',
        });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      // 5. Fallback to index.html for client-side React routes
      const indexHtml = path.join(staticRoot, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
        fs.createReadStream(indexHtml).pipe(res);
        return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    });

    const tryPort = (port) => {
      frontendServer.once('listening', () => {
        frontendPort = frontendServer.address().port;
        debugLog(`[FRONTEND SERVER] Listening on http://0.0.0.0:${frontendPort} (LAN IP: ${detectedLanIp})`);
        resolve();
      });

      frontendServer.once('error', (err) => {
        if (port === 8080 && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
          debugLog(`[FRONTEND SERVER] Port 8080 occupied, falling back to 8081`);
          frontendServer.removeAllListeners('listening');
          frontendServer.removeAllListeners('error');
          tryPort(8081);
        } else if (port !== 0 && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
          debugLog(`[FRONTEND SERVER] Port ${port} occupied, falling back to dynamic port`);
          frontendServer.removeAllListeners('listening');
          frontendServer.removeAllListeners('error');
          tryPort(0);
        } else {
          debugLog(`[FRONTEND SERVER] Error: ${err.message}`);
          reject(err);
        }
      });

      frontendServer.listen(port, '0.0.0.0');
    };

    tryPort(8080);
  });
}

const getDesktopWindowState = () => !mainWindow || mainWindow.isDestroyed() ? null : ({
  maximized: mainWindow.isMaximized(),
  fullscreen: mainWindow.isFullScreen(),
  minimized: mainWindow.isMinimized(),
});

const controlDesktopWindow = async (action) => {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  if (action === 'minimize') {
    mainWindow.minimize();
  } else if (action === 'toggle-fullscreen') {
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
  } else if (action === 'toggle-maximize') {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  } else if (action === 'close') {
    mainWindow.close();
  }
  return getDesktopWindowState();
};

ipcMain.handle('desktop-window-control', (_event, action) => {
  return controlDesktopWindow(action);
});

ipcMain.handle('desktop-window-state', () => {
  return getDesktopWindowState();
});

let savedDesktopZoom = 1.0;
const getZoomConfigPath = () => path.join(app.getPath('userData'), 'desktop_zoom.json');

function loadSavedZoom() {
  try {
    const p = getZoomConfigPath();
    if (fs.existsSync(p)) {
      const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (typeof raw.zoom === 'number' && raw.zoom >= 0.5 && raw.zoom <= 2.5) {
        savedDesktopZoom = raw.zoom;
        debugLog(`[ZOOM] Loaded saved zoom from disk: ${savedDesktopZoom}`);
        return savedDesktopZoom;
      }
    }
  } catch (err) {
    debugLog(`[ZOOM] Failed to read desktop_zoom.json: ${err.message}`);
  }
  return savedDesktopZoom;
}

try {
  loadSavedZoom();
} catch (_) {}

ipcMain.handle('set-desktop-zoom', (_event, factor) => {
  if (typeof factor === 'number' && factor >= 0.5 && factor <= 2.5) {
    savedDesktopZoom = factor;
    try {
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
        mainWindow.webContents.setZoomFactor(factor);
      }
      fs.writeFileSync(getZoomConfigPath(), JSON.stringify({ zoom: factor }), 'utf8');
      debugLog(`[ZOOM] Successfully persisted zoom ${factor} to ${getZoomConfigPath()}`);
    } catch (err) {
      debugLog(`[ZOOM] Failed to persist zoom: ${err.message}`);
    }
  }
  return savedDesktopZoom;
});

ipcMain.handle('get-desktop-zoom', () => {
  return loadSavedZoom();
});

ipcMain.handle('get-printer-list', async () => {
  if (!mainWindow || !mainWindow.webContents) {
    return [];
  }
  try {
    if (typeof mainWindow.webContents.getPrintersAsync === 'function') {
      const printers = await mainWindow.webContents.getPrintersAsync();
      return Array.isArray(printers) ? printers : [];
    }
    return [];
  } catch (error) {
    console.error('[PRINTER] Enumeration error:', error);
    return [];
  }
});

ipcMain.handle('print-receipt', async (_event, payload = {}) => {
  const {
    content = '',
    htmlContent = '',
    printerName = '',
    paperSize = 'A4',
    autoPrint = true,
  } = payload;

  if ((!content && !htmlContent) || !autoPrint) {
    return { success: false, reason: 'Content unavailable or auto print disabled' };
  }

  const isA4 = paperSize === 'A4';
  const printWindow = new BrowserWindow({
    show: false,
    width: isA4 ? 794 : 450,
    height: isA4 ? 1123 : 800,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const pageWidth = isA4 ? '100%' : paperSize === '58mm' ? '58mm' : '80mm';
  const pageSize = isA4 ? 'A4 portrait' : paperSize === '58mm' ? '58mm' : 'auto';
  const pageMargin = isA4 ? '10mm' : '0';

  let fullHtml = '';
  if (htmlContent) {
    const trimmed = String(htmlContent).trim().toLowerCase();
    if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) {
      fullHtml = htmlContent;
    } else {
      fullHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body { margin: 0; padding: ${isA4 ? '0' : '6px'}; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: ${isA4 ? '12px' : '11px'}; width: ${pageWidth}; background: #ffffff; color: #0f172a; }
        @page { size: ${pageSize}; margin: ${pageMargin}; }
      </style></head><body>${htmlContent}</body></html>`;
    }
  } else {
    fullHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
      * { box-sizing: border-box; }
      body { margin: 0; padding: ${isA4 ? '14px' : '10px'}; font-family: monospace; font-size: 12px; line-height: 1.45; width: ${pageWidth}; }
      pre { white-space: pre-wrap; word-break: break-word; margin: 0; font-family: inherit; }
      @page { size: ${pageSize}; margin: ${pageMargin}; }
    </style></head><body><pre>${String(content).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre></body></html>`;
  }

  try {
    const tempPrintFile = path.join(app.getPath('temp'), `print_doc_${Date.now()}.html`);
    fs.writeFileSync(tempPrintFile, fullHtml, 'utf8');
    await printWindow.loadFile(tempPrintFile);
    await printWindow.webContents.executeJavaScript(
      'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))'
    );

    const options = {
      silent: true,
      printBackground: true,
      deviceName: printerName || undefined,
      margins: { marginType: isA4 ? 'default' : 'none' },
    };

    const result = await new Promise((resolve, reject) => {
      printWindow.webContents.print(options, (success, failureReason) => {
        if (success) resolve(true);
        else reject(new Error(failureReason || 'Printer did not accept the document'));
      });
    });

    try { printWindow.close(); } catch (_) {}
    try { fs.unlinkSync(tempPrintFile); } catch (_) {}
    return { success: result, printerName: printerName || 'default', paperSize };
  } catch (error) {
    try { printWindow.close(); } catch (_) {}
    return { success: false, printerName, paperSize, reason: error.message };
  }
});


ipcMain.handle('export-pdf', async (_event, payload = {}) => {
  if (!mainWindow || !mainWindow.webContents) {
    return { success: false, reason: 'Main application window is not available' };
  }

  try {
    const {
      defaultFileName = 'Garage_Business_Performance_Report.pdf',
      htmlContent = '',
      documentTitle = 'Document',
      directDownload = false,
    } = payload;

    let fullHtml = '';

    if (htmlContent) {
      fullHtml = htmlContent;
    } else {
      // Grab the clean HTML of the Business Performance Report component from the React app DOM
      const reportHtml = await mainWindow.webContents.executeJavaScript(`
        (() => {
          const el = document.getElementById('printable-business-report');
          return el ? el.outerHTML : '';
        })()
      `);

      if (!reportHtml) {
        return { success: false, reason: 'Report element not found in DOM' };
      }

      fullHtml = `<!doctype html>
<html style="background:#ffffff !important; margin:0; padding:0;">
<head>
  <meta charset="utf-8">
  <title>Business Performance Report</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    * {
      box-sizing: border-box !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      background-color: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
      width: 100% !important;
      max-width: 100% !important;
    }
    .printable-business-report-wrapper {
      display: block !important;
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
    }
    .pdf-report-page {
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      width: 100% !important;
      max-width: 100% !important;
      box-sizing: border-box !important;
      padding: 0 !important;
      margin: 0 !important;
      page-break-after: always !important;
      break-after: page !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
      overflow: hidden !important;
      background: #ffffff !important;
      min-height: 270mm !important;
      max-height: 280mm !important;
    }
    .pdf-report-page:last-child {
      page-break-after: avoid !important;
      break-after: avoid !important;
    }
    .pdf-running-header {
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      border-bottom: 1.5px solid #0f2942 !important;
      padding-bottom: 3px !important;
      margin-bottom: 8px !important;
      font-size: 7.2pt !important;
      color: #475569 !important;
      font-weight: 700 !important;
      text-transform: uppercase !important;
      width: 100% !important;
    }
    .pdf-running-footer {
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      border-top: 1px solid #cbd5e1 !important;
      padding-top: 4px !important;
      margin-top: auto !important;
      font-size: 7.2pt !important;
      color: #64748b !important;
      width: 100% !important;
    }
    .pdf-table {
      width: 100% !important;
      max-width: 100% !important;
      table-layout: fixed !important;
      border-collapse: collapse !important;
      box-sizing: border-box !important;
      margin: 4px 0 8px !important;
      font-size: 7.5pt !important;
      background: #ffffff !important;
    }
    .pdf-table th {
      background: #f8f9fa !important;
      color: #0f2942 !important;
      padding: 4px 6px !important;
      font-size: 7pt !important;
      font-weight: 800 !important;
      border: 1px solid #cbd5e1 !important;
      text-align: left !important;
      box-sizing: border-box !important;
      word-break: break-word !important;
    }
    .pdf-table td {
      padding: 4px 6px !important;
      font-size: 7.2pt !important;
      border: 1px solid #e2e8f0 !important;
      color: #1e293b !important;
      box-sizing: border-box !important;
      word-break: break-word !important;
      background: #ffffff !important;
    }
    .pdf-table tr:nth-child(even) td {
      background: #fafafa !important;
    }
  </style>
</head>
<body>${reportHtml}</body>
</html>`;
    }

    // Spawn an isolated, hidden window with PURE WHITE background
    const pdfWindow = new BrowserWindow({
      show: false,
      width: htmlContent ? 794 : 1240,
      height: htmlContent ? 1123 : 1754,
      backgroundColor: '#ffffff',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    // Save full HTML to temporary file to bypass data URL size limits
    const tempHtmlFile = path.join(app.getPath('temp'), `crm_pdf_${Date.now()}.html`);
    fs.writeFileSync(tempHtmlFile, fullHtml, 'utf8');

    await pdfWindow.loadFile(tempHtmlFile);
    await pdfWindow.webContents.executeJavaScript(
      `new Promise(resolve => {
        const imgs = Array.from(document.images || []);
        Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })))
          .then(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      })`
    );

    const pdfBuffer = await pdfWindow.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      pageSize: 'A4',
      landscape: false,
      margins: { marginType: 'none' },
    });

    try { pdfWindow.close(); } catch (_) {}
    try { fs.unlinkSync(tempHtmlFile); } catch (_) {}

    if (!pdfBuffer || pdfBuffer.length === 0) {
      return { success: false, reason: 'Generated PDF buffer is empty' };
    }

    let targetFilePath = '';
    if (directDownload) {
      const downloadsDir = app.getPath('downloads');
      const parsed = path.parse(defaultFileName);
      let candidate = path.join(downloadsDir, `${parsed.name}${parsed.ext || '.pdf'}`);
      let counter = 1;
      while (fs.existsSync(candidate)) {
        candidate = path.join(downloadsDir, `${parsed.name} (${counter})${parsed.ext || '.pdf'}`);
        counter += 1;
      }
      targetFilePath = candidate;
    } else {
      const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
        title: `Save ${documentTitle} (PDF)`,
        defaultPath: path.join(app.getPath('downloads'), defaultFileName),
        filters: [{ name: 'PDF Documents (*.pdf)', extensions: ['pdf'] }],
      });

      if (canceled || !filePath) {
        return { success: false, cancelled: true };
      }
      targetFilePath = filePath;
    }

    fs.writeFileSync(targetFilePath, pdfBuffer);

    try {
      shell.openPath(targetFilePath);
    } catch (_) {}

    return {
      success: true,
      filePath: targetFilePath,
      fileName: path.basename(targetFilePath),
      size: pdfBuffer.length,
    };
  } catch (err) {
    console.error('[PDF EXPORT] Error generating PDF:', err);
    return { success: false, reason: err.message };
  }
});



function createWindow() {
  debugLog('createWindow called');
  try {
    let winWidth = 1440;
    let winHeight = 900;
    try {
      const { workArea } = screen.getPrimaryDisplay();
      if (workArea && workArea.width) {
        winWidth = Math.min(1440, Math.max(1024, workArea.width - 60));
        winHeight = Math.min(920, Math.max(700, workArea.height - 60));
      }
    } catch (e) {
      debugLog(`screen.getPrimaryDisplay failed: ${e.message}`);
    }

    const iconPath = path.join(appRoot, 'app.ico');

    mainWindow = new BrowserWindow({
      title: 'Vertexia Garage CRM',
      frame: true,
      thickFrame: true,
      width: winWidth,
      height: winHeight,
      minWidth: 1024,
      minHeight: 650,
      center: true,
      show: true,
      backgroundColor: '#0f172a',
      icon: fs.existsSync(iconPath) ? iconPath : undefined,
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: false,
      },
    });

    debugLog('BrowserWindow created successfully');
    mainWindow.show();
    mainWindow.focus();

    const publishWindowState = () => {
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
        mainWindow.webContents.send('desktop-window-state-changed', getDesktopWindowState());
      }
    };

    mainWindow.on('maximize', publishWindowState);
    mainWindow.on('unmaximize', publishWindowState);
    mainWindow.on('enter-full-screen', publishWindowState);
    mainWindow.on('leave-full-screen', publishWindowState);
    mainWindow.on('minimize', publishWindowState);
    mainWindow.on('restore', publishWindowState);

    mainWindow.setMenu(null);

    mainWindow.webContents.setVisualZoomLevelLimits(0.5, 3);

    mainWindow.webContents.on('zoom-changed', (_event, direction) => {
      try {
        const factor = mainWindow.webContents.getZoomFactor();
        if (typeof factor === 'number' && factor >= 0.5 && factor <= 2.5) {
          savedDesktopZoom = factor;
          fs.writeFileSync(getZoomConfigPath(), JSON.stringify({ zoom: factor }), 'utf8');
          debugLog(`[ZOOM] Native zoom-changed (${direction}), factor: ${factor}`);
        }
      } catch (err) {
        debugLog(`[ZOOM] zoom-changed error: ${err.message}`);
      }
    });

    mainWindow.webContents.on('did-finish-load', () => {
      try {
        const currentZoom = loadSavedZoom();
        if (currentZoom && currentZoom >= 0.5 && currentZoom <= 2.5) {
          mainWindow.webContents.setZoomFactor(currentZoom);
          debugLog(`[ZOOM] did-finish-load applied saved zoom: ${currentZoom}`);
        }
      } catch (err) {
        debugLog(`[ZOOM] did-finish-load error: ${err.message}`);
      }
    });
    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (input.key === 'F11' && input.type === 'keyDown' && !input.isAutoRepeat) {
        event.preventDefault();
        controlDesktopWindow('toggle-fullscreen');
      }
    });

    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  } catch (err) {
    debugLog(`createWindow FATAL ERROR: ${err.message}`);
  }
}

app.whenReady().then(async () => {
  debugLog('app.whenReady triggered');
  if (!hasSingleInstanceLock) {
    debugLog('No single instance lock, aborting');
    return;
  }

  // 1. Create and show window immediately so user sees the app
  createWindow();

  // 2. Start services
  startBackend();
  try {
    await startFrontend();
    debugLog(`startFrontend ready on port ${frontendPort}`);
    const browserUrl = `http://${detectedLanIp}:${frontendPort}/`;
    // Note: External browser is NOT automatically opened on normal desktop startup.
    // The Electron window displays the app locally, and browserUrl remains accessible on LAN.
    debugLog(`[LAN SERVER] Local LAN endpoint ready at: ${browserUrl}`);
  } catch (err) {
    debugLog(`startFrontend error: ${err.message}`);
  }

  // 3. Load UI
  if (mainWindow && !mainWindow.isDestroyed()) {
    debugLog(`Loading URL: http://127.0.0.1:${frontendPort}`);
    mainWindow.loadURL(`http://127.0.0.1:${frontendPort}`);
  }

  // 4. Wait for backend in background
  try {
    await waitForBackend(`http://127.0.0.1:${backendPort}/api/health`, 8000);
    debugLog('waitForBackend resolved');
  } catch (err) {
    debugLog(`waitForBackend error: ${err.message}`);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.on('before-quit', () => {
  if (frontendServer) {
    try { frontendServer.close(); } catch (_) {}
  }
  if (backendProcess && backendProcess.pid) {
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(backendProcess.pid), '/f', '/t']);
      } else {
        backendProcess.kill('SIGTERM');
      }
    } catch (_) {}
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

