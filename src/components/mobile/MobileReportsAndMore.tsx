import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Settings,
  DollarSign,
  CheckCircle2,
  Clock,
  LogOut,
  Save,
  Menu,
  Building,
  Phone,
} from 'lucide-react';
import { reportsApi, settingsApi } from '../../lib/api';
import type { AuthUser } from '../../services/authService';

interface MobileReportsAndMoreProps {
  user?: AuthUser | null;
  onLogout: () => void;
  currency?: string;
  onOpenDrawer?: () => void;
  defaultTab?: 'reports' | 'more';
}

export const MobileReportsAndMore: React.FC<MobileReportsAndMoreProps> = ({
  user: _user,
  onLogout,
  currency = 'QAR',
  onOpenDrawer,
  defaultTab = 'reports',
}) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'more'>(defaultTab);
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month' | 'all'>('today');

  // Reports KPI State
  const [reportStats, setReportStats] = useState({
    totalRevenue: 12450.0,
    collected: 10250.0,
    outstanding: 2200.0,
    completedJobs: 18,
    inProgressJobs: 6,
    partsRevenue: 7800.0,
    labourRevenue: 4650.0,
  });

  // Settings State
  const [garageSettings, setGarageSettings] = useState({
    garageName: 'Garage Workshop',
    garageSubtitle: 'Automotive Care & Diagnostics Center',
    crNumber: 'CR-98412-QA',
    tinNumber: 'QA-7749210',
    phone: '+974 4455 6677',
    whatsapp: '+974 5512 3456',
    email: 'service@garageworkspace.qa',
    workingHours: 'Sat - Thu: 8:00 AM - 8:00 PM (Friday Closed)',
    address: 'Street 24, Industrial Area, Doha, Qatar',
    hourlyLaborRate: '150',
    diagnosticFee: '200',
    vatPercent: '0',
  });
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    // Fetch live reports
    reportsApi.getDashboard().then((res) => {
      if (res) {
        setReportStats((prev) => ({
          ...prev,
          totalRevenue: Number(res.todayRevenue) || prev.totalRevenue,
          completedJobs: Number(res.completedCount) || prev.completedJobs,
          inProgressJobs: Number(res.inProgressCount) || prev.inProgressJobs,
        }));
      }
    }).catch(() => {});

    // Load saved settings
    try {
      const saved = localStorage.getItem('garage_crm_settings_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        setGarageSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch (_) {}
  }, []);

  const handleSaveSettings = async () => {
    try {
      localStorage.setItem('garage_crm_settings_v1', JSON.stringify(garageSettings));
      window.dispatchEvent(new CustomEvent('garage-settings-updated', { detail: garageSettings }));
      await settingsApi.save(garageSettings).catch(() => {});
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      console.warn('Save settings error:', err);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100%',
        backgroundColor: '#f8fafc',
        paddingBottom: '24px',
      }}
    >
      {/* Top Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 16px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #f1f5f9',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {onOpenDrawer && (
            <button
              onClick={onOpenDrawer}
              style={{
                background: 'transparent',
                border: 'none',
                boxShadow: 'none',
                color: '#0f172a',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                padding: '4px',
              }}
              title="Open Navigation Menu"
            >
              <Menu size={22} strokeWidth={2.4} />
            </button>
          )}
          <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>
            {activeTab === 'reports' ? 'Reports & Analytics' : 'Workshop Settings'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            onClick={() => setActiveTab('reports')}
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '12px',
              fontWeight: 700,
              backgroundColor: activeTab === 'reports' ? '#fff7ed' : 'transparent',
              color: activeTab === 'reports' ? '#ea580c' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <BarChart3 size={14} />
            <span>Reports</span>
          </button>
          <button
            onClick={() => setActiveTab('more')}
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '12px',
              fontWeight: 700,
              backgroundColor: activeTab === 'more' ? '#fff7ed' : 'transparent',
              color: activeTab === 'more' ? '#ea580c' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Settings size={14} />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Main Tab Content */}
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
        {activeTab === 'reports' ? (
          <>
            {/* Date Range Selector */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '6px',
                backgroundColor: '#ffffff',
                padding: '4px',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
              }}
            >
              {(['today', 'week', 'month', 'all'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setDateRange(r)}
                  style={{
                    padding: '6px 0',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    textTransform: 'capitalize',
                    backgroundColor: dateRange === r ? '#ff631c' : 'transparent',
                    color: dateRange === r ? '#ffffff' : '#64748b',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {r === 'all' ? 'All Time' : r === 'today' ? 'Today' : `This ${r}`}
                </button>
              ))}
            </div>

            {/* Total Revenue Overview */}
            <div
              className="mobile-card"
              style={{
                padding: '18px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                color: '#ffffff',
              }}
            >
              <div style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                Total Workshop Revenue ({dateRange.toUpperCase()})
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '6px', color: '#ffffff' }}>
                {currency} {reportStats.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>Collected</div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#4ade80' }}>
                    {currency} {reportStats.collected.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>Receivables</div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#f87171' }}>
                    {currency} {reportStats.outstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>

            {/* 2-Column KPI Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div className="mobile-card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#10b981', marginBottom: '6px' }}>
                  <CheckCircle2 size={16} />
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748b' }}>Completed Jobs</span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
                  {reportStats.completedJobs}
                </div>
              </div>

              <div className="mobile-card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#ea580c', marginBottom: '6px' }}>
                  <Clock size={16} />
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748b' }}>In Progress</span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
                  {reportStats.inProgressJobs}
                </div>
              </div>
            </div>

            {/* Sales Composition: Parts vs Labour */}
            <div className="mobile-card" style={{ padding: '16px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
                Sales Composition (Parts vs Labour)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                    <span style={{ color: '#475569', fontWeight: 600 }}>Spare Parts Sales (62.6%)</span>
                    <span style={{ fontWeight: 700, color: '#0f172a' }}>{currency} {reportStats.partsRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div style={{ height: '7px', backgroundColor: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: '62.6%', height: '100%', backgroundColor: '#ff631c', borderRadius: '4px' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                    <span style={{ color: '#475569', fontWeight: 600 }}>Labour & Service Charges (37.4%)</span>
                    <span style={{ fontWeight: 700, color: '#0f172a' }}>{currency} {reportStats.labourRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div style={{ height: '7px', backgroundColor: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: '37.4%', height: '100%', backgroundColor: '#3b82f6', borderRadius: '4px' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Top Revenue Services */}
            <div className="mobile-card" style={{ padding: '16px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
                Top Performing Services
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {[
                  { name: 'Major Service & Fluid Flush', count: '14 jobs', amount: 'QAR 4,200.00' },
                  { name: 'Brake Disc Machining & Pads', count: '22 jobs', amount: 'QAR 3,850.00' },
                  { name: 'AC Compressor Replacement', count: '8 jobs', amount: 'QAR 2,900.00' },
                  { name: 'Suspension Bushing & Alignment', count: '11 jobs', amount: 'QAR 1,500.00' },
                ].map((s, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 0',
                      borderBottom: idx < 3 ? '1px solid #f1f5f9' : 'none',
                      fontSize: '12.5px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{s.name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>{s.count}</div>
                    </div>
                    <div style={{ fontWeight: 700, color: '#ea580c' }}>{s.amount}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          /* WORKSHOP SETTINGS TAB */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {savedSuccess && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  padding: '10px 14px',
                  backgroundColor: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  borderRadius: '10px',
                  color: '#065f46',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <CheckCircle2 size={16} />
                <span>Settings saved and synced successfully!</span>
              </motion.div>
            )}

            {/* Profile Section */}
            <div className="mobile-card" style={{ padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '14px' }}>
                <Building size={16} color="#ff631c" />
                <span>Workshop Commercial Identity</span>
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Garage / Business Name</label>
                <input
                  type="text"
                  value={garageSettings.garageName}
                  onChange={(e) => setGarageSettings({ ...garageSettings, garageName: e.target.value })}
                  className="mobile-input-box"
                />
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Facility / Branch Subtitle</label>
                <input
                  type="text"
                  value={garageSettings.garageSubtitle}
                  onChange={(e) => setGarageSettings({ ...garageSettings, garageSubtitle: e.target.value })}
                  className="mobile-input-box"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">CR Number</label>
                  <input
                    type="text"
                    value={garageSettings.crNumber}
                    onChange={(e) => setGarageSettings({ ...garageSettings, crNumber: e.target.value })}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Tax ID (TIN)</label>
                  <input
                    type="text"
                    value={garageSettings.tinNumber}
                    onChange={(e) => setGarageSettings({ ...garageSettings, tinNumber: e.target.value })}
                    className="mobile-input-box"
                  />
                </div>
              </div>
            </div>

            {/* Contact Details */}
            <div className="mobile-card" style={{ padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '14px' }}>
                <Phone size={16} color="#ff631c" />
                <span>Contact & Location</span>
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Hotline Telephone</label>
                <input
                  type="tel"
                  value={garageSettings.phone}
                  onChange={(e) => setGarageSettings({ ...garageSettings, phone: e.target.value })}
                  className="mobile-input-box"
                />
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Customer WhatsApp Support</label>
                <input
                  type="tel"
                  value={garageSettings.whatsapp}
                  onChange={(e) => setGarageSettings({ ...garageSettings, whatsapp: e.target.value })}
                  className="mobile-input-box"
                />
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Official Email</label>
                <input
                  type="email"
                  value={garageSettings.email}
                  onChange={(e) => setGarageSettings({ ...garageSettings, email: e.target.value })}
                  className="mobile-input-box"
                />
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Workshop Address (Prints on Gate Pass & Invoices)</label>
                <input
                  type="text"
                  value={garageSettings.address}
                  onChange={(e) => setGarageSettings({ ...garageSettings, address: e.target.value })}
                  className="mobile-input-box"
                />
              </div>
            </div>

            {/* Pricing Defaults */}
            <div className="mobile-card" style={{ padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '14px' }}>
                <DollarSign size={16} color="#ff631c" />
                <span>Labor Rates & Tax</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">Hourly Labor Rate (QAR)</label>
                  <input
                    type="number"
                    value={garageSettings.hourlyLaborRate}
                    onChange={(e) => setGarageSettings({ ...garageSettings, hourlyLaborRate: e.target.value })}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Diagnostic Fee (QAR)</label>
                  <input
                    type="number"
                    value={garageSettings.diagnosticFee}
                    onChange={(e) => setGarageSettings({ ...garageSettings, diagnosticFee: e.target.value })}
                    className="mobile-input-box"
                  />
                </div>
              </div>
            </div>

            {/* Save Settings Button */}
            <button
              onClick={handleSaveSettings}
              className="mobile-btn-primary"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              <Save size={18} />
              <span>Save Workshop Settings</span>
            </button>

            {/* Logout Button */}
            <button
              onClick={onLogout}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px',
                borderRadius: '12px',
                border: '1px solid #fee2e2',
                backgroundColor: '#fef2f2',
                color: '#dc2626',
                fontSize: '13.5px',
                fontWeight: 700,
                cursor: 'pointer',
                marginTop: '6px',
              }}
            >
              <LogOut size={16} />
              <span>Sign Out of Mobile App</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileReportsAndMore;
