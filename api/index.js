const app = require('../backend/app');
const { connectDB } = require('../backend/config/db');
const { getJwtSecret } = require('../backend/utils/jwt');

// Serverless function handler for Vercel
module.exports = async (req, res) => {
  try {
    getJwtSecret();
    await connectDB();
  } catch (err) {
    console.error('[VERCEL] Security or DB initialization error:', err.message);
    if (err.message && err.message.includes('JWT_SECRET')) {
      return res.status(500).json({
        success: false,
        code: 'CONFIG_ERROR',
        message: 'Server configuration error: JWT_SECRET environment variable is required in production.',
      });
    }
  }
  return app(req, res);
};
