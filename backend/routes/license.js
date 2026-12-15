const express = require('express');
const router = express.Router();
const licenseManager = require('../services/licenseManager');
const centralDirectory = require('../services/centralDirectory');
const User = require('../models/User');
const Setting = require('../models/Setting');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { runWithTenant } = require('../utils/tenantModels');
const { switchDatabase } = require('../config/db');

async function ensureTenantContextIfMissing(businessId) {
  const current = await licenseManager.getStatus();
  if (current.isRegistered || !businessId) return current;
  try {
    const workshop = await centralDirectory.findWorkshop(String(businessId).trim());
    if (workshop && workshop.databaseName) {
      await switchDatabase(workshop.databaseName);
      return await licenseManager.getStatus();
    }
  } catch (err) {
    console.warn('[LICENSE] Could not restore workshop DB context:', err.message);
  }
  return current;
}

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

// Get status (with automatic cloud synchronization)
router.get('/status', async (req, res) => {
  try {
    const current = await ensureTenantContextIfMissing(req.query.businessId);
    const lastVerifiedMs = current.license?.last_verified_at
      ? new Date(current.license.last_verified_at).getTime()
      : 0;
    const verifiedRecently = lastVerifiedMs > 0 && (Date.now() - lastVerifiedMs) < 60000;

    if (
      current.isRegistered &&
      current.registration?.businessId &&
      current.license?.status !== 'ACTIVATION_REQUIRED' &&
      current.license?.status !== 'UNREGISTERED' &&
      current.license?.key_hint &&
      !verifiedRecently
    ) {
      try {
        const refreshPromise = licenseManager.refresh();
        const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(null), 3000));
        await Promise.race([refreshPromise, timeoutPromise]);
      } catch (_) {}
    }
    const status = await licenseManager.getStatus();
    res.json({ success: true, ...status });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Register garage & create owner account
router.post('/register', async (req, res) => {
  try {
    const { businessName, ownerName, username, password, phone, email, city } = req.body;

    if (!businessName || !ownerName || !username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Business name, owner name, username and password are required.',
      });
    }

    // 1. Provision new isolated tenant database & register with cloud
    const registration = await licenseManager.register({
      businessName,
      ownerName,
      phone,
      email,
      city,
    });

    // 2. Create owner user account & seed initial settings inside this new tenant database
    const normalizedUsername = username.toLowerCase().trim();
    const { salt, hash } = User.hashPassword(password);

    await runWithTenant(registration.databaseName, async () => {
      await User.deleteMany({ role: 'owner' });
      await User.create({
        username: normalizedUsername,
        fullName: ownerName.trim(),
        passwordHash: hash,
        salt,
        role: 'owner',
        phone: phone || '',
        email: email || '',
        allowedTabs: ALL_TABS,
        isActive: true,
      });

      // 2.1. Seed initial workshop settings into tenant database
      await Setting.findOneAndUpdate(
        {},
        {
          $set: {
            garageName: businessName.trim(),
            facilitySubtitle: `${city ? city.trim() + ' ' : ''}Workshop Facility`,
            ownerName: ownerName.trim(),
            ownerRole: 'Garage Owner',
            phone: phone ? phone.trim() : '',
            whatsapp: phone ? phone.trim() : '',
            email: email ? email.trim() : '',
            city: city ? city.trim() : '',
            address: city ? city.trim() : '',
            currency: 'USD',
            operatingHours: 'Sat – Thu: 8:00 AM – 8:00 PM (Friday Closed)',
            logoUrl: '',
            taxRate: 0,
            invoicePrefix: 'INV-',
            workOrderPrefix: 'WO-',
            quotationPrefix: 'QT-',
            quotationValidityDays: 7,
            paymentTerms: 'Due Upon Receipt',
            showLogoOnPrint: true,
            showSignatureLine: true,
            showTaxBreakdown: false,
            autoInvoiceOnApproval: true,
            invoiceFooterNotes: `Thank you for choosing ${businessName.trim()}. All repairs carry workshop warranty.`,
            gatePassDisclaimer: 'The vehicle has passed safety verification inspection and is authorized for release from workshop bays.',
            printerMode: 'windows',
            paperSize: '80mm',
            autoPrint: true,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    });

    // 3. Sync workshop profile & owner credentials into MongoDB Atlas Central Directory
    // This allows the owner & staff to log in from ANY other computer installing this app!
    await centralDirectory.recordWorkshop({
      businessId: registration.businessId,
      businessName: registration.businessName,
      databaseName: registration.databaseName,
      ownerName: registration.ownerName,
      phone: registration.phone,
      email: registration.email,
      city: registration.city,
      businessType: registration.businessType,
      license: {
        status: 'ACTIVATION_REQUIRED',
        licenseType: 'PERMANENT',
      },
      companyContact: registration.companyContact,
    });

    await centralDirectory.recordUser({
      username: normalizedUsername,
      fullName: ownerName.trim(),
      passwordHash: hash,
      salt,
      role: 'owner',
      businessId: registration.businessId,
      databaseName: registration.databaseName,
      allowedTabs: ALL_TABS,
      isActive: true,
    });

    const status = await licenseManager.getStatus();
    res.status(201).json({
      success: true,
      message: 'Garage successfully registered. Please activate your license.',
      registration,
      license: status.license,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Activate license with key
router.post('/activate', async (req, res) => {
  try {
    const { key, businessId } = req.body;
    if (!key || typeof key !== 'string') {
      return res.status(400).json({ success: false, message: 'Please provide a valid license key.' });
    }

    await ensureTenantContextIfMissing(businessId);
    const result = await licenseManager.activate(key);

    // Sync license activation into Central Directory
    const status = await licenseManager.getStatus();
    if (status.registration?.businessId) {
      await centralDirectory.updateWorkshopLicense(status.registration.businessId, {
        status: status.license.status,
        licenseType: status.license.license_type,
        expiresAt: status.license.expires_at,
        licenseKey: key.trim().toUpperCase(),
      });
    }

    res.json({
      success: true,
      message: 'License successfully activated!',
      ...result,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Refresh / Verify license
router.post('/refresh', async (req, res) => {
  try {
    await ensureTenantContextIfMissing(req.body?.businessId || req.query?.businessId);
    const result = await licenseManager.refresh();
    if (result.registration?.businessId && result.license) {
      await centralDirectory.updateWorkshopLicense(result.registration.businessId, {
        status: result.license.status,
        licenseType: result.license.license_type,
        expiresAt: result.license.expires_at,
        licenseKey: result.registration.licenseKey || undefined,
      }).catch(() => {});
    }
    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Full System Registration & License Reset (Prepares machine for fresh registration)
router.post('/reset', async (req, res) => {
  try {
    await licenseManager.reset();
    res.json({
      success: true,
      message: 'System successfully reset to fresh unconfigured state.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

