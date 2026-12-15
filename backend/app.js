const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const errorHandler = require('./middleware/errorHandler');
const { requireAuth, requireActiveLicense } = require('./middleware/authMiddleware');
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

app.use('/api/customers', requireAuth, requireActiveLicense, customerRoutes);
app.use('/api/vehicles', requireAuth, requireActiveLicense, vehicleRoutes);
app.use('/api/work-orders', requireAuth, requireActiveLicense, workOrderRoutes);
app.use('/api/quotations', requireAuth, requireActiveLicense, quotationRoutes);
app.use('/api/invoices', requireAuth, requireActiveLicense, invoiceRoutes);
app.use('/api/parts', requireAuth, requireActiveLicense, partRoutes);
app.use('/api/mechanics', requireAuth, requireActiveLicense, mechanicRoutes);
app.use('/api/transactions', requireAuth, requireActiveLicense, transactionRoutes);
app.use('/api/reports', requireAuth, requireActiveLicense, reportRoutes);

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
