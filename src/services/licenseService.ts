function getApiBaseUrl(): string {
  if (typeof window !== 'undefined' && (window as any).__GARAGE_CONFIG__?.apiUrl) {
    return (window as any).__GARAGE_CONFIG__.apiUrl;
  }
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (typeof window !== 'undefined' && window.location) {
    if (window.location.protocol.startsWith('http')) {
      return '/api';
    }
  }
  return 'http://127.0.0.1:5000/api';
}

const API_BASE = {
  toString() {
    return getApiBaseUrl();
  }
};

export interface CompanyContact {
  companyName: string;
  phone: string;
  whatsapp: string;
  email: string;
  instructions: string;
}

export interface LicenseStatus {
  status: 'UNREGISTERED' | 'ACTIVATION_REQUIRED' | 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | 'DEVICE_RELEASED';
  accessAllowed: boolean;
  license_type?: 'PERMANENT' | 'DATED';
  expires_at?: string | null;
  key_hint?: string | null;
  message?: string;
  contact?: CompanyContact;
}

export interface BusinessRegistration {
  businessId: string;
  businessName: string;
  businessType: string;
  databaseName?: string;
  ownerName: string;
  phone: string;
  email?: string;
  city: string;
}

export interface SystemStatusResponse {
  success: boolean;
  isSetupCompleted: boolean;
  isRegistered: boolean;
  deviceId?: string;
  registration?: BusinessRegistration;
  license: LicenseStatus;
}

function verifyLicenseExpiry(lic?: LicenseStatus): LicenseStatus | undefined {
  if (!lic) return lic;
  if (lic.license_type === 'DATED' && lic.expires_at) {
    if (new Date(lic.expires_at).getTime() <= Date.now()) {
      return {
        ...lic,
        status: 'EXPIRED',
        accessAllowed: false,
        message: 'License has expired. Please renew with Vertexia.',
      };
    }
  }
  return lic;
}

function getCachedBusinessId(): string | undefined {
  try {
    const raw = localStorage.getItem('garage_registration_cache');
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.businessId || undefined;
    }
  } catch (_) {}
  return undefined;
}

export const licenseService = {
  async getStatus(businessId?: string): Promise<SystemStatusResponse> {
    try {
      const bizId = businessId || getCachedBusinessId();
      const qs = bizId ? `?businessId=${encodeURIComponent(bizId)}` : '';
      const res = await fetch(`${API_BASE}/license/status${qs}`);
      if (res.ok) {
        const data = await res.json();
        if (data.license) {
          data.license = verifyLicenseExpiry(data.license);
        }
        if (data.isRegistered && data.registration) {
          localStorage.setItem('garage_registration_cache', JSON.stringify(data.registration));
        } else {
          localStorage.removeItem('garage_registration_cache');
          localStorage.removeItem('garage_license_cache');
          localStorage.removeItem('garage_crm_user_session_v1');
        }
        if (data.license) {
          localStorage.setItem('garage_license_cache', JSON.stringify(data.license));
        }
        return data;
      }
    } catch (err: any) {
      console.warn('Backend status check failed, using fallback:', err.message);
    }

    // Fallback from localStorage only if cached
    const cachedReg = localStorage.getItem('garage_registration_cache');
    const cachedLicense = localStorage.getItem('garage_license_cache');
    if (cachedReg) {
      try {
        const parsedLic = cachedLicense ? JSON.parse(cachedLicense) : null;
        const verifiedLic = verifyLicenseExpiry(parsedLic) || {
          status: 'ACTIVATION_REQUIRED',
          accessAllowed: false,
          message: 'Working offline with cached license.',
        };
        return {
          success: true,
          isSetupCompleted: true,
          isRegistered: true,
          registration: JSON.parse(cachedReg),
          license: verifiedLic,
        };
      } catch (_) {}
    }
    return {
      success: false,
      isSetupCompleted: false,
      isRegistered: false,
      license: {
        status: 'UNREGISTERED',
        accessAllowed: false,
        message: 'Could not connect to service.',
      },
    };
  },

  async register(formData: {
    businessName: string;
    ownerName: string;
    username: string;
    password: string;
    phone: string;
    email?: string;
    city: string;
  }): Promise<{ registration: BusinessRegistration; license: LicenseStatus }> {
    const res = await fetch(`${API_BASE}/license/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Registration failed.');
    }
    if (data.registration) {
      localStorage.setItem('garage_registration_cache', JSON.stringify(data.registration));
    }
    if (data.license) {
      localStorage.setItem('garage_license_cache', JSON.stringify(data.license));
    }
    return data;
  },

  async activate(key: string, businessId?: string): Promise<SystemStatusResponse> {
    const bizId = businessId || getCachedBusinessId();
    const res = await fetch(`${API_BASE}/license/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: key.trim().toUpperCase(),
        ...(bizId ? { businessId: bizId } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Activation failed.');
    }
    if (data.registration) {
      localStorage.setItem('garage_registration_cache', JSON.stringify(data.registration));
    }
    if (data.license) {
      localStorage.setItem('garage_license_cache', JSON.stringify(data.license));
    }
    return data;
  },

  async refresh(businessId?: string): Promise<SystemStatusResponse> {
    const bizId = businessId || getCachedBusinessId();
    const res = await fetch(`${API_BASE}/license/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bizId ? { businessId: bizId } : {}),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Verification failed.');
    }
    if (data.license) {
      localStorage.setItem('garage_license_cache', JSON.stringify(data.license));
    }
    return data;
  },

  async reset(): Promise<any> {
    const keysToClear = [
      'garage_registration_cache',
      'garage_license_cache',
      'garage_crm_user_session_v1',
      'garage-pos-invoices',
      'garage-pos-returns',
      'garage_crm_mechanics_v1',
      'garage_crm_mechanic_salaries_v1',
      'garage_crm_invoices_cache',
      'garage_crm_quotations_v1',
      'garage_crm_parts_v1',
      'garage_crm_workorders_v1',
      'garage_crm_customers_v1',
      'garage_crm_vehicles_v1',
      'garage_crm_settings_v1',
      'garage_pos_cart',
      'garage-workorders',
      'garage-customers',
      'garage-vehicles',
      'garage_receipt_number',
      'garage_notifications_list',
      'garage-recent-activities',
    ];
    keysToClear.forEach((k) => localStorage.removeItem(k));
    try {
      const res = await fetch(`${API_BASE}/license/reset`, { method: 'POST' });
      return await res.json();
    } catch (_) {
      return { success: true };
    }
  },
};

