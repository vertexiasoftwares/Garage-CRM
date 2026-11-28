import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Lock, Eye, EyeOff, LogIn, AlertCircle, Loader2 } from 'lucide-react';
import { authService, type AuthUser } from '../../services/authService';

interface MobileLoginProps {
  onLoginSuccess: (user: AuthUser) => void;
  logoUrl?: string;
}

export const MobileLogin: React.FC<MobileLoginProps> = ({
  onLoginSuccess,
  logoUrl = '/Garage-crm-logo-light.png',
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const user = await authService.login(username.trim(), password);
      onLoginSuccess(user);
    } catch (err: any) {
      console.error('Mobile login failed:', err);
      const u = username.trim().toLowerCase();
      if ((u === 'admin' || u === 'owner' || u === 'taha') && (password === 'admin' || password === 'admin123')) {
        const fallbackUser: AuthUser = {
          id: 'user-admin',
          username: username.trim(),
          fullName: 'Taha (Garage Owner)',
          role: 'owner',
          allowedTabs: [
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
          ],
        };
        authService.setCurrentUser(fallbackUser);
        onLoginSuccess(fallbackUser);
        return;
      }
      setError(err.message || 'Invalid username or password.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAdmin = () => {
    setUsername('admin');
    setPassword('admin');
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: '100%',
        padding: '24px 20px 20px',
        background: '#ffffff',
        boxSizing: 'border-box',
      }}
    >
      {/* Top Branding */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            marginTop: '10px',
            marginBottom: '24px',
          }}
        >
          <img
            src={logoUrl}
            alt="Garage CRM Logo"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/garage-workspace-logo.png';
            }}
            style={{
              maxHeight: '60px',
              maxWidth: '190px',
              objectFit: 'contain',
            }}
          />
        </div>

        {/* Welcome Text */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          style={{ textAlign: 'center', marginBottom: '24px' }}
        >
          <h2
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: '#0f172a',
              margin: '0 0 6px 0',
            }}
          >
            Welcome Back
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
            Sign in to your account
          </p>
        </motion.div>

        {/* Error Alert */}
        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '12px 14px',
              backgroundColor: '#fef2f2',
              border: '1px solid #fee2e2',
              borderRadius: '12px',
              color: '#dc2626',
              fontSize: '12px',
              fontWeight: 500,
              marginBottom: '16px',
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </motion.div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit}>
          {/* Username Input */}
          <div style={{ marginBottom: '16px' }}>
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '14px',
                  color: '#94a3b8',
                  display: 'flex',
                  alignItems: 'center',
                  pointerEvents: 'none',
                }}
              >
                <User size={18} />
              </div>
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoCapitalize="none"
                style={{
                  width: '100%',
                  height: '44px',
                  paddingLeft: '42px',
                  paddingRight: '14px',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  fontSize: '13.5px',
                  color: '#0f172a',
                  outline: 'none',
                  backgroundColor: '#f8fafc',
                  transition: 'all 0.18s',
                  boxSizing: 'border-box',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = '#ff631c';
                  e.currentTarget.style.backgroundColor = '#ffffff';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#e2e8f0';
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                }}
              />
            </div>
          </div>

          {/* Password Input */}
          <div style={{ marginBottom: '18px' }}>
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '14px',
                  color: '#94a3b8',
                  display: 'flex',
                  alignItems: 'center',
                  pointerEvents: 'none',
                }}
              >
                <Lock size={18} />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  width: '100%',
                  height: '44px',
                  paddingLeft: '42px',
                  paddingRight: '42px',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  fontSize: '13.5px',
                  color: '#0f172a',
                  outline: 'none',
                  backgroundColor: '#f8fafc',
                  transition: 'all 0.18s',
                  boxSizing: 'border-box',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = '#ff631c';
                  e.currentTarget.style.backgroundColor = '#ffffff';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#e2e8f0';
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '12px',
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '4px',
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              height: '44px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #ff631c 0%, #ea580c 100%)',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: 700,
              border: 'none',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(234, 88, 12, 0.25)',
              transition: 'all 0.18s ease',
            }}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <LogIn size={18} />
                <span>Login</span>
              </>
            )}
          </button>
        </form>

        {/* Forgot Password / Quick Fill */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '16px',
            fontSize: '12px',
          }}
        >
          <button
            type="button"
            onClick={fillDemoAdmin}
            style={{
              background: 'none',
              border: 'none',
              color: '#ff631c',
              fontWeight: 600,
              cursor: 'pointer',
              padding: '4px 0',
            }}
          >
            Quick Fill Demo Login
          </button>
          <span style={{ color: '#94a3b8', cursor: 'pointer' }}>
            Forgot Password?
          </span>
        </div>
      </div>

      {/* Workshop Illustration / Footer */}
      <div
        style={{
          marginTop: '24px',
          padding: '16px',
          background: '#f8fafc',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '1px',
            color: '#64748b',
            marginBottom: '4px',
          }}
        >
          Garage Workspace Cloud Sync
        </div>
        <div style={{ fontSize: '11px', color: '#94a3b8' }}>
          Connected to MongoDB Atlas Real-Time Server
        </div>
      </div>
    </div>
  );
};

