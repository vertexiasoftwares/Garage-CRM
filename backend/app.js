const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const errorHandler = require('./middleware/errorHandler');
const { requireAuth } = require('./middleware/authMiddleware');
const { corsOptions } = require('./utils/corsConfig');

// Route imports
const customerRoutes = require('./routes/customers');
const vehicleRoutes = require('./routes/vehicles');
const workOrderRoutes = require('./routes/workOrders');
const quotationRoutes = require('./routes/quotations');
const invoiceRoutes = require('./routes/invoices');
const partRoutes = require('./routes/parts');
const mechanicRoutes = require('./routes/mechanics');
const transactionRoutes = require('./routes/transactions');
const reportRoutes = require('./routes/reports');
const authRoutes = require('./routes/auth');
const licenseRoutes = require('./routes/license');
const settingsRoutes = require('./routes/settings');
const licenseManager = require('./services/licenseManager');

const app = express();

// ─── Security & Utilities ────────────────────────────────────────────────────
app.use(cors(corsOptions));
app.options('/{*splat}', cors(corsOptions));
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));
app.use(morgan('dev'));

// ─── Health Check ────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Garage CRM Backend is running ✅',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// ─── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/license', licenseRoutes);
app.use('/api/settings', requireAuth, settingsRoutes);

// License validation gate for all workshop operations
app.use('/api', async (req, res, next) => {
  if (req.path.startsWith('/auth') || req.path.startsWith('/license') || req.path === '/health') {
    return next();
  }
  if (req.user && req.user.isRemoteSession) {
    return next();
  }
  try {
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
  } catch (_) {}
  next();
});

app.use('/api/customers', requireAuth, customerRoutes);
app.use('/api/vehicles', requireAuth, vehicleRoutes);
app.use('/api/work-orders', requireAuth, workOrderRoutes);
app.use('/api/quotations', requireAuth, quotationRoutes);
app.use('/api/invoices', requireAuth, invoiceRoutes);
app.use('/api/parts', requireAuth, partRoutes);
app.use('/api/mechanics', requireAuth, mechanicRoutes);
app.use('/api/transactions', requireAuth, transactionRoutes);
app.use('/api/reports', requireAuth, reportRoutes);

// ─── Static Frontend Serving (if dist exists) ────────────────────────────────
let distPath = path.join(__dirname, '..', 'dist');
if (!fs.existsSync(distPath)) {
  distPath = path.join(__dirname, 'dist');
}

if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));

  app.get('/', (req, res) => {
    const indexPath = path.join(distPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    return res.redirect('http://localhost:5173');
  });

  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        return res.sendFile(indexPath);
      }
    }
    next();
  });
}

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

module.exports = app;
