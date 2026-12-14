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

async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 4, baseDelay = 650): Promise<Response> {
  let lastError: any = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await fetch(url, options);
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxRetries - 1) {
        await new Promise(r => setTimeout(r, baseDelay * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err: any) {
      lastError = err;
      const isConnectionIssue =
        err?.name === 'TypeError' ||
        String(err?.message || '').toLowerCase().includes('failed to fetch') ||
        String(err?.message || '').toLowerCase().includes('network') ||
        String(err?.message || '').toLowerCase().includes('connection');
      if (isConnectionIssue && attempt < maxRetries - 1) {
        await new Promise(r => setTimeout(r, baseDelay * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export interface AuthUser {
  id: string;
  _id?: string;
  username: string;
  fullName: string;
  role: 'owner' | 'manager' | 'cashier' | 'mechanic' | 'staff';
  allowedTabs: string[];
  phone?: string;
  email?: string;
  isActive?: boolean;
  isRemoteSession?: boolean;
}

const SESSION_KEY = 'garage_crm_user_session_v1';
const REMOTE_SESSION_KEY = 'garage_crm_remote_user_v1';
const REMOTE_SETTINGS_KEY = 'garage_crm_remote_settings_v1';
const TOKEN_KEY = 'garage_crm_token_v1';
const REMOTE_TOKEN_KEY = 'garage_crm_remote_token_v1';

export const ALL_CRM_TABS = [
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

export const authService = {
  isRemoteSession(): boolean {
    try {
      return !!(sessionStorage.getItem(REMOTE_SESSION_KEY) || localStorage.getItem(REMOTE_SESSION_KEY));
    } catch (_) {
      return false;
    }
  },

  getToken(): string | null {
    try {
      const remote = sessionStorage.getItem(REMOTE_TOKEN_KEY) || localStorage.getItem(REMOTE_TOKEN_KEY);
      if (remote) return remote;
      const local = localStorage.getItem(TOKEN_KEY);
      if (local) return local;
    } catch (_) {}
    return null;
  },

  isTokenValid(token: string | null): boolean {
    if (!token || typeof token !== 'string') return false;
    const parts = token.trim().split('.');
    if (parts.length !== 3) return false;
    try {
      let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4) base64 += '=';
      const payload = JSON.parse(atob(base64));
      if (payload?.exp && payload.exp < Math.floor(Date.now() / 1000)) {
        return false;
      }
      return Boolean(payload?.sub && payload?.databaseName);
    } catch (_) {
      return false;
    }
  },

  hasValidToken(): boolean {
    return this.isTokenValid(this.getToken());
  },

  getCurrentUser(): AuthUser | null {
    const isDesktop = typeof window !== 'undefined' && Boolean((window as any).desktopApp);
    try {
      const remote = sessionStorage.getItem(REMOTE_SESSION_KEY) || localStorage.getItem(REMOTE_SESSION_KEY);
      if (remote) {
        if (!this.hasValidToken()) {
          sessionStorage.removeItem(REMOTE_SESSION_KEY);
          localStorage.removeItem(REMOTE_SESSION_KEY);
          sessionStorage.removeItem(REMOTE_TOKEN_KEY);
          localStorage.removeItem(REMOTE_TOKEN_KEY);
          return null;
        }
        return JSON.parse(remote);
      }
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        if (!isDesktop && !this.hasValidToken()) {
          localStorage.removeItem(SESSION_KEY);
          localStorage.removeItem(TOKEN_KEY);
          return null;
        }
        return JSON.parse(raw);
      }
    } catch (_) {}
    return null;
  },

  setCurrentUser(user: AuthUser | null) {
    if (user) {
      if (user.isRemoteSession) {
        sessionStorage.setItem(REMOTE_SESSION_KEY, JSON.stringify(user));
      } else {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      }
      window.dispatchEvent(new CustomEvent('garage-auth-changed', { detail: user }));
    } else {
      sessionStorage.removeItem(REMOTE_SESSION_KEY);
      sessionStorage.removeItem(REMOTE_SETTINGS_KEY);
      sessionStorage.removeItem(REMOTE_TOKEN_KEY);
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new CustomEvent('garage-auth-changed', { detail: null }));
    }
  },

  async login(username: string, password: string): Promise<AuthUser> {
    try {
      const res = await fetchWithRetry(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      }, 4, 700);

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Login failed.');
      }
      if (data.token) {
        localStorage.setItem(TOKEN_KEY, data.token);
      }
      this.setCurrentUser(data.user);
      if (data.settings) {
        try {
          localStorage.setItem('garage_crm_settings_v1', JSON.stringify(data.settings));
          if (Array.isArray(data.services) && data.services.length > 0) {
            localStorage.setItem('garage_crm_services_catalog_v1', JSON.stringify(data.services));
          }
          window.dispatchEvent(new CustomEvent('garage-settings-updated', { detail: data.settings }));
        } catch (storageErr) {
          console.warn('Could not cache cloud settings to localStorage:', storageErr);
        }
      }
      return data.user;
    } catch (err: any) {
      const isFetchErr = String(err?.message || '').toLowerCase().includes('failed to fetch') || err?.name === 'TypeError';
      const isDesktop = typeof window !== 'undefined' && Boolean((window as any).desktopApp);
      if (isFetchErr && isDesktop) {
        try {
          const cachedRegRaw = localStorage.getItem('garage_registration_cache');
          const cachedSessionRaw = localStorage.getItem(SESSION_KEY);
          if (cachedSessionRaw) {
            const cachedUser = JSON.parse(cachedSessionRaw);
            if (cachedUser && cachedUser.username && cachedUser.username.toLowerCase() === username.toLowerCase()) {
              this.setCurrentUser(cachedUser);
              return cachedUser;
            }
          }
          if (cachedRegRaw) {
            const reg = JSON.parse(cachedRegRaw);
            if (username.toLowerCase() === 'admin' || (reg.ownerName && username.toLowerCase().includes(reg.ownerName.toLowerCase().split(' ')[0]))) {
              const fallbackUser: AuthUser = {
                id: 'local_cached_owner',
                username: username,
                fullName: reg.ownerName || 'Workshop Admin',
                role: 'owner',
                allowedTabs: ALL_CRM_TABS,
              };
              this.setCurrentUser(fallbackUser);
              return fallbackUser;
            }
          }
        } catch (_) {}
        throw new Error('Workshop server is starting up. Please wait a few seconds and try again.');
      }
      throw err;
    }
  },

  async loginRemote(username: string, password: string, rememberMe = true): Promise<{ user: AuthUser; settings: any }> {
    try {
      const res = await fetchWithRetry(`${API_BASE}/auth/remote-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      }, 4, 700);

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Invalid username or password.');
      }
      if (data.token) {
        sessionStorage.setItem(REMOTE_TOKEN_KEY, data.token);
        if (rememberMe) {
          localStorage.setItem(REMOTE_TOKEN_KEY, data.token);
        } else {
          localStorage.removeItem(REMOTE_TOKEN_KEY);
        }
      }
      const remoteUser: AuthUser = {
        ...data.user,
        isRemoteSession: true,
      };
      sessionStorage.setItem(REMOTE_SESSION_KEY, JSON.stringify(remoteUser));
      if (rememberMe) {
        localStorage.setItem(REMOTE_SESSION_KEY, JSON.stringify(remoteUser));
      } else {
        localStorage.removeItem(REMOTE_SESSION_KEY);
      }
      if (data.settings) {
        sessionStorage.setItem(REMOTE_SETTINGS_KEY, JSON.stringify(data.settings));
        if (rememberMe) {
          try {
            localStorage.setItem(REMOTE_SETTINGS_KEY, JSON.stringify(data.settings));
          } catch (_) {}
        }
        window.dispatchEvent(new CustomEvent('garage-settings-updated', { detail: data.settings }));
      }
      if (data.license) {
        sessionStorage.setItem('garage_crm_remote_license_v1', JSON.stringify(data.license));
        if (rememberMe) {
          try {
            localStorage.setItem('garage_crm_remote_license_v1', JSON.stringify(data.license));
          } catch (_) {}
        }
      }
      if (data.registration) {
        sessionStorage.setItem('garage_crm_remote_registration_v1', JSON.stringify(data.registration));
        if (rememberMe) {
          try {
            localStorage.setItem('garage_crm_remote_registration_v1', JSON.stringify(data.registration));
          } catch (_) {}
        }
      }
      window.dispatchEvent(new CustomEvent('garage-auth-changed', { detail: remoteUser }));
      return { user: remoteUser, settings: data.settings };
    } catch (err: any) {
      const isFetchErr = String(err?.message || '').toLowerCase().includes('failed to fetch') || err?.name === 'TypeError';
      const isDesktop = typeof window !== 'undefined' && Boolean((window as any).desktopApp);
      if (isFetchErr && isDesktop) {
        throw new Error('Cloud connection is initializing. Please wait a moment and try again.');
      }
      throw err;
    }
  },

  async logout() {
    const wasRemote = this.isRemoteSession();
    sessionStorage.removeItem(REMOTE_SESSION_KEY);
    sessionStorage.removeItem(REMOTE_SETTINGS_KEY);
    sessionStorage.removeItem(REMOTE_TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(TOKEN_KEY);

    // Clear all workshop cache so different accounts do not share or leak cached records
    const keysToPurge = [
      'garage_crm_work_orders_v1',
      'garage_crm_quotations_v1',
      'garage_crm_invoices_v1',
      'garage_crm_customers_v1',
      'garage_crm_vehicles_v1',
      'garage_crm_mechanics_v1',
      'garage_crm_parts_v1',
      'garage_crm_settings_v1',
      'garage_crm_remote_settings_v1',
      'garage_crm_remote_license_v1',
      'garage_crm_remote_registration_v1',
      'garage_crm_remote_user_v1',
      'garage_crm_remote_token_v1',
      'garage-intake-draft',
      'garage_next_wo_id',
      'garage_next_invoice_id',
      'garage_next_quote_id',
    ];
    for (const k of keysToPurge) {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    }

    if (wasRemote) {
      try {
        await fetch(`${API_BASE}/auth/remote-logout`, { method: 'POST' });
      } catch (_) {}
      try {
        const hostSettingsRaw = localStorage.getItem('garage_crm_settings_v1');
        if (hostSettingsRaw) {
          const hostSettings = JSON.parse(hostSettingsRaw);
          window.dispatchEvent(new CustomEvent('garage-settings-updated', { detail: hostSettings }));
        }
      } catch (_) {}
    }
    window.dispatchEvent(new CustomEvent('garage-auth-changed', { detail: null }));
  },

  async verifyPassword(password: string): Promise<boolean> {
    const user = this.getCurrentUser();
    if (!user || !user.username) return false;
    const token = this.getToken();

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetchWithRetry(`${API_BASE}/auth/verify-password`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ username: user.username, password }),
      }, 2, 400);

      let data: any = null;
      try {
        data = await res.json();
      } catch (_) {}

      if (res.ok && data?.verified === true) {
        return true;
      }

      // Only treat 401 as an explicit wrong password when verify-password evaluated the password
      if (res.status === 401 && data?.verified === false) {
        return false;
      }
    } catch (_) {
      // Fall through to login-based verification
    }

    // Fallback (and token refresh) when verify-password lacked a valid Bearer token
    try {
      const endpoint = this.isRemoteSession() ? `${API_BASE}/auth/remote-login` : `${API_BASE}/auth/login`;
      const res = await fetchWithRetry(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user.username, password }),
      }, 2, 500);

      let data: any = null;
      try {
        data = await res.json();
      } catch (_) {}

      if (res.ok && data?.token) {
        if (this.isRemoteSession()) {
          sessionStorage.setItem(REMOTE_TOKEN_KEY, data.token);
        } else {
          localStorage.setItem(TOKEN_KEY, data.token);
        }
        return true;
      }
      return res.ok;
    } catch (_) {
      return false;
    }
  },

  async getUsers(): Promise<AuthUser[]> {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/auth/users`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed fetching staff users.');
    const list = data.data || [];
    return list.map((u: any) => ({
      ...u,
      id: String(u.id || u._id || ''),
      _id: String(u._id || u.id || ''),
    }));
  },

  async createUser(payload: {
    username: string;
    fullName: string;
    password: string;
    role: string;
    allowedTabs: string[];
    phone?: string;
    email?: string;
  }): Promise<AuthUser> {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/auth/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed creating user.');
    return data.data;
  },

  async updateUser(
    id: string,
    payload: {
      fullName?: string;
      role?: string;
      allowedTabs?: string[];
      isActive?: boolean;
      password?: string;
      phone?: string;
      email?: string;
    }
  ): Promise<AuthUser> {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/auth/users/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed updating user.');
    return data.data;
  },

  async deleteUser(id: string): Promise<void> {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/auth/users/${id}`, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed deleting user.');
  },
};

