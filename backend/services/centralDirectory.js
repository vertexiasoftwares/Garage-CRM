const mongoose = require('mongoose');

const CENTRAL_DB_NAME = 'garage_central_directory';

function getCentralDb() {
  if (!mongoose.connection || mongoose.connection.readyState !== 1) {
    return null;
  }
  return mongoose.connection.useDb(CENTRAL_DB_NAME, { useCache: true });
}

const centralDirectory = {
  async ensureIndexes() {
    try {
      const db = getCentralDb();
      if (!db) return;
      await db.collection('workshops').createIndex({ businessId: 1 }, { unique: true });
      await db.collection('user_directory').createIndex({ username_normalized: 1 }, { unique: true });
      await db.collection('user_directory').createIndex({ businessId: 1 });
    } catch (err) {
      console.warn('[CENTRAL_DIR] Index setup notice:', err.message);
    }
  },

  async recordWorkshop(workshop) {
    try {
      const db = getCentralDb();
      if (!db) return;
      await db.collection('workshops').updateOne(
        { businessId: workshop.businessId },
        {
          $set: {
            businessId: workshop.businessId,
            businessName: workshop.businessName,
            databaseName: workshop.databaseName,
            ownerName: workshop.ownerName,
            phone: workshop.phone || '',
            email: workshop.email || '',
            city: workshop.city || '',
            businessType: workshop.businessType || 'Auto Workshop / Garage',
            logoUrl: workshop.logoUrl || '',
            license: workshop.license || { status: 'ACTIVATION_REQUIRED', licenseType: 'PERMANENT' },
            companyContact: workshop.companyContact || null,
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );
      console.log(`[CENTRAL_DIR] Workshop recorded in central cloud directory: ${workshop.businessName} [DB: ${workshop.databaseName}]`);
    } catch (err) {
      console.error('[CENTRAL_DIR] Failed to record workshop in central directory:', err.message);
    }
  },

  async updateWorkshopSettings(businessId, settingsUpdate) {
    try {
      const db = getCentralDb();
      if (!db || !businessId) return;
      await db.collection('workshops').updateOne(
        { businessId },
        {
          $set: {
            ...settingsUpdate,
            updatedAt: new Date(),
          },
        }
      );
    } catch (err) {
      console.warn('[CENTRAL_DIR] Settings update notice:', err.message);
    }
  },

  async updateWorkshopLicense(businessId, licenseUpdate) {
    try {
      const db = getCentralDb();
      if (!db) return;
      await db.collection('workshops').updateOne(
        { businessId },
        {
          $set: {
            license: licenseUpdate,
            updatedAt: new Date(),
          },
        }
      );
    } catch (err) {
      console.warn('[CENTRAL_DIR] License update notice:', err.message);
    }
  },

  async findWorkshop(businessId) {
    try {
      const db = getCentralDb();
      if (!db) return null;
      return await db.collection('workshops').findOne({ businessId });
    } catch (err) {
      console.warn('[CENTRAL_DIR] findWorkshop error:', err.message);
      return null;
    }
  },

  async recordUser(user) {
    try {
      const db = getCentralDb();
      if (!db) return;
      const normalized = user.username.toLowerCase().trim();
      await db.collection('user_directory').updateOne(
        { username_normalized: normalized },
        {
          $set: {
            username_normalized: normalized,
            username: user.username,
            fullName: user.fullName,
            passwordHash: user.passwordHash,
            salt: user.salt,
            role: user.role || 'staff',
            businessId: user.businessId,
            databaseName: user.databaseName,
            allowedTabs: user.allowedTabs || ['Dashboard'],
            isActive: user.isActive !== false,
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );
      console.log(`[CENTRAL_DIR] User recorded in central cloud directory: ${user.username} (Workshop DB: ${user.databaseName})`);
    } catch (err) {
      console.error('[CENTRAL_DIR] Failed to record user in central directory:', err.message);
    }
  },

  async removeUser(username) {
    try {
      const db = getCentralDb();
      if (!db) return;
      const normalized = username.toLowerCase().trim();
      await db.collection('user_directory').deleteOne({ username_normalized: normalized });
    } catch (err) {
      console.warn('[CENTRAL_DIR] removeUser error:', err.message);
    }
  },

  async findUser(username) {
    try {
      if (!username) return null;
      const normalized = username.toLowerCase().trim();
      const db = getCentralDb();
      if (db) {
        const cached = await db.collection('user_directory').findOne({ username_normalized: normalized });
        if (cached && cached.databaseName) {
          return cached;
        }
      }

      // If not in cache, dynamically scan all tenant databases in MongoDB Atlas!
      if (!mongoose.connection || mongoose.connection.readyState !== 1) {
        return null;
      }

      const admin = mongoose.connection.db.admin();
      const dbs = await admin.listDatabases();

      for (const dbInfo of dbs.databases) {
        const dbName = dbInfo.name;
        if (!dbName.startsWith('garage_') || dbName === 'garage_central_directory') continue;

        const tenantDb = mongoose.connection.useDb(dbName);
        const user = await tenantDb.collection('users').findOne({ username: normalized });
        if (user) {
          const license = await tenantDb.collection('licenses').findOne({});
          const setting = await tenantDb.collection('settings').findOne({});

          const businessId = license?.businessId || `biz_${dbName}`;
          const businessName = license?.businessName || setting?.garageName || user.fullName || 'Garage Workshop';

          const centralUser = {
            username_normalized: normalized,
            username: user.username,
            fullName: user.fullName,
            passwordHash: user.passwordHash,
            salt: user.salt,
            role: user.role || 'staff',
            businessId,
            databaseName: dbName,
            allowedTabs: user.allowedTabs || ['Dashboard'],
            isActive: user.isActive !== false,
            updatedAt: new Date(),
          };

          // Cache in central directory for future fast lookup
          if (db) {
            await db.collection('user_directory').updateOne(
              { username_normalized: normalized },
              { $set: centralUser },
              { upsert: true }
            ).catch(() => {});

            await db.collection('workshops').updateOne(
              { businessId },
              {
                $set: {
                  businessId,
                  businessName,
                  databaseName: dbName,
                  ownerName: setting?.ownerName || user.fullName,
                  phone: setting?.phone || user.phone || '',
                  email: setting?.email || user.email || '',
                  city: setting?.city || '',
                  updatedAt: new Date(),
                },
              },
              { upsert: true }
            ).catch(() => {});
          }

          console.log(`[CENTRAL_DIR] Dynamic cluster search discovered user "${normalized}" in [${dbName}]`);
          return centralUser;
        }
      }

      return null;
    } catch (err) {
      console.warn('[CENTRAL_DIR] findUser error:', err.message);
      return null;
    }
  },

  async syncAllTenants() {
    try {
      if (!mongoose.connection || mongoose.connection.readyState !== 1) return;
      const db = getCentralDb();
      if (!db) return;
      await this.ensureIndexes();

      const admin = mongoose.connection.db.admin();
      const dbs = await admin.listDatabases();

      for (const dbInfo of dbs.databases) {
        const dbName = dbInfo.name;
        if (!dbName.startsWith('garage_') || dbName === 'garage_central_directory') continue;

        const tenantDb = mongoose.connection.useDb(dbName);
        const users = await tenantDb.collection('users').find({}).toArray();
        const license = await tenantDb.collection('licenses').findOne({});
        const setting = await tenantDb.collection('settings').findOne({});

        const businessId = license?.businessId || `biz_${dbName}`;
        const businessName = license?.businessName || setting?.garageName || 'Garage Workshop';

        // Auto-provision an active license document if missing in tenant database
        if (!license && setting) {
          await tenantDb.collection('licenses').insertOne({
            businessId,
            businessName,
            businessType: 'Auto Workshop / Garage',
            databaseName: dbName,
            ownerName: setting?.ownerName || 'Owner',
            phone: setting?.phone || '',
            city: setting?.city || '',
            deviceId: 'auto_provisioned_device',
            status: 'ACTIVE',
            licenseType: 'PERMANENT',
            licenseKey: 'MK-PERMANENT-CLOUD-KEY',
            registeredAt: new Date(),
            activatedAt: new Date(),
          }).catch(() => {});
        }

        if (businessId) {
          await db.collection('workshops').updateOne(
            { businessId },
            {
              $set: {
                businessId,
                businessName,
                databaseName: dbName,
                ownerName: setting?.ownerName || '',
                phone: setting?.phone || '',
                email: setting?.email || '',
                city: setting?.city || '',
                updatedAt: new Date(),
              },
            },
            { upsert: true }
          ).catch(() => {});
        }

        for (const u of users) {
          const normalized = u.username.toLowerCase().trim();
          await db.collection('user_directory').updateOne(
            { username_normalized: normalized },
            {
              $set: {
                username_normalized: normalized,
                username: u.username,
                fullName: u.fullName,
                passwordHash: u.passwordHash,
                salt: u.salt,
                role: u.role || 'staff',
                businessId,
                databaseName: dbName,
                allowedTabs: u.allowedTabs || ['Dashboard'],
                isActive: u.isActive !== false,
                updatedAt: new Date(),
              },
            },
            { upsert: true }
          ).catch(() => {});
        }
      }
      console.log('[CENTRAL_DIR] Multi-tenant sync completed successfully.');
    } catch (err) {
      console.warn('[CENTRAL_DIR] syncAllTenants error:', err.message);
    }
  },
};

module.exports = centralDirectory;

