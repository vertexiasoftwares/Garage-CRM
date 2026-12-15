import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import {
  KeyRound,
  Check,
  Copy,
  RefreshCw,
  Wrench,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { licenseService, type BusinessRegistration, type LicenseStatus } from '../services/licenseService';
import AuthSupportLinks from './AuthSupportLinks';

interface ActivationPageProps {
  registration: BusinessRegistration;
  license: LicenseStatus;
  onActivated: (license?: LicenseStatus) => void;
  onGoToLogin?: () => void;
  onResetToRegister?: () => void;
}

export default function ActivationPage({
  registration,
  license: initialLicense,
  onActivated,
  onGoToLogin,
  onResetToRegister,
}: ActivationPageProps) {
  const [key, setKey] = useState('');
  const [license, setLicense] = useState<LicenseStatus>(initialLicense);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const { showToast } = useToast();

  const copyRegistrationId = async () => {
    try {
      await navigator.clipboard.writeText(registration.businessId);
      setCopied(true);
      showToast('Registration ID copied to clipboard!', 'info');
      setTimeout(() => setCopied(false), 2500);
    } catch (_) {
      setError('Select and copy your Registration ID below.');
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;

    setBusy(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await licenseService.activate(key, registration.businessId);
      setLicense(res.license);
      if (res.license.accessAllowed) {
        showToast('License activated successfully! Welcome to Garage CRM.', 'success');
        setSuccessMsg('License activated successfully! Redirecting to sign in...');
        setTimeout(() => {
          onActivated(res.license);
        }, 1000);
      } else {
        const msg = res.license.message || 'Key accepted, but access is not granted. Contact company.';
        setError(msg);
        showToast(msg, 'warning');
      }
    } catch (err: any) {
      const msg = err.message || 'Activation failed. Please check the key and your connection.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    setBusy(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await licenseService.refresh(registration.businessId);
      setLicense(res.license);
      if (res.license.accessAllowed) {
        showToast('License verified successfully!', 'success');
        setSuccessMsg('License verified successfully! Redirecting to sign in...');
        setTimeout(() => {
          onActivated(res.license);
        }, 1000);
      } else {
        const msg = res.license.message || 'A license key is required. Contact company.';
        setError(msg);
        showToast(msg, 'warning');
      }
    } catch (_) {
      const msg = 'Verification failed. Check your internet connection.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const isSuspended = license.status === 'SUSPENDED';
  const isExpired = license.status === 'EXPIRED';
  const isPermanent = license.license_type === 'PERMANENT';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 h-full min-h-0 w-full bg-white font-sans text-slate-900 overflow-hidden">
      
      {/* Left Column - Full-Bleed Car Hero with CRM Orange Duotone Overlay */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#1a0a05] p-10 text-white select-none h-full min-h-0">
        <img
          src={`${import.meta.env.BASE_URL}auth-car-activation.jpg`}
          alt="Luxury Performance Vehicle"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
        />
        {/* Brand Orange + Dark Slate Duotone Tint matching CRM Theme */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(194, 65, 12, 0.54) 0%, rgba(154, 52, 18, 0.68) 46%, rgba(12, 22, 38, 0.92) 100%)',
            mixBlendMode: 'multiply',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(249, 89, 50, 0.20) 0%, rgba(12, 22, 38, 0.28) 52%, rgba(12, 22, 38, 0.92) 100%)',
          }}
        />

        {/* Top Brand Mark */}
        <div className="relative z-10 flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg overflow-hidden shadow-md border border-white/25"
            style={{ background: 'linear-gradient(135deg, #ff631c 0%, #ea580c 100%)' }}
          >
            <Wrench size={19} className="text-white" />
          </div>
          <div>
            <h1 className="crm-heading-font text-sm font-bold tracking-wide text-white leading-tight">
              Vertexia Garage CRM
            </h1>
            <p className="text-[11px] text-orange-100/80 font-medium">
              License Key &amp; System Activation
            </p>
          </div>
        </div>

        {/* Center-Bottom Hero Summary, Support Links & Action */}
        <div className="relative z-10 flex flex-col items-center text-center pb-4">
          <div className="mb-5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/90 font-medium">
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              Official License
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              Workshop Security
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              Instant Activation
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-sm border border-emerald-300/35 text-emerald-200">
              24/7 Support
            </span>
          </div>

          <p className="text-xs sm:text-sm text-orange-50/90 max-w-sm leading-relaxed mb-1">
            Activate your official Vertexia Garage CRM license key to unlock full workshop billing, job cards &amp; cloud sync.
          </p>

          <AuthSupportLinks />

          {onGoToLogin && license.accessAllowed ? (
            <div className="flex flex-col items-center gap-1 pt-1">
              <span className="text-xs italic text-orange-100/85">
                License verified and ready?
              </span>
              <button
                type="button"
                onClick={onGoToLogin}
                className="text-sm font-bold text-white underline underline-offset-4 hover:text-orange-200 transition cursor-pointer"
              >
                Sign In to Garage CRM
              </button>
            </div>
          ) : onResetToRegister ? (
            <div className="flex flex-col items-center gap-1 pt-1">
              <span className="text-xs italic text-orange-100/85">
                Need to register a different workshop?
              </span>
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm('Do you want to reset and start a fresh workshop registration?')) {
                    await licenseService.reset();
                    onResetToRegister();
                  }
                }}
                className="text-sm font-bold text-white underline underline-offset-4 hover:text-orange-200 transition cursor-pointer"
              >
                Register Workshop
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Right Column - Crisp White Form Panel */}
      <div className="w-full h-full min-h-0 flex flex-col justify-center items-center overflow-y-auto p-6 sm:p-10 lg:p-12 bg-white">
        <div className="w-full max-w-[440px] mx-auto my-auto py-6">
          {/* Top Centered Brand Lockup matching Reference */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 border border-orange-100 text-[#f95932] shadow-xs">
              <KeyRound size={24} strokeWidth={2} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Step 2 of 3 · License Verification
            </p>
            <h2 className="crm-heading-font text-2xl font-bold tracking-wide text-[#f95932] uppercase mt-1">
              {isExpired ? 'Renew Workshop License' : isSuspended ? 'License Suspended' : 'Activate Garage CRM'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Enter your official license key to activate system features and start managing workshop operations.
            </p>
            {onGoToLogin && license.accessAllowed && (
              <button
                type="button"
                onClick={onGoToLogin}
                className="mt-2 text-xs font-bold text-[#f95932] hover:underline cursor-pointer"
              >
                Sign in to Garage CRM →
              </button>
            )}
          </div>

          {/* Status Banner */}
          <div
            className={`p-3.5 rounded-md text-xs leading-relaxed mb-4 ${
              license.accessAllowed
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : isSuspended
                ? 'bg-red-50 border border-red-200 text-red-800'
                : 'bg-amber-50 border border-amber-200 text-amber-900'
            }`}
          >
            <strong className="block text-[11px] font-bold uppercase tracking-wider mb-1">
              {license.accessAllowed
                ? '✓ License Active'
                : isSuspended
                ? '⚠ Access Paused by Company'
                : String(license.status || 'ACTIVATION_REQUIRED').replace(/_/g, ' ')}
            </strong>
            <p className="m-0 leading-relaxed">{license.message || 'A valid license key is required to activate and operate the system.'}</p>
            {isPermanent ? (
              <small className="block mt-1.5 font-semibold text-emerald-700">Permanent License · Company authorization active</small>
            ) : license.expires_at ? (
              <small className="block mt-1.5 font-semibold">Valid until {new Date(license.expires_at).toLocaleDateString()}</small>
            ) : null}
          </div>

          {/* Registration ID Box with Copy Button */}
          <div className="mb-5 p-3.5 rounded-md bg-[#f4f5f7] border border-slate-200/70">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Your Workshop Registration ID
              </span>
              <button
                type="button"
                onClick={copyRegistrationId}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#f95932] hover:text-[#ea4e28] transition cursor-pointer"
              >
                {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                <span>{copied ? 'Copied!' : 'Copy ID'}</span>
              </button>
            </div>
            <code className="block text-xs sm:text-sm font-mono font-bold text-slate-900 bg-white p-2.5 rounded border border-slate-200/80 select-all break-all">
              {registration.businessId}
            </code>
            <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 mt-2 gap-1">
              <span>{registration.businessName} {registration.city ? `· ${registration.city}` : ''}</span>
              {registration.databaseName && (
                <span className="font-mono text-[10px] bg-slate-200/70 px-1.5 py-0.5 rounded text-slate-700 font-bold">
                  DB: {registration.databaseName}
                </span>
              )}
            </div>
          </div>

          {error && (
            <div className="p-3.5 mb-4 rounded-md bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 mb-4 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* License Form */}
          <form onSubmit={handleActivate} className="space-y-4">
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="MK-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"
                aria-label="License Key"
                value={key}
                onChange={e => setKey(e.target.value.toUpperCase())}
                disabled={busy}
                className="w-full pl-10 pr-4 py-3.5 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm font-mono text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !key.trim()}
              className="w-full py-3.5 px-4 rounded-md font-bold uppercase tracking-wider text-white bg-[#f95932] hover:bg-[#ea4e28] transition shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 text-xs sm:text-sm disabled:opacity-60 cursor-pointer active:scale-[0.99]"
            >
              <ShieldCheck size={17} />
              <span>{busy ? 'Activating License...' : 'Activate & Continue to Sign In'}</span>
            </button>
          </form>

          {/* Secondary Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 mt-5">
            <button
              type="button"
              onClick={handleVerify}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              <RefreshCw size={13} className={busy ? 'animate-spin' : ''} />
              <span>Verify / Retry</span>
            </button>

            {onResetToRegister && (
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm('Do you want to reset and start a fresh workshop registration?')) {
                    await licenseService.reset();
                    onResetToRegister();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-400 hover:text-red-500 transition cursor-pointer"
                title="Wipe registration and start from step 1"
              >
                <RotateCcw size={12} />
                <span>Reset &amp; Register Again</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-slate-400 text-center uppercase font-bold tracking-widest mt-7">
            Vertexia Garage CRM · Version 2.0
          </p>
        </div>
      </div>
    </div>
  );
}
