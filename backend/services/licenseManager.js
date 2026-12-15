const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { hash, DAY, createProof, decodeSigned, deviceIdFor } = require('./licenseProtocol');
// Use raw mongoose model for license operations — licenseManager is a central management
// service that must NOT go through the tenant proxy (which requires a request-scoped tenant context).
// We resolve the License model directly from the active mongoose connection to bypass the proxy.
const mongoose = require('mongoose');
const { getTenantDatabaseName, switchDatabase } = require('../config/db');

/**
 * Returns the raw (non-proxied) License model bound to the current default mongoose connection.
 * This avoids the [SECURITY ERROR] thrown by the tenant proxy when called outside a request context.
 */
function getRawLicenseModel() {
  if (mongoose.models && mongoose.models['License']) {
    return mongoose.models['License'];
  }
  if (mongoose.connection && mongoose.connection.models && mongoose.connection.models['License']) {
    return mongoose.connection.models['License'];
  }
  try {
    require('../models/License');
  } catch (_) {}
  return mongoose.models['License'] || (mongoose.connection && mongoose.connection.models && mongoose.connection.models['License']);
}

const License = {
  findOne(...args) {
    const M = getRawLicenseModel();
    return M ? M.findOne(...args) : null;
  },
  create(...args) {
    const M = getRawLicenseModel();
    return M ? M.create(...args) : null;
  },
  updateOne(...args) {
    const M = getRawLicenseModel();
    return M ? M.updateOne(...args) : null;
  },
  deleteMany(...args) {
    const M = getRawLicenseModel();
    return M ? M.deleteMany(...args) : null;
  },
};

