const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const releaseDir = path.join(rootDir, 'browser-release');
const issPath = path.join(rootDir, 'GarageCRM_Browser_Setup.iss');
const pkg = require(path.join(rootDir, 'package.json'));
const outInstaller = path.join(rootDir, 'dist-installer', `Vertexia-Garage-CRM-Browser-${pkg.version}-Setup.exe`);

function runChecked(cmd, args, label) {
  console.log(`\n[BROWSER PACKAGE] ${label}...`);
  const result = spawnSync(cmd, args, {
    cwd: rootDir,
    stdio: 'inherit',
  });
  if (result.error) {
    throw new Error(`${label} failed: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${label} exited with code ${result.status}`);
  }
}

function findNodeExecutable() {
  const candidates = [
    process.execPath,
    'C:\\Program Files\\nodejs\\node.exe',
    'C:\\Program Files (x86)\\nodejs\\node.exe',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && path.basename(candidate).toLowerCase() === 'node.exe') {
      return candidate;
    }
  }

  try {
    const out = execFileSync('where.exe', ['node'], { encoding: 'utf8' }).trim().split(/\r?\n/)[0];
    if (out && fs.existsSync(out)) return out;
  } catch (_) {}

  throw new Error('Could not locate node.exe on this machine to bundle with Browser Edition.');
}

function findCscExecutable() {
  const winDir = process.env.WINDIR || 'C:\\Windows';
  const candidates = [
    path.join(winDir, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
    path.join(winDir, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Could not locate .NET Framework csc.exe to compile scripts/BrowserLauncher.cs.');
}

function findIsccExecutable() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    path.join(localAppData, 'Programs', 'Inno Setup 7', 'ISCC.exe'),
    'C:\\Program Files (x86)\\Inno Setup 7\\ISCC.exe',
    'C:\\Program Files\\Inno Setup 7\\ISCC.exe',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  try {
    const out = execFileSync('where.exe', ['ISCC.exe'], { encoding: 'utf8' }).trim().split(/\r?\n/)[0];
    if (out && fs.existsSync(out)) return out;
  } catch (_) {}

  throw new Error('Could not locate Inno Setup 7 (ISCC.exe).');
}

function main() {
  // 1. Run the production frontend build
  if (process.platform === 'win32') {
    runChecked('cmd.exe', ['/c', 'npm', 'run', 'build'], 'Step 1/8: Building React + Vite frontend (npm run build)');
  } else {
    runChecked('npm', ['run', 'build'], 'Step 1/8: Building React + Vite frontend (npm run build)');
  }

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error(`Expected frontend build at ${distDir}, but dist/index.html was not found.`);
  }

  // 2. Create browser-release/ from scratch
  console.log('\n[BROWSER PACKAGE] Step 2/8: Recreating browser-release/ directory...');
  if (fs.existsSync(releaseDir)) {
    fs.rmSync(releaseDir, { recursive: true, force: true });
  }
  fs.mkdirSync(path.join(releaseDir, 'dist'), { recursive: true });
  fs.mkdirSync(path.join(releaseDir, 'launcher'), { recursive: true });
  fs.mkdirSync(path.join(releaseDir, 'engine'), { recursive: true });

  // 3. Copy generated dist/ files
  console.log('[BROWSER PACKAGE] Step 3/8: Copying dist/ bundle...');
  fs.cpSync(distDir, path.join(releaseDir, 'dist'), { recursive: true });

  // 4. Copy launcher/lanServer.cjs
  console.log('[BROWSER PACKAGE] Step 4/8: Copying launcher/lanServer.cjs...');
  fs.copyFileSync(
    path.join(rootDir, 'launcher', 'lanServer.cjs'),
    path.join(releaseDir, 'launcher', 'lanServer.cjs')
  );

  // 5. Copy app icon and write browser configuration + batch fallback
  console.log('[BROWSER PACKAGE] Step 5/8: Copying app.ico and writing browser configuration...');
  const iconSrc = path.join(rootDir, 'installer', 'app.ico');
  fs.copyFileSync(iconSrc, path.join(releaseDir, 'app.ico'));

  const browserAppConfig = {
    apiUrl: 'https://garage-crm-dqk8.vercel.app/api',
    port: 8080,
    description: 'Vertexia Garage CRM Browser Edition Configuration',
  };
  fs.writeFileSync(
    path.join(releaseDir, 'app-config.json'),
    `${JSON.stringify(browserAppConfig, null, 2)}\n`,
    'utf8'
  );

  const fallbackBat = [
    '@echo off',
    'setlocal',
    'title Vertexia Garage CRM - Browser Server',
    'cd /d "%~dp0"',
    'if exist "engine\\node.exe" (',
    '  "engine\\node.exe" "launcher\\lanServer.cjs"',
    ') else (',
    '  node "launcher\\lanServer.cjs"',
    ')',
    'pause',
    '',
  ].join('\r\n');
  fs.writeFileSync(path.join(releaseDir, 'Garage CRM Browser Launcher.bat'), fallbackBat, 'utf8');

  // 6. Locate installed Node.js runtime and bundle node.exe
  const nodeExe = findNodeExecutable();
  console.log(`[BROWSER PACKAGE] Step 6/8: Bundling Node.js runtime from ${nodeExe}...`);
  fs.copyFileSync(nodeExe, path.join(releaseDir, 'engine', 'node.exe'));

  // 7. Compile scripts/BrowserLauncher.cs into Browser Edition launcher exe
  const cscExe = findCscExecutable();
  const launcherCs = path.join(rootDir, 'scripts', 'BrowserLauncher.cs');
  const launcherExe = path.join(releaseDir, 'Vertexia Garage CRM.exe');
  runChecked(
    cscExe,
    [
      '/nologo',
      '/target:winexe',
      `/win32icon:${iconSrc}`,
      `/out:${launcherExe}`,
      '/r:System.Windows.Forms.dll',
      launcherCs,
    ],
    'Step 7/8: Compiling scripts/BrowserLauncher.cs into Vertexia Garage CRM.exe'
  );

  // 8. Run Inno Setup compiler using GarageCRM_Browser_Setup.iss
  const isccExe = findIsccExecutable();
  runChecked(
    isccExe,
    [issPath],
    'Step 8/8: Building Browser Edition installer with Inno Setup 7'
  );

  if (!fs.existsSync(outInstaller)) {
    throw new Error(`Expected installer at ${outInstaller}, but file was not generated.`);
  }

  const sizeMb = (fs.statSync(outInstaller).size / (1024 * 1024)).toFixed(2);
  console.log(`\n✅ Browser Edition installer generated successfully:`);
  console.log(`   ${outInstaller} (${sizeMb} MB)`);
}

try {
  main();
} catch (err) {
  console.error(`\n❌ [BROWSER PACKAGE ERROR] ${err.message}`);
  process.exit(1);
}
