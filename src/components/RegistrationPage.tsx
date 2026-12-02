import React, { useState } from 'react';
import { useToast } from '../context/ToastContext';
import {
  ShieldCheck,
  User,
  Phone,
  Mail,
  MapPin,
  Building,
  Lock,
  Eye,
  EyeOff,
  Wrench,
  ArrowRight,
} from 'lucide-react';
import { licenseService, type BusinessRegistration } from '../services/licenseService';
import AuthSupportLinks from './AuthSupportLinks';

interface RegistrationPageProps {
  onRegistered: (registration: BusinessRegistration) => void;
  onGoToLogin?: () => void;
}

export default function RegistrationPage({ onRegistered, onGoToLogin }: RegistrationPageProps) {
  const [formData, setFormData] = useState({
    businessName: '',
    ownerName: '',
    username: '',
    password: '',
    confirmPassword: '',
    phone: '',
    email: '',
    city: '',
    existingRegistrationId: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useToast();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      const msg = 'Passwords do not match. Please recheck.';
      setError(msg);
      showToast(msg, 'warning');
      return;
    }

    if (formData.password.length < 4) {
      const msg = 'Password should be at least 4 characters long.';
      setError(msg);
      showToast(msg, 'warning');
      return;
    }

    setBusy(true);
    try {
      // Clear ALL legacy and cached workshop data from localStorage for a 100% clean start
      Object.keys(localStorage).forEach((key) => {
        if (key !== 'garage_crm_zoom_level' && key !== 'garage_sidebar_locked_v3') {
          localStorage.removeItem(key);
        }
      });

      const res = await licenseService.register({
        businessName: formData.businessName.trim(),
        ownerName: formData.ownerName.trim(),
        username: formData.username.trim(),
        password: formData.password,
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        city: formData.city.trim(),
      });

      // Initialize clean tenant settings with the actual registered business info
      try {
        const initialSettings = {
          garageName: formData.businessName.trim(),
          facilitySubtitle: `${formData.city.trim() ? formData.city.trim() + ' ' : ''}Workshop Facility`,
          ownerName: formData.ownerName.trim(),
          ownerRole: "Garage Owner",
          phone: formData.phone.trim(),
          whatsapp: formData.phone.trim(),
          email: formData.email.trim(),
          crNumber: "",
          taxNumber: "",
          address: formData.city.trim(),
          city: formData.city.trim(),
          country: "",
          currency: "USD",
          operatingHours: "Mon – Sat: 8:00 AM – 8:00 PM",
          logoUrl: "Garage-crm-logo.png",
          taxRate: 0,
          invoicePrefix: "INV-",
          workOrderPrefix: "WO-",
          quotationPrefix: "QT-",
          quotationValidityDays: 7,
          paymentTerms: "Due Upon Receipt",
          showLogoOnPrint: true,
          showSignatureLine: true,
          showTaxBreakdown: false,
          autoInvoiceOnApproval: true,
          invoiceFooterNotes: `Thank you for choosing ${formData.businessName.trim()}. All repairs carry workshop warranty.`,
          gatePassDisclaimer: "The vehicle has passed safety verification inspection and is authorized for release from workshop bays.",
          printerMode: "windows",
          paperSize: "80mm",
          autoPrint: true,
        };
        localStorage.setItem('garage_crm_settings_v1', JSON.stringify(initialSettings));
        window.dispatchEvent(new CustomEvent('garage-settings-updated', { detail: initialSettings }));
      } catch (_) {}

      showToast('Registration successful! Please activate your workshop license.', 'success');
      onRegistered(res.registration);
    } catch (err: any) {
      const msg = err.message || 'Registration failed. Check network connection.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 h-full min-h-0 w-full bg-white font-sans text-slate-900 overflow-hidden">
      
      {/* Left Column - Full-Bleed Car Hero with CRM Orange Duotone Overlay */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#1a0a05] p-10 text-white select-none h-full min-h-0">
        <img
          src={`${import.meta.env.BASE_URL}auth-car-register.jpg`}
          alt="Automotive Workshop Bay"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
        />
        {/* Brand Orange + Dark Slate Duotone Tint matching CRM Theme */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(194, 65, 12, 0.56) 0%, rgba(154, 52, 18, 0.70) 48%, rgba(12, 22, 38, 0.92) 100%)',
            mixBlendMode: 'multiply',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(249, 89, 50, 0.22) 0%, rgba(12, 22, 38, 0.28) 55%, rgba(12, 22, 38, 0.90) 100%)',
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
              Workshop Setup &amp; Onboarding
            </p>
          </div>
        </div>

        {/* Center-Bottom Hero Summary, Support Links & Sign In CTA */}
        <div className="relative z-10 flex flex-col items-center text-center pb-4">
          <div className="mb-5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/90 font-medium">
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              Multi-Bay Ready
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              POS Billing
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              Inspection Quotes
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-sm border border-emerald-300/35 text-emerald-200">
              Atlas Cloud Ready
            </span>
          </div>

          <p className="text-xs sm:text-sm text-orange-50/90 max-w-sm leading-relaxed mb-1">
            Set up your workshop profile, master owner access, service billing &amp; parts inventory in one unified garage suite.
          </p>

          <AuthSupportLinks />

          {onGoToLogin && (
            <div className="flex flex-col items-center gap-1 pt-1">
              <span className="text-xs italic text-orange-100/85">
                Already have a registered workshop?
              </span>
              <button
                type="button"
                onClick={onGoToLogin}
                className="text-sm font-bold text-white underline underline-offset-4 hover:text-orange-200 transition cursor-pointer"
              >
                Sign In
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Column - Crisp White Scrollable Form Panel */}
      <div className="w-full h-full min-h-0 flex flex-col justify-start items-center overflow-y-auto p-5 sm:p-8 lg:p-10 bg-white">
        <div className="w-full max-w-xl mx-auto py-4 sm:py-6">
          {/* Top Centered POS / Garage CRM Logo Lockup */}
          <div className="flex flex-col items-center text-center mb-6">
            <img
              src={`${import.meta.env.BASE_URL}Garage-crm-logo.png`}
              alt="Vertexia Garage CRM"
              className="mb-3 h-14 w-14 rounded-2xl object-cover shadow-md border border-orange-200/60"
            />
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Step 1 of 3 · Workshop Setup
            </p>
            <h2 className="crm-heading-font text-2xl font-bold tracking-wide text-[#f95932] uppercase mt-1">
              Register Your Workshop
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-md">
              Enter your garage details and master owner credentials to generate your official registration ID.
            </p>
          </div>

          {/* Prominent Multi-PC / Existing Workshop Cloud Login Banner */}
          {onGoToLogin && (
            <div className="mb-6 p-3.5 rounded-lg bg-orange-50/70 border border-orange-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#f95932] text-white flex items-center justify-center flex-shrink-0 font-bold shadow-xs">
                  <ShieldCheck size={19} />
                </div>
                <div>
                  <strong className="block text-xs sm:text-sm font-bold text-slate-900">
                    Accessing CRM from Another PC or Laptop?
                  </strong>
                  <span className="text-xs text-slate-600 block mt-0.5">
                    If your workshop is already registered, sign in with your existing credentials instead.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onGoToLogin}
                className="px-4 py-2 text-xs font-bold text-white bg-[#f95932] hover:bg-[#ea4e28] rounded-md shadow-xs transition whitespace-nowrap cursor-pointer flex-shrink-0 flex items-center gap-1.5"
              >
                <span>Existing CRM Login</span>
                <span>→</span>
              </button>
            </div>
          )}

          {error && (
            <div className="p-4 mb-6 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Section 1: Workshop & Location */}
            <div>
              <div className="flex items-center gap-2 pb-2 mb-4 border-b border-slate-100">
                <Building size={16} className="text-[#f95932]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  1. Workshop &amp; Location Details
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Garage / Business Name <span className="text-[#f95932]">*</span>
                  </label>
                  <div className="relative">
                    <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type="text"
                      name="businessName"
                      required
                      placeholder="e.g. Al-Noor Auto Care & Service Hub"
                      value={formData.businessName}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    City / Location <span className="text-[#f95932]">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type="text"
                      name="city"
                      required
                      placeholder="e.g. Doha, Qatar"
                      value={formData.city}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Phone / WhatsApp <span className="text-[#f95932]">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type="tel"
                      name="phone"
                      required
                      placeholder="e.g. +974 5511 2222"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Official Email (Optional)
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type="email"
                      name="email"
                      placeholder="service@autocare.qa"
                      value={formData.email}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Master Owner Account */}
            <div>
              <div className="flex items-center gap-2 pb-2 mb-4 border-b border-slate-100">
                <User size={16} className="text-[#f95932]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  2. Master Owner Account
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Owner Full Name <span className="text-[#f95932]">*</span>
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type="text"
                      name="ownerName"
                      required
                      placeholder="e.g. Sheikh Ahmed"
                      value={formData.ownerName}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Owner Username <span className="text-[#f95932]">*</span>
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type="text"
                      name="username"
                      required
                      placeholder="e.g. admin"
                      value={formData.username}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Master Password <span className="text-[#f95932]">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      required
                      placeholder="••••••••"
                      value={formData.password}
                      onChange={handleChange}
                      className="w-full pl-10 pr-11 py-3 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Confirm Password <span className="text-[#f95932]">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      required
                      placeholder="••••••••"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-3 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 outline-none transition"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Optional Migration ID */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Existing Registration ID (Optional - Restore Workshop)
              </label>
              <input
                name="existingRegistrationId"
                value={formData.existingRegistrationId}
                onChange={handleChange}
                maxLength={100}
                className="w-full px-4 py-2.5 bg-[#f4f5f7] border border-slate-200/70 rounded-md text-sm text-slate-900 outline-none focus:bg-white focus:border-[#f95932] focus:ring-2 focus:ring-orange-500/15 transition"
                placeholder="Leave blank for a fresh workshop installation"
              />
            </div>

            {/* Submit Action */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 px-6 rounded-md font-bold uppercase tracking-wider text-white bg-[#f95932] hover:bg-[#ea4e28] transition shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 text-xs sm:text-sm disabled:opacity-60 cursor-pointer active:scale-[0.99]"
              >
                {busy ? (
                  <span>Registering Workshop...</span>
                ) : (
                  <>
                    <ShieldCheck size={18} />
                    <span>Register Workshop &amp; Proceed to Activation</span>
                    <ArrowRight size={17} />
                  </>
                )}
              </button>
              {onGoToLogin && (
                <div className="mt-3 pt-3 border-t border-slate-100 text-center lg:hidden">
                  <p className="text-xs text-slate-500">
                    Already registered your workshop on another machine?{' '}
                    <button
                      type="button"
                      onClick={onGoToLogin}
                      className="font-bold text-[#f95932] hover:underline cursor-pointer"
                    >
                      Sign In to Your Existing Workshop →
                    </button>
                  </p>
                </div>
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