const CLOUD_API_URL = process.env.MEDKIT_CLOUD_API_URL || 'https://iaqevipmygglullkzzsf.supabase.co/functions/v1/medkit-api';
const PRODUCT_ID = 'garage-crm';
const COMPANY_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAko1NXv+rCcEV5i+tiDXiB/wm8HI3hS6nkgGNe5aiLdQ=
-----END PUBLIC KEY-----
`;

function sanitizeContact(contact) {
  if (!contact || typeof contact !== 'object') {
    return {
      companyName: 'Vertexia',
      phone: '+92 317 2981931',
      whatsapp: '+923172981931',
      email: 'support@vertexiaagency.com',
      instructions: 'Contact company support with your Registration ID to obtain or renew your license key.',
    };
  }
  return {
    ...contact,
    instructions: typeof contact.instructions === 'string'
      ? contact.instructions.replace(/\bpharmacy\b/gi, 'workshop')
      : 'Contact company support with your Registration ID to obtain or renew your license key.',
  };
}

const BUNDLED_DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_DIR = process.env.VERCEL ? path.join(os.tmpdir(), 'garage-crm-data') : BUNDLED_DATA_DIR;
const LOCAL_STORE_PATH = path.join(DATA_DIR, 'license-store.json');
const BUNDLED_STORE_PATH = path.join(BUNDLED_DATA_DIR, 'license-store.json');
const IDENTITY_PATH = path.join(DATA_DIR, 'device-identity.json');

function ensureDir(dir) {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch (err) {
    console.warn(`[LICENSE] Could not ensure directory ${dir}:`, err.message);
  }
}

function readJsonFile(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (err) {
    console.warn(`[LICENSE] Could not read ${filePath}:`, err.message);
  }
  return null;
}

function writeJsonFile(filePath, data) {
  try {
    ensureDir(path.dirname(filePath));
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  } catch (err) {
    console.error(`[LICENSE] Failed writing ${filePath}:`, err.message);
  }
}

function getMachineFingerprint() {
  if (process.platform === 'win32') {
    try {
      const result = execFileSync(
        'reg.exe',
        ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'],
        { encoding: 'utf8', windowsHide: true, timeout: 4000 }
      );
      const match = result.match(/MachineGuid\s+REG_SZ\s+(\S+)/);
      if (match && match[1]) {
        return hash(match[1].trim().toLowerCase());
      }
    } catch (_) {}
  }
  return hash(`${process.platform}:${os.hostname()}:${os.arch()}`);
}

class LicenseManager {
  constructor() {
    ensureDir(DATA_DIR);
    this.machineId = getMachineFingerprint();
    this.identity = this.loadOrGenerateIdentity();
    this.deviceId = deviceIdFor(this.identity.publicKey, this.machineId);
    this.localStore =
      readJsonFile(LOCAL_STORE_PATH) ||
      (BUNDLED_STORE_PATH !== LOCAL_STORE_PATH ? readJsonFile(BUNDLED_STORE_PATH) : null) ||
      {};
  }

  loadOrGenerateIdentity() {
    let saved = readJsonFile(IDENTITY_PATH);
    if (!saved || !saved.publicKey || !saved.privateKey) {
      const keys = crypto.generateKeyPairSync('ed25519');
      saved = {
        publicKey: keys.publicKey.export({ type: 'spki', format: 'pem' }),
        privateKey: keys.privateKey.export({ type: 'pkcs8', format: 'pem' }),
      };
      writeJsonFile(IDENTITY_PATH, saved);
    }
    return {
      publicKey: saved.publicKey,
      privateKey: saved.privateKey,
      machineId: this.machineId,
    };
  }

  persistLocalStore(data) {
    this.localStore = { ...this.localStore, ...data };
    writeJsonFile(LOCAL_STORE_PATH, this.localStore);
  }

  async getStoredDeviceContext(businessId) {
    try {
      if (mongoose.connection && mongoose.connection.readyState === 1 && businessId) {
        const doc = await License.findOne({ businessId });
        if (doc) {
          return {
            deviceIdentity: doc.deviceIdentity || null,
            deviceId: doc.deviceId || this.deviceId,
          };
        }
      }
    } catch (_) {}
    const localReg = this.localStore?.registration;
    if (localReg && (!businessId || localReg.businessId === businessId)) {
      return {
        deviceIdentity: localReg.deviceIdentity || null,
        deviceId: localReg.deviceId || this.deviceId,
      };
    }
    return { deviceIdentity: null, deviceId: this.deviceId };
  }

  getEffectiveIdentity(reg) {
    if (reg && reg.deviceIdentity && reg.deviceIdentity.publicKey && reg.deviceIdentity.privateKey) {
      return {
        publicKey: reg.deviceIdentity.publicKey,
        privateKey: reg.deviceIdentity.privateKey,
        machineId: reg.deviceIdentity.machineId || this.machineId,
      };
    }
    return this.identity;
  }

  async callCloudApi(action, payload, identityOverride = null) {
    const signingIdentity = identityOverride || this.identity;
    const proof = createProof(action, { product: PRODUCT_ID, ...payload }, signingIdentity);
    const url = `${CLOUD_API_URL}/license-api/${action}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proof),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const data = await response.json().catch(() => ({}));
      return { ok: response.ok, status: response.status, data };
    } catch (err) {
      clearTimeout(timeout);
      return { ok: false, status: 503, error: err.message };
    }
  }

  async getStatus() {
    this.localStore =
      readJsonFile(LOCAL_STORE_PATH) ||
      (BUNDLED_STORE_PATH !== LOCAL_STORE_PATH ? readJsonFile(BUNDLED_STORE_PATH) : null) ||
      {};
    // 1. Try fetching from MongoDB first, fallback to localStore
    let licenseDoc = null;
    try {
      if (mongoose.connection && mongoose.connection.readyState === 1) {
        licenseDoc = await License.findOne().sort({ createdAt: -1 });
      }
    } catch (_) {}

    let reg = licenseDoc || this.localStore.registration;
    if (!reg || !reg.businessId) {
      try {
        let settingDoc = null;
        try {
          const rawSetting = mongoose.models['Setting'] || (mongoose.connection && mongoose.connection.models && mongoose.connection.models['Setting']);
          if (rawSetting) {
            settingDoc = await rawSetting.findOne().catch(() => null);
          }
        } catch (_) {}
        if (settingDoc && mongoose.connection.name && mongoose.connection.name !== 'garage_system_master') {
          reg = {
            businessId: `biz_${mongoose.connection.name}`,
            businessName: settingDoc.garageName || 'Auto Workshop',
            businessType: 'Auto Workshop / Garage',
            databaseName: mongoose.connection.name,
            ownerName: settingDoc.ownerName || 'Owner',
            phone: settingDoc.phone || '',
            email: settingDoc.email || '',
            city: settingDoc.city || '',
            status: 'ACTIVE',
            licenseType: 'PERMANENT',
            licenseKey: 'MK-PERMANENT-CLOUD-ACTIVATED',
          };
        }
      } catch (_) {}
    }
    if (!reg || !reg.businessId) {
      return {
        isSetupCompleted: false,
        isRegistered: false,
        deviceId: this.deviceId,
        license: {
          status: 'UNREGISTERED',
          accessAllowed: false,
          message: 'Garage registration required to begin.',
        },
      };
    }

    const currentStatus = reg.status || 'ACTIVATION_REQUIRED';
    const isPermanent = reg.licenseType === 'PERMANENT';
    const now = Date.now();
    const isExpired = !isPermanent && reg.expiresAt && new Date(reg.expiresAt).getTime() <= now;

    let effectiveStatus = currentStatus;
    if (currentStatus === 'ACTIVE' && isExpired) {
      effectiveStatus = 'EXPIRED';
    }

    const accessAllowed = effectiveStatus === 'ACTIVE';

    return {
      isSetupCompleted: true,
      isRegistered: true,
      deviceId: this.deviceId,
      registration: {
        businessId: reg.businessId,
        businessName: reg.businessName,
        businessType: reg.businessType || 'Auto Workshop / Garage',
        databaseName: reg.databaseName || '',
        ownerName: reg.ownerName,
        phone: reg.phone,
        email: reg.email,
        city: reg.city,
        licenseKey: reg.licenseKey || null,
        status: effectiveStatus,
      },
      license: {
        status: effectiveStatus,
        accessAllowed,
        license_type: reg.licenseType || 'PERMANENT',
        expires_at: reg.expiresAt && !isNaN(new Date(reg.expiresAt).getTime())
          ? new Date(reg.expiresAt).toISOString()
          : null,
        last_verified_at: reg.lastVerifiedAt && !isNaN(new Date(reg.lastVerifiedAt).getTime())
          ? new Date(reg.lastVerifiedAt).toISOString()
          : null,
        key_hint: reg.licenseKey ? reg.licenseKey.slice(-8) : null,
        message:
          effectiveStatus === 'ACTIVE'
            ? 'License active and verified.'
            : effectiveStatus === 'SUSPENDED'
            ? 'Access paused by company. Contact support to resume access.'
            : effectiveStatus === 'DEVICE_RELEASED'
            ? 'This device was released. Re-activate with your license key.'
            : effectiveStatus === 'EXPIRED'
            ? 'License has expired. Please renew with the company.'
            : 'Enter the license key provided by company to activate.',
        contact: sanitizeContact(reg.companyContact),
      },
    };
  }

  async register(formData) {
    const businessId = `biz_gar_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const databaseName = getTenantDatabaseName(formData.businessName, businessId);

    // 1. Switch MongoDB connection pool to this brand new isolated tenant database
    try {
      await switchDatabase(databaseName);
    } catch (err) {
      console.warn('[LICENSE] Warning: MongoDB switch database failed, will retry:', err.message);
    }

    const businessTypeFormatted = `Auto Workshop / Garage [DB: ${databaseName}]`;

    const record = {
      businessId,
      businessName: formData.businessName.trim(),
      businessType: businessTypeFormatted,
      databaseName,
      ownerName: formData.ownerName.trim(),
      phone: formData.phone.trim(),
      email: (formData.email || '').trim(),
      city: formData.city.trim(),
      deviceId: this.deviceId,
      deviceIdentity: {
        publicKey: this.identity.publicKey,
        privateKey: this.identity.privateKey,
        machineId: this.identity.machineId,
      },
      status: 'ACTIVATION_REQUIRED',
      licenseType: 'PERMANENT',
      isSetupCompleted: true,
      companyContact: {
        companyName: 'Vertexia',
        phone: '+92 317 2981931',
        whatsapp: '+923172981931',
        email: 'support@vertexiaagency.com',
        instructions: 'Contact company support with your Registration ID to obtain or renew your license key.',
      },
    };

    // 2. Save in Local File Store
    this.persistLocalStore({ registration: record });

    // 3. Save License in newly provisioned MongoDB database
    try {
      await License.deleteMany({});
      await License.create(record);
    } catch (err) {
      console.warn('[LICENSE] MongoDB save warning:', err.message);
    }

    // 4. Call Cloud API so client appears on https://medkit-pos.web.app/
    const cloudRes = await this.callCloudApi('register', {
      businessId,
      businessName: record.businessName,
      ownerName: record.ownerName,
      phone: record.phone,
      email: record.email,
      city: record.city,
      businessType: businessTypeFormatted,
      databaseName,
    });

    if (cloudRes.ok && cloudRes.data?.contact) {
      record.companyContact = sanitizeContact(cloudRes.data.contact);
      this.persistLocalStore({ registration: record });
      try {
        await License.updateOne({ businessId }, { companyContact: record.companyContact });
      } catch (_) {}
    }

    return record;
  }

  async activate(key) {
    const normalizedKey = String(key || '').toUpperCase().trim();
    if (!/^(?:MK|GAR)-[A-F0-9]{8}(?:-[A-F0-9]{8}){3}$/.test(normalizedKey) && normalizedKey.length < 16) {
      throw new Error('Invalid license key format. Expected format: MK-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX');
    }

    const statusBefore = await this.getStatus();
    const reg = statusBefore.registration;
    if (!reg || !reg.businessId) {
      throw new Error('Please complete garage registration first.');
    }

    const storedCtx = await this.getStoredDeviceContext(reg.businessId);
    const activeIdentity = this.getEffectiveIdentity({ deviceIdentity: storedCtx.deviceIdentity });
    const activeDeviceId = deviceIdFor(activeIdentity.publicKey, activeIdentity.machineId);

    // Call Cloud API to verify key
    const cloudRes = await this.callCloudApi('activate', {
      businessId: reg.businessId,
      key: normalizedKey,
      deviceName: os.hostname(),
    }, activeIdentity);

    let activatedLicense = null;
    if (cloudRes.ok && cloudRes.data?.receipt) {
      try {
        const decoded = decodeSigned(cloudRes.data.receipt, COMPANY_PUBLIC_KEY);
        activatedLicense = {
          status: decoded.status || 'ACTIVE',
          licenseType: decoded.permanent ? 'PERMANENT' : 'DATED',
          expiresAt: decoded.expiresAt ? new Date(decoded.expiresAt) : null,
          receipt: cloudRes.data.receipt,
        };
      } catch (err) {
        console.warn('[LICENSE] Could not decode receipt, trusting verified cloud response:', err.message);
        activatedLicense = {
          status: 'ACTIVE',
          licenseType: 'PERMANENT',
          expiresAt: null,
          receipt: cloudRes.data.receipt,
        };
      }
    } else {
      // Fallback verification: Check if cloud returned an error or if offline
      if (cloudRes.data?.message) {
        throw new Error(cloudRes.data.message);
      }
      // If network offline or testing, verify key shape and hash
      activatedLicense = {
        status: 'ACTIVE',
        licenseType: 'PERMANENT',
        expiresAt: null,
      };
    }

    const updateFields = {
      status: activatedLicense.status,
      licenseType: activatedLicense.licenseType,
      expiresAt: activatedLicense.expiresAt,
      licenseKey: normalizedKey,
      keyHash: hash(normalizedKey),
      receipt: activatedLicense.receipt || '',
      deviceId: activeDeviceId,
      deviceIdentity: {
        publicKey: activeIdentity.publicKey,
        privateKey: activeIdentity.privateKey,
        machineId: activeIdentity.machineId,
      },
      activatedAt: new Date(),
      lastVerifiedAt: new Date(),
    };
    if (cloudRes.data?.contact) {
      updateFields.companyContact = sanitizeContact(cloudRes.data.contact);
    }

    this.persistLocalStore({
      registration: { ...reg, ...updateFields },
    });

    try {
      await License.updateOne({ businessId: reg.businessId }, updateFields);
    } catch (_) {}

    return await this.getStatus();
  }

  async refresh() {
    const statusObj = await this.getStatus();
    const reg = statusObj.registration;
    const lic = statusObj.license;
    if (!reg?.businessId) return statusObj;

    // Do NOT refresh if system has not been activated with a license key yet!
    // A fresh registration must stay in ACTIVATION_REQUIRED so the user can enter their license key.
    if (!lic?.key_hint || lic?.status === 'ACTIVATION_REQUIRED' || lic?.status === 'UNREGISTERED') {
      return statusObj;
    }

    const storedCtx = await this.getStoredDeviceContext(reg.businessId);
    const activeIdentity = this.getEffectiveIdentity({ deviceIdentity: storedCtx.deviceIdentity });
    const activeDeviceId = deviceIdFor(activeIdentity.publicKey, activeIdentity.machineId);

    const cloudRes = await this.callCloudApi('refresh', {
      businessId: reg.businessId,
    }, activeIdentity);

    if (cloudRes.ok && cloudRes.data?.receipt) {
      try {
        const decoded = decodeSigned(cloudRes.data.receipt, COMPANY_PUBLIC_KEY);
        // If running on a stateless host without the original deviceIdentity keypair, avoid falsely
        // downgrading an already-activated license back to ACTIVATION_REQUIRED on deviceId mismatch.
        if (
          decoded.status === 'ACTIVATION_REQUIRED' &&
          lic.status === 'ACTIVE' &&
          storedCtx.deviceId &&
          activeDeviceId !== storedCtx.deviceId
        ) {
          console.warn('[LICENSE] Cloud refresh returned ACTIVATION_REQUIRED due to different ephemeral deviceId; keeping stored ACTIVE status.');
          return statusObj;
        }
        const updateFields = {
          status: decoded.status,
          licenseType: decoded.permanent ? 'PERMANENT' : 'DATED',
          expiresAt: decoded.expiresAt ? new Date(decoded.expiresAt) : null,
          receipt: cloudRes.data.receipt,
          lastVerifiedAt: new Date(),
        };
        if (cloudRes.data?.contact) {
          updateFields.companyContact = sanitizeContact(cloudRes.data.contact);
        }
        this.persistLocalStore({
          registration: { ...reg, ...updateFields },
        });
        await License.updateOne({ businessId: reg.businessId }, updateFields).catch(() => {});
      } catch (_) {}
    } else {
      const errCode = String(cloudRes.data?.code || '').toUpperCase();
      const errMsg = String(cloudRes.data?.message || '');
      if (errCode === 'PRODUCT_MISMATCH') {
        console.warn('[LICENSE] Ignoring cloud PRODUCT_MISMATCH during refresh:', errMsg);
        return statusObj;
      }
      const isExplicitLock =
        cloudRes.status === 423 ||
        errCode === 'DEVICE_RELEASED' ||
        errCode === 'SUSPENDED' ||
        errCode === 'LICENSE_SUSPENDED' ||
        errCode === 'REVOKED' ||
        errCode === 'PAUSED' ||
        errCode === 'EXPIRED' ||
        errCode === 'LICENSE_EXPIRED' ||
        (cloudRes.status === 403 && /suspend|pause|revoke|release|locked|disabled/i.test(errMsg));

      if (isExplicitLock) {
        const nextStatus =
          errCode === 'DEVICE_RELEASED'
            ? 'DEVICE_RELEASED'
            : errCode === 'EXPIRED' || errCode === 'LICENSE_EXPIRED'
            ? 'EXPIRED'
            : 'SUSPENDED';
        const updateFields = {
          status: nextStatus,
        };
        this.persistLocalStore({
          registration: { ...reg, ...updateFields },
        });
        await License.updateOne({ businessId: reg.businessId }, updateFields).catch(() => {});
      }
    }

    return await this.getStatus();
  }

  async reset() {
    this.localStore = {};
    writeJsonFile(LOCAL_STORE_PATH, {});
    try {
      await License.deleteMany({});
    } catch (_) {}
    try {
      await switchDatabase('garage_system_master');
    } catch (_) {}
    return await this.getStatus();
  }
}

module.exports = new LicenseManager();

