import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Home,
  ShoppingCart,
  Plus,
  Wrench,
  FileText,
  Receipt,
  CarFront,
  Users,
  Box,
  UserCheck,
  BarChart3,
  Settings,
  LogOut,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';
import type { AuthUser } from '../../services/authService';

interface MobileSideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeScreen: string;
  onSelectTab: (tabKey: string) => void;
  user?: AuthUser | null;
  onLogout: () => void;
  onSwitchToDesktop?: () => void;
  garageName?: string;
  logoUrl?: string;
}

interface NavItem {
  key: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
}

const CRM_NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: Home },
  { key: 'pos', label: 'POS Billing', icon: ShoppingCart },
  { key: 'new-intake', label: 'New Intake', icon: Plus },
  { key: 'work-orders', label: 'Work Orders', icon: Wrench },
  { key: 'quotations', label: 'Quotations', icon: FileText },
  { key: 'invoices', label: 'Invoices', icon: Receipt },
  { key: 'car-release', label: 'Gate Pass / Release', icon: CarFront },
  { key: 'vehicles', label: 'Vehicles', icon: CarFront },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'parts', label: 'Parts Inventory', icon: Box },
  { key: 'mechanics', label: 'Mechanics', icon: UserCheck },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
  { key: 'more', label: 'Settings', icon: Settings },
];

export const MobileSideDrawer: React.FC<MobileSideDrawerProps> = ({
  isOpen,
  onClose,
  activeScreen,
  onSelectTab,
  user: _user,
  onLogout,
  onSwitchToDesktop: _onSwitchToDesktop,
  garageName = 'GARAGE WORKSPACE',
  logoUrl = '/Garage-crm-logo-light.png',
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
          }}
        >
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(4px)',
            }}
          />

          {/* Drawer Menu Panel */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 280 }}
            style={{
              position: 'relative',
              width: '310px',
              maxWidth: '85vw',
              height: '100%',
              backgroundColor: '#111827',
              color: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '10px 0 35px rgba(0, 0, 0, 0.5)',
              zIndex: 10000,
              boxSizing: 'border-box',
            }}
          >
            {/* Drawer Header with Logo & App Name */}
            <div
              style={{
                padding: '20px 18px 16px',
                borderBottom: '1px solid #1f2937',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <img
                  src={logoUrl}
                  alt={garageName}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/garage-workspace-logo.png';
                  }}
                  style={{
                    height: '34px',
                    maxWidth: '120px',
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 2px 6px rgba(255, 99, 28, 0.3))',
                  }}
                />
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#ffffff', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    {garageName}
                  </div>
                  <div style={{ fontSize: '10.5px', color: '#9ca3af', fontWeight: 500 }}>
                    Mobile CRM Suite
                  </div>
                </div>
              </div>

              <button
                onClick={onClose}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  backgroundColor: '#1f2937',
                  border: 'none',
                  color: '#9ca3af',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable CRM Navigation Tabs */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '10px 10px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
              }}
            >
              <div
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: '#6b7280',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  padding: '8px 12px 4px',
                }}
              >
                CRM Modules (12 Tabs)
              </div>

              {CRM_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeScreen === item.key;

                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      onSelectTab(item.key);
                      onClose();
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: isActive ? '#ff631c' : 'transparent',
                      color: isActive ? '#ffffff' : '#d1d5db',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: isActive ? 700 : 500,
                      transition: 'all 0.15s ease',
                      textAlign: 'left',
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) {
                        e.currentTarget.style.backgroundColor = '#1f2937';
                        e.currentTarget.style.color = '#ffffff';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) {
                        e.currentTarget.style.backgroundColor = 'transparent';
                        e.currentTarget.style.color = '#d1d5db';
                      }
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                      <Icon size={18} color={isActive ? '#ffffff' : '#9ca3af'} />
                      <span>{item.label}</span>
                    </div>
                    {isActive ? (
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: '#ffffff',
                        }}
                      />
                    ) : (
                      <ChevronRight size={14} color="#4b5563" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Drawer Footer Actions */}
            <div
              style={{
                padding: '14px 16px',
                borderTop: '1px solid #1f2937',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                backgroundColor: '#0d131f',
              }}
            >
              <button
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  backgroundColor: '#7f1d1d22',
                  border: '1px solid #991b1b44',
                  color: '#f87171',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
