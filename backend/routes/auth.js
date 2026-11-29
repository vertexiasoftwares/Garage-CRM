const express = require('express');
const router = express.Router();
const User = require('../models/User');
const centralDirectory = require('../services/centralDirectory');
const licenseManager = require('../services/licenseManager');
const { switchDatabase } = require('../config/db');
const mongoose = require('mongoose');
const { signToken } = require('../utils/jwt');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { getTenantModels, runWithTenant } = require('../utils/tenantModels');

const ALL_TABS = [
  'Dashboard',
  'POS Billing',
  'New Intake',
  'Work Orders',
  'Quotations',
  'Invoices',
  'Vehicles',
  'Customers',
  'Parts Inventory',
  'Mechanics',
  'Reports',
  'Settings',
];

// Dedicated Remote Cloud Garage Login (Access another garage from any PC without modifying host data)
router.post('/remote-login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both username and password.' });
    }

    const normalized = username.toLowerCase().trim();
    const centralUser = await centralDirectory.findUser(normalized);
    if (!centralUser || !User.verifyPassword(password, centralUser.salt, centralUser.passwordHash)) {
      return res.status(401).json({ success: false, message: 'Invalid cloud username or password.' });
    }

    if (!centralUser.isActive) {
      return res.status(403).json({ success: false, message: 'This cloud account has been deactivated.' });
    }

    const targetDb = centralUser.databaseName;
    if (!targetDb) {
      return res.status(500).json({ success: false, message: 'User database not assigned.' });
    }

    // Switch this process connection temporarily if running desktop local
    if (!process.env.VERCEL) {
      try {
        await switchDatabase(targetDb);
      } catch (_) {}
    }

    // DO NOT touch host PC's license-store.json! Host registration remains 100% intact!
    const workshop = await centralDirectory.findWorkshop(centralUser.businessId);

    // Run tenant-scoped model queries inside tenant context
    const { settingsDoc, remoteLicense, licenseDoc } = await runWithTenant(targetDb, async () => {
      const SettingModel = require('../models/Setting');
      const LicenseModel = require('../models/License');

      let sDoc = await SettingModel.findOne();
      if (!sDoc) {
        sDoc = {
          garageName: workshop?.businessName || centralUser.fullName || 'Remote Workshop',
          facilitySubtitle: `${workshop?.city ? workshop.city + ' ' : ''}Workshop Facility`,
          ownerName: workshop?.ownerName || centralUser.fullName,
          ownerRole: 'Garage Owner',
          phone: workshop?.phone || '',
          whatsapp: workshop?.phone || '',
          email: workshop?.email || '',
          city: workshop?.city || '',
          currency: 'USD',
          logoUrl: workshop?.logoUrl || '',
        };
      }

      let lDoc = await LicenseModel.findOne().sort({ createdAt: -1 });
      if (!lDoc) {
        const newLicense = {
          businessId: centralUser.businessId,
          businessName: workshop?.businessName || sDoc.garageName || centralUser.fullName,
          businessType: 'Auto Workshop / Garage',
          databaseName: targetDb,
          ownerName: workshop?.ownerName || centralUser.fullName,
          phone: workshop?.phone || sDoc.phone || '',
          city: workshop?.city || sDoc.city || '',
          deviceId: 'cloud_remote_device',
          status: 'ACTIVE',
          licenseType: 'PERMANENT',
          licenseKey: 'MK-PERMANENT-CLOUD-ACTIVATED',
          registeredAt: new Date(),
          activatedAt: new Date(),
        };
        lDoc = await LicenseModel.create(newLicense).catch(() => newLicense);
      }

      const rLicense = {
        status: lDoc.status || 'ACTIVE',
        accessAllowed: lDoc.status === 'ACTIVE',
        license_type: lDoc.licenseType || 'PERMANENT',
        expires_at: lDoc.expiresAt || null,
        key_hint: lDoc.licenseKey ? lDoc.licenseKey.slice(-8) : 'CLOUD-KEY',
        message: 'Cloud workshop authenticated successfully.',
      };

      return { settingsDoc: sDoc, remoteLicense: rLicense, licenseDoc: lDoc };
    });

    const token = signToken({
      sub: String(centralUser._id || centralUser.username_normalized),
      username: centralUser.username,
      fullName: centralUser.fullName,
      role: centralUser.role,
      businessId: centralUser.businessId,
      databaseName: centralUser.databaseName,
      isRemoteSession: true,
    });

    res.json({
      success: true,
      token,
      isRemoteSession: true,
      remoteGarage: {
        businessId: centralUser.businessId,
        garageName: workshop?.businessName || settingsDoc.garageName || 'Cloud Garage',
        databaseName: centralUser.databaseName,
      },
      user: {
        id: String(centralUser._id || centralUser.username_normalized),
        _id: String(centralUser._id || centralUser.username_normalized),
        username: centralUser.username,
        fullName: centralUser.fullName,
        role: centralUser.role,
        allowedTabs: centralUser.role === 'owner' ? ALL_TABS : centralUser.allowedTabs,
        isRemoteSession: true,
      },
      settings: settingsDoc,
      services: settingsDoc.servicesCatalog || [],
      license: remoteLicense,
      registration: {
        businessId: centralUser.businessId,
        businessName: workshop?.businessName || settingsDoc.garageName || centralUser.fullName,
        ownerName: workshop?.ownerName || centralUser.fullName,
        phone: workshop?.phone || settingsDoc.phone || '',
        city: workshop?.city || settingsDoc.city || '',
        databaseName: centralUser.databaseName,
        licenseKey: licenseDoc.licenseKey || null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Restore host PC's connection when remote cloud session logs out
router.post('/remote-logout', async (req, res) => {
  try {
    const { getStoredDatabaseName } = require('../config/db');
    const hostDb = getStoredDatabaseName() || 'garage_system_master';
    await switchDatabase(hostDb);
    console.log(`[AUTH] Remote session ended. Reconnected to host PC database: [${hostDb}]`);
    res.json({ success: true, message: 'Reconnected to host PC database.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Login - Works locally AND across any PC via Atlas Central Directory
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both username and password.' });
    }

    const normalized = username.toLowerCase().trim();

    // Check host machine registration
    const currentStatus = await licenseManager.getStatus();
    const currentReg = currentStatus?.registration;
    const currentBusinessId = currentReg?.businessId;
    const hostDbName = currentReg?.databaseName || (typeof getStoredDatabaseName === 'function' ? getStoredDatabaseName() : null) || 'garage_system_master';

    let user = null;
    let authenticated = false;
    let centralUser = null;

    // 1. Try authenticating against local host database if registered / configured
    if (currentReg?.databaseName || !process.env.VERCEL) {
      try {
        await runWithTenant(hostDbName, async () => {
          const localUser = await User.findOne({ username: normalized });
          if (localUser && localUser.verifyPassword(password)) {
            user = localUser;
            authenticated = true;
          }
        });
      } catch (_) {}
    }

    // 2. If not authenticated locally, check MongoDB Atlas Central User Directory (enables multi-PC login)
    if (!authenticated) {
      centralUser = await centralDirectory.findUser(normalized);
      if (centralUser && User.verifyPassword(password, centralUser.salt, centralUser.passwordHash)) {
        if (!centralUser.isActive) {
          return res.status(403).json({ success: false, message: 'This user account has been disabled. Contact workshop owner.' });
        }

        // STRICT WORKSHOP ISOLATION:
        // If this machine is registered to a local workshop, block any user from a different workshop on Local Workshop mode!
        if (currentBusinessId && centralUser.businessId && String(centralUser.businessId) !== String(currentBusinessId)) {
          console.warn(`[AUTH] Blocked cross-workshop local login attempt for user "${normalized}" (user belongs to ${centralUser.businessId}, this PC is registered to ${currentBusinessId})`);
          return res.status(403).json({
            success: false,
            isCrossWorkshop: true,
            message: `This account belongs to another garage. Please click 'Existing Cloud Garage' above to log in to your cloud workshop without altering this PC.`,
          });
        }

        const targetDb = centralUser.databaseName;
        if (!targetDb) {
          return res.status(500).json({ success: false, message: 'Tenant database not assigned to user.' });
        }

        // Switch this PC's connection directly to that workshop's Atlas database if local desktop
        if (!process.env.VERCEL) {
          try {
            await switchDatabase(targetDb);
          } catch (_) {}
        }

        // Only persist if this is a fresh unconfigured machine or the same business
        const workshop = await centralDirectory.findWorkshop(centralUser.businessId);
        if (workshop && (!currentReg || !currentReg.businessId || currentReg.businessId === workshop.businessId)) {
          licenseManager.persistLocalStore({
            registration: {
              businessId: workshop.businessId,
              businessName: workshop.businessName,
              businessType: workshop.businessType || 'Auto Workshop / Garage',
              databaseName: workshop.databaseName,
              ownerName: workshop.ownerName,
              phone: workshop.phone,
              email: workshop.email,
              city: workshop.city,
              status: workshop.license?.status || 'ACTIVE',
              licenseType: workshop.license?.licenseType || 'PERMANENT',
              expiresAt: workshop.license?.expiresAt,
              licenseKey: workshop.license?.licenseKey,
              companyContact: workshop.companyContact,
            },
          });
        }

        // Find or replicate user inside the target tenant database context
        await runWithTenant(targetDb, async () => {
          let tenantUser = await User.findOne({ username: normalized });
          if (!tenantUser) {
            tenantUser = await User.create({
              username: centralUser.username_normalized,
              fullName: centralUser.fullName,
              passwordHash: centralUser.passwordHash,
              salt: centralUser.salt,
              role: centralUser.role,
              allowedTabs: centralUser.allowedTabs,
              isActive: true,
            });
          }
          user = tenantUser;
        });

        authenticated = true;
      }
    }

    if (!authenticated || !user) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'This user account has been disabled. Contact owner.' });
    }

    // Enforce license activation: Unactivated systems cannot enter the workspace
    const licenseCheck = await licenseManager.getStatus();
    if (licenseCheck.isRegistered && (!licenseCheck.license?.accessAllowed || licenseCheck.license?.status === 'ACTIVATION_REQUIRED')) {
      return res.status(403).json({
        success: false,
        isActivationRequired: true,
        message: 'Software activation required. Please activate your license key before logging in.',
      });
    }

    const { getStoredDatabaseName } = require('../config/db');
    const userDbName = (centralUser && centralUser.databaseName) || (currentReg && currentReg.databaseName) || (typeof getStoredDatabaseName === 'function' ? getStoredDatabaseName() : null) || hostDbName;
    const userBusinessId = (centralUser && centralUser.businessId) || currentBusinessId || (currentReg && currentReg.businessId) || 'local_workshop';

    // Update lastLoginAt and fetch settings inside the user's tenant database context
    const settingsDoc = await runWithTenant(userDbName, async () => {
      user.lastLoginAt = new Date();
      await user.save();

      const Setting = require('../models/Setting');
      let sDoc = await Setting.findOne();
      if (!sDoc) {
        const status = await licenseManager.getStatus();
        const reg = status.registration || {};
        sDoc = {
          garageName: reg.businessName || 'Garage Workshop',
          facilitySubtitle: `${reg.city ? reg.city + ' ' : ''}Workshop Facility`,
          ownerName: reg.ownerName || user.fullName || 'Workshop Owner',
          ownerRole: 'Garage Owner',
          phone: reg.phone || '',
          whatsapp: reg.phone || '',
          email: reg.email || '',
          city: reg.city || '',
          address: reg.city || '',
          currency: reg.currency || 'USD',
          logoUrl: reg.logoUrl || '',
        };
      }
      return sDoc;
    });

    const token = signToken({
      sub: String(user._id || user.id),
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      businessId: userBusinessId,
      databaseName: userDbName,
      isRemoteSession: false,
    });

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        allowedTabs: user.role === 'owner' ? ALL_TABS : user.allowedTabs,
      },
      settings: settingsDoc,
      services: settingsDoc.servicesCatalog || [],
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Verify login password for security-protected operations (Settings save, reset, etc.)
router.post('/verify-password', requireAuth, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password required.' });
    }

    const normalized = username.toLowerCase().trim();
    let user = await User.findOne({ username: normalized });
    let verified = false;

    if (user && user.verifyPassword(password)) {
      verified = true;
    } else {
      const centralUser = await centralDirectory.findUser(normalized);
      if (centralUser && User.verifyPassword(password, centralUser.salt, centralUser.passwordHash)) {
        verified = true;
      }
    }

    if (verified) {
      return res.json({ success: true, verified: true });
    }
    return res.status(401).json({ success: false, verified: false, message: 'Incorrect password.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Get all users (Owner only)
router.get('/users', requireAuth, requireRole(['owner', 'manager']), async (req, res) => {
  try {
    const users = await User.find().select('-passwordHash -salt').sort({ createdAt: -1 });
    const formatted = users.map(u => ({
      id: String(u._id),
      _id: String(u._id),
      username: u.username,
      fullName: u.fullName,
      role: u.role,
      allowedTabs: u.allowedTabs,
      phone: u.phone,
      email: u.email,
      isActive: u.isActive,
      createdAt: u.createdAt,
    }));
    res.json({ success: true, data: formatted });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create new staff user (Owner only)
router.post('/users', requireAuth, requireRole(['owner']), async (req, res) => {
  try {
    const { username, fullName, password, role, allowedTabs, phone, email } = req.body;

    if (!username || !password || !fullName) {
      return res.status(400).json({ success: false, message: 'Username, password, and full name are required.' });
    }

    const normalizedUsername = username.toLowerCase().trim();
    const existing = await User.findOne({ username: normalizedUsername });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A user with this username already exists in this workshop.' });
    }

    const { salt, hash } = User.hashPassword(password);
    const newUser = await User.create({
      username: normalizedUsername,
      fullName: fullName.trim(),
      passwordHash: hash,
      salt,
      role: role || 'staff',
      allowedTabs: Array.isArray(allowedTabs) && allowedTabs.length > 0 ? allowedTabs : ['Dashboard'],
      phone: phone || '',
      email: email || '',
      isActive: true,
    });

    // Sync user into Central Cloud Directory for multi-PC access
    const reg = (await licenseManager.getStatus()).registration;
    await centralDirectory.recordUser({
      username: normalizedUsername,
      fullName: newUser.fullName,
      passwordHash: hash,
      salt,
      role: newUser.role,
      businessId: reg?.businessId || 'default',
      databaseName: reg?.databaseName || mongoose.connection.name,
      allowedTabs: newUser.allowedTabs,
      isActive: true,
    });

    res.status(201).json({
      success: true,
      data: {
        id: newUser._id,
        username: newUser.username,
        fullName: newUser.fullName,
        role: newUser.role,
        allowedTabs: newUser.allowedTabs,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update user (Owner only)
router.put('/users/:id', requireAuth, requireRole(['owner']), async (req, res) => {
  try {
    const { id } = req.params;
    const { fullName, role, allowedTabs, isActive, password, phone, email, username } = req.body;

    let user = null;
    if (id && id !== 'undefined' && mongoose.Types.ObjectId.isValid(id)) {
      user = await User.findById(id);
    }
    if (!user && (username || (id && id !== 'undefined'))) {
      const lookupName = (username || id).toLowerCase().trim();
      user = await User.findOne({ username: lookupName });
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (fullName) user.fullName = fullName.trim();
    if (role) user.role = role;
    if (Array.isArray(allowedTabs)) user.allowedTabs = allowedTabs;
    if (typeof isActive === 'boolean') user.isActive = isActive;
    if (phone !== undefined) user.phone = phone;
    if (email !== undefined) user.email = email;

    if (password && password.trim().length >= 4) {
      const { salt, hash } = User.hashPassword(password);
      user.salt = salt;
      user.passwordHash = hash;
    }

    await user.save();

    // Sync updated user into Central Cloud Directory
    const reg = (await licenseManager.getStatus()).registration;
    await centralDirectory.recordUser({
      username: user.username,
      fullName: user.fullName,
      passwordHash: user.passwordHash,
      salt: user.salt,
      role: user.role,
      businessId: reg?.businessId || 'default',
      databaseName: reg?.databaseName || mongoose.connection.name,
      allowedTabs: user.allowedTabs,
      isActive: user.isActive,
    });

    res.json({
      success: true,
      data: {
        id: String(user._id),
        _id: String(user._id),
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        allowedTabs: user.allowedTabs,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete user (Owner only)
router.delete('/users/:id', requireAuth, requireRole(['owner']), async (req, res) => {
  try {
    const { id } = req.params;
    let user = null;
    if (id && id !== 'undefined' && mongoose.Types.ObjectId.isValid(id)) {
      user = await User.findById(id);
    }
    if (!user && id && id !== 'undefined') {
      user = await User.findOne({ username: id.toLowerCase().trim() });
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (user.role === 'owner') {
      return res.status(403).json({ success: false, message: 'Cannot delete the primary owner account.' });
    }
    await User.findByIdAndDelete(user._id);
    await centralDirectory.removeUser(user.username);
    res.json({ success: true, message: 'User deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
