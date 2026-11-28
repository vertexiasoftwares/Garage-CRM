import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight } from 'lucide-react';

interface MobileSplashProps {
  onContinue: () => void;
  logoUrl?: string;
  autoAdvance?: boolean;
}

export const MobileSplash: React.FC<MobileSplashProps> = ({
  onContinue,
  logoUrl = '/Garage-crm-logo-light.png',
  autoAdvance = true,
}) => {
  useEffect(() => {
    if (autoAdvance) {
      const timer = setTimeout(() => {
        onContinue();
      }, 2600);
      return () => clearTimeout(timer);
    }
  }, [autoAdvance, onContinue]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: '100%',
        background: 'radial-gradient(circle at 50% 20%, #1e293b 0%, #090d16 80%, #030712 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '30px 24px 40px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        color: '#ffffff',
      }}
    >
      {/* Background Ambience Glow */}
      <div
        style={{
          position: 'absolute',
          top: '-10%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '320px',
          height: '320px',
          background: 'radial-gradient(circle, rgba(255, 99, 28, 0.22) 0%, rgba(255, 99, 28, 0) 70%)',
          filter: 'blur(40px)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Branding Section */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          marginTop: '20px',
          zIndex: 2,
        }}
      >
        <div
          style={{
            width: '210px',
            height: '70px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '10px',
          }}
        >
          <img
            src={logoUrl}
            alt="Garage CRM Logo"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/garage-workspace-logo.png';
            }}
            style={{
              maxHeight: '62px',
              maxWidth: '100%',
              objectFit: 'contain',
              filter: 'drop-shadow(0 4px 12px rgba(255, 99, 28, 0.25))',
            }}
          />
        </div>
      </motion.div>

      {/* Center Hero Artwork & Tagline */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, delay: 0.2, ease: 'easeOut' }}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          zIndex: 2,
          margin: 'auto 0',
        }}
      >
        {/* Supercar Stylized Graphic */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: '310px',
            height: '190px',
            borderRadius: '24px',
            background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.9) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.15)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            overflow: 'hidden',
          }}
        >
          {/* Subtle Orange Light Beam */}
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: '3px',
              background: 'linear-gradient(90deg, transparent, #ff631c, #ea580c, transparent)',
              boxShadow: '0 0 15px #ff631c',
            }}
          />

          <motion.div
            animate={{
              y: [0, -4, 0],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, rgba(255, 99, 28, 0.2) 0%, rgba(234, 88, 12, 0.05) 100%)',
                border: '1.5px solid rgba(255, 99, 28, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ff631c',
              }}
            >
              <Sparkles size={32} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '12px', letterSpacing: '2px', textTransform: 'uppercase', color: '#94a3b8', fontWeight: 600 }}>
                Next-Gen Garage Suite
              </div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', marginTop: '2px' }}>
                Workshop On The Go
              </div>
            </div>
          </motion.div>
        </div>

        {/* Big Tagline matching image */}
        <div style={{ marginTop: '26px' }}>
          <h2
            style={{
              fontSize: '24px',
              fontWeight: 800,
              fontStyle: 'italic',
              background: 'linear-gradient(135deg, #ffffff 0%, #ff8c42 50%, #ff631c 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              margin: '0 0 6px 0',
              letterSpacing: '-0.3px',
            }}
          >
            Work Smarter
          </h2>
          <h2
            style={{
              fontSize: '26px',
              fontWeight: 900,
              fontStyle: 'italic',
              color: '#ff631c',
              margin: 0,
              letterSpacing: '-0.3px',
              textShadow: '0 4px 20px rgba(255, 99, 28, 0.45)',
            }}
          >
            Grow Bigger
          </h2>
          <p
            style={{
              fontSize: '13px',
              color: '#94a3b8',
              margin: '10px auto 0',
              maxWidth: '240px',
              lineHeight: 1.4,
            }}
          >
            Manage your garage, work orders, quotations & invoices anytime, anywhere.
          </p>
        </div>
      </motion.div>

      {/* Bottom Loading / Action Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.4 }}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '16px',
          zIndex: 2,
        }}
      >
        {/* Animated Loading Dots Spinner */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              animate={{
                scale: [1, 1.4, 1],
                opacity: [0.4, 1, 0.4],
              }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
                delay: i * 0.2,
                ease: 'easeInOut',
              }}
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: '#ff631c',
                boxShadow: '0 0 10px #ff631c',
              }}
            />
          ))}
        </div>

        <button
          onClick={onContinue}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#cbd5e1',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            cursor: 'pointer',
            padding: '6px 12px',
          }}
        >
          <span>Tap to continue</span>
          <ArrowRight size={14} color="#ff631c" />
        </button>
      </motion.div>
    </div>
  );
};

