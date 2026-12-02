const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const os = require('os');
const LOCAL_STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), 'garage-crm-data', 'license-store.json')
  : path.join(__dirname, '..', 'data', 'license-store.json');
const BUNDLED_STORE_PATH = path.join(__dirname, '..', 'data', 'license-store.json');
const DEFAULT_MASTER_DB = 'garage_system_master';

function getTenantDatabaseName(businessName, businessId) {
  const cleanName = String(businessName || 'garage')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 22) || 'workshop';

  const cleanId = String(businessId || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(-8) || 'tenant01';

  return `garage_${cleanName}_${cleanId}`;
}

function getStoredDatabaseName() {
  for (const storePath of [LOCAL_STORE_PATH, BUNDLED_STORE_PATH]) {
    try {
      if (fs.existsSync(storePath)) {
        const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
        if (store.registration?.databaseName) {
          return store.registration.databaseName;
        }
      }
    } catch (_) {}
  }
  return null;
}

let cachedConn = null;

const connectDB = async (overrideDbName) => {
  if (cachedConn && mongoose.connection && mongoose.connection.readyState === 1) {
    if (!overrideDbName || mongoose.connection.name === overrideDbName) {
      return cachedConn;
    }
  }

  const targetDb = overrideDbName || getStoredDatabaseName() || DEFAULT_MASTER_DB;
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is required. Please set the MONGO_URI environment variable.');
  }

  try {
    cachedConn = await mongoose.connect(mongoUri, {
      dbName: targetDb,
    });
    console.log(`✅ MongoDB Connected to database [${cachedConn.connection.name}] at: ${cachedConn.connection.host}`);
    return cachedConn;
  } catch (error) {
    console.error(`❌ MongoDB connection error [db: ${targetDb}]: ${error.message}`);
    // Do not crash the entire process on transient DB connection failure; allow server to stay running
    throw error;
  }
};

const getTenantDb = (tenantDbName) => {
  if (!mongoose.connection || mongoose.connection.readyState !== 1) {
    throw new Error('Database is not connected');
  }
  return mongoose.connection.useDb(tenantDbName, { useCache: true });
};

const switchDatabase = async (targetDbName) => {
  if (!targetDbName) throw new Error('Target database name is required');
  
  if (mongoose.connection && mongoose.connection.readyState === 1 && mongoose.connection.name === targetDbName) {
    return mongoose.connection;
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is required. Please set the MONGO_URI environment variable.');
  }

  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    cachedConn = await mongoose.connect(mongoUri, {
      dbName: targetDbName,
    });
    console.log(`✅ Switched MongoDB to tenant database: [${cachedConn.connection.name}]`);
    return cachedConn;
  } catch (error) {
    console.error(`❌ Failed to switch to database [${targetDbName}]: ${error.message}`);
    throw error;
  }
};

module.exports = {
  connectDB,
  switchDatabase,
  getTenantDb,
  getTenantDatabaseName,
  getStoredDatabaseName,
};
