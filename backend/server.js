const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const app = require('./app');
const { connectDB } = require('./config/db');
const { getJwtSecret } = require('./utils/jwt');

// Validate security configuration on startup
try {
  getJwtSecret();
} catch (configErr) {
  console.error('[CONFIG FATAL]:', configErr.message);
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    process.exit(1);
  }
}

// Connect to MongoDB Atlas and sync tenant directory
connectDB().then(() => {
  const centralDirectory = require('./services/centralDirectory');
  centralDirectory.syncAllTenants().catch((err) => {
    console.warn('[SERVER] Initial tenant sync notice:', err.message);
  });
}).catch((err) => {
  console.error('[SERVER] MongoDB initial connect error:', err.message);
});

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Garage CRM Server running on http://localhost:${PORT}`);
  console.log(`📋 API Docs: http://localhost:${PORT}/api/health`);
});

module.exports = app;
