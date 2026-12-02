import React, { useState } from 'react';
import {
  Wrench,
  Lock,
  User,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  KeyRound,
  CarFront,
  RotateCcw,
  Cloud,
} from 'lucide-react';
import { authService, type AuthUser } from '../services/authService';
import { licenseService } from '../services/licenseService';
import { useToast } from '../context/ToastContext';
import AuthSupportLinks from './AuthSupportLinks';

interface LoginPageProps {
  garageName?: string;
  garageLogo?: string;
  onLogin: (user: AuthUser) => void;
  onOpenActivation?: () => void;
  onResetToRegister?: () => void;
}

export default function LoginPage({
  garageName = 'Garage CRM Suite',
  garageLogo,
  onLogin,
  onOpenActivation,
  onResetToRegister,
}: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isRemoteMode, setIsRemoteMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      showToast('Please enter both username and password.', 'warning');
      return;
    }

    setBusy(true);
    setError('');

    try {
      if (isRemoteMode) {
        const { user } = await authService.loginRemote(username.trim(), password);
        showToast('Login successful! Welcome to ' + ((user as any).garageName || garageName), 'success');
        onLogin(user);
      } else {
        const user = await authService.login(username.trim(), password);
        showToast('Login successful! Welcome to ' + garageName, 'success');
        onLogin(user);
      }
    } catch (err: any) {
      const msg = err?.message || 'Invalid username or password.';
      if (msg.toLowerCase().includes('failed to fetch')) {
        const errMsg = 'Connecting to workshop server... Please wait a moment and try again.';
        setError(errMsg);
        showToast(errMsg, 'error');
      } else {
        setError(msg);
        showToast(msg, 'error');
        if (msg.toLowerCase().includes('activation') && onOpenActivation) {
          setTimeout(() => onOpenActivation(), 1200);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (window.confirm('Do you want to reset and start a fresh workshop registration?')) {
      try {
        await licenseService.reset();
      } catch (_) {}
      if (onResetToRegister) {
        onResetToRegister();
      } else {
        window.location.reload();
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 h-full min-h-0 w-full bg-white font-sans text-slate-900 overflow-hidden">
      
      {/* CSS Keyframes for Handcrafted Smooth SVG Floating Animation */}
      <style>{`
        @keyframes garageFloat1 {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-12px) rotate(2deg); }
        }
        @keyframes garageFloat2 {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(12px) rotate(-2deg); }
        }
        @keyframes garageShieldPulse {
          0%, 100% { transform: scale(1); opacity: 0.95; }
          50% { transform: scale(1.05); opacity: 1; }
        }
        .anim-float-1 {
          animation: garageFloat1 4s ease-in-out infinite;
        }
        .anim-float-2 {
          animation: garageFloat2 4.6s ease-in-out infinite;
        }
        .anim-pulse-shield {
          animation: garageShieldPulse 3s ease-in-out infinite;
        }
      `}</style>

      {/* Left Column - Full-Bleed Car Hero with CRM Orange Duotone Overlay */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#1a0a05] p-10 text-white select-none h-full min-h-0">
        <img
          src={`${import.meta.env.BASE_URL}auth-car-login.jpg`}
          alt="Luxury Workshop Vehicle"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
        />
        {/* Brand Orange + Dark Slate Duotone Tint matching CRM Theme */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(194, 65, 12, 0.58) 0%, rgba(154, 52, 18, 0.72) 48%, rgba(12, 22, 38, 0.92) 100%)',
            mixBlendMode: 'multiply',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(249, 89, 50, 0.24) 0%, rgba(12, 22, 38, 0.25) 55%, rgba(12, 22, 38, 0.88) 100%)',
          }}
        />

        {/* Subtle Top Brand Mark */}
        <div className="relative z-10 flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg overflow-hidden shadow-md border border-white/25"
            style={{
              background: 'linear-gradient(135deg, #ff631c 0%, #ea580c 100%)',
              padding: 0,
            }}
          >
            {garageLogo ? (
              <img
                src={garageLogo}
                alt={garageName}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <Wrench size={19} className="text-white" />
            )}
          </div>
          <div>
            <span className="crm-heading-font text-sm font-bold tracking-wide text-white block leading-tight">
              {garageName}
            </span>
            <span className="text-[11px] text-orange-100/80 font-medium">
              Vertexia Automotive Suite 2.0
            </span>
          </div>
        </div>

        {/* Bottom-Centered Overlay CTA matching reference */}
        <div className="relative z-10 flex flex-col items-center text-center pb-4">
          <div className="mb-5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/90 font-medium">
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              Workshop Bays
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              POS Billing
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              Job Cards
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-sm border border-emerald-300/35 text-emerald-200">
              Offline &amp; Cloud Ready
            </span>
          </div>

          <p className="text-xs sm:text-sm text-orange-50/90 max-w-sm leading-relaxed mb-1">
            Multi-bay vehicle intake, repair work orders, parts inventory management &amp; counter point of sale.
          </p>

          <AuthSupportLinks />

          {onResetToRegister && (
            <div className="flex flex-col items-center gap-1 pt-1">
              <span className="text-xs italic text-orange-100/85">
                Don&apos;t have a workshop setup?
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="text-sm font-bold text-white underline underline-offset-4 hover:text-orange-200 transition cursor-pointer"
              >
                Register Workshop
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Column - Crisp White Form Panel */}
      <div className="w-full h-full min-h-0 flex flex-col justify-center items-center overflow-y-auto p-6 sm:p-10 lg:p-14 bg-white">
        <div className="w-full max-w-[400px] mx-auto my-auto py-6">
          {/* Top Centered Brand Lockup matching Reference */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 border border-orange-100 text-[#f95932] overflow-hidden shadow-xs">
              {garageLogo ? (
                <img
                  src={garageLogo}
                  alt={garageName}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              ) : (
                <CarFront size={26} strokeWidth={2} />
              )}
            </div>
            <h2 className="crm-heading-font text-2xl font-bold tracking-wide text-[#f95932] uppercase">
              {isRemoteMode ? 'CLOUD GARAGE' : garageName}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-400 tracking-wide">
              {isRemoteMode
                ? 'Enter master credentials to load from Atlas Cloud'
                : 'Sign in to manage your workshop bays & billing'}
            </p>
          </div>

          {/* Mode Switcher: Local Workshop vs Existing Cloud Garage */}
          <div className="flex rounded-lg bg-[#f4f5f7] p-1 mb-5 border border-slate-200/70">
            <button
              type="button"
              onClick={() => {
                if (isRemoteMode) {
                  setIsRemoteMode(false);
                  setError('');
                  showToast('Switched to Local Workshop login.', 'info');
                }
              }}
              className={`flex-1 py-2 px-3 text-xs font-bold rounded-md transition cursor-pointer ${
                !isRemoteMode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Local Workshop
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isRemoteMode) {
                  setIsRemoteMode(true);
                  setError('');
                  showToast('Switched to Existing Cloud Garage login.', 'info');
                }
              }}
              className={`flex-1 py-2 px-3 text-xs font-bold rounded-md transition flex items-center justify-center gap-1.5 cursor-pointer ${
                isRemoteMode
                  ? 'bg-[#f95932] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#f95932]'
              }`}
            >
              <Cloud size={14} />
              <span>Existing Cloud Garage</span>
            </button>
          </div>

          {isRemoteMode ? (
            <div className="mb-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
              <ShieldCheck size={18} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950">
                <strong className="block font-bold">Isolated Guest Garage Mode</strong>
                <span>
                  Access your workshop from this PC. Your sales, settings &amp; logo load directly from Atlas Cloud without saving locally.
                </span>
              </div>
            </div>
          ) : null}

          {error && (
            <div className="p-3.5 mb-5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
                <span className="font-medium leading-relaxed">{error}</span>
              </div>
              {(error.toLowerCase().includes('existing cloud garage') || error.toLowerCase().includes('another garage')) && !isRemoteMode && (
                <button
                  type="button"
                  onClick={() => {
                    setIsRemoteMode(true);
                    setError('');
                  }}
                  className="mt-1 self-start px-3 py-1.5 rounded-md bg-[#f95932] text-white font-bold text-xs hover:bg-[#ea4e28] transition shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Cloud size={13} />
                  <span>Switch to Existing Cloud Garage →</span>
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                name="username"
                required
                autoComplete="username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Username (e.g. admin or staff)"
                aria-label="Username"
                className="w-full rounded-md border border-slate-200/70 bg-[#f4f5f7] pl-10 pr-4 py-3.5 text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#f95932] focus:bg-white focus:ring-2 focus:ring-orange-500/15 text-sm"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="w-full rounded-md border border-slate-200/70 bg-[#f4f5f7] pl-10 pr-11 py-3.5 text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#f95932] focus:bg-white focus:ring-2 focus:ring-orange-500/15 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#f95932] border-slate-300 focus:ring-0 cursor-pointer"
                />
                <span>Remember Me</span>
              </label>

              <span className="flex items-center gap-1 text-emerald-600 font-medium">
                <ShieldCheck size={14} />
                <span>Licensed System</span>
              </span>
            </div>

            <button
              type="submit"
              disabled={busy || !username.trim() || !password}
              className="w-full py-3.5 px-4 rounded-md font-bold uppercase tracking-wider text-white bg-[#f95932] hover:bg-[#ea4e28] transition shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 text-xs sm:text-sm disabled:opacity-50 cursor-pointer active:scale-[0.99] mt-2"
            >
              {busy ? (
                <span>{isRemoteMode ? 'Connecting to Cloud Garage...' : 'Signing In...'}</span>
              ) : isRemoteMode ? (
                <>
                  <Cloud size={17} />
                  <span>Open My Cloud Garage</span>
                </>
              ) : (
                <>
                  <LogIn size={17} />
                  <span>Sign In to Garage CRM</span>
                </>
              )}
            </button>

            <div className="flex flex-col items-center gap-2 pt-3">
              {onOpenActivation && (
                <button
                  type="button"
                  onClick={onOpenActivation}
                  className="text-xs text-slate-400 hover:text-[#f95932] transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound size={13} />
                  <span>View License Details / Renew Key</span>
                </button>
              )}

              {onResetToRegister && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs text-slate-500 hover:text-[#f95932] font-semibold transition inline-flex items-center gap-1.5 cursor-pointer lg:hidden"
                >
                  <RotateCcw size={12} />
                  <span>Register a New Workshop Setup →</span>
                </button>
              )}
            </div>
          </form>

          <p className="text-[11px] text-slate-400 text-center uppercase font-bold tracking-widest mt-8">
            Vertexia Garage CRM · Version 2.0
          </p>
        </div>
      </div>
    </div>
  );
}
