import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, MoreHorizontal, Check, Download, Menu, ShieldCheck } from 'lucide-react';
import { workOrdersApi } from '../../lib/api';
import { MobileDocumentModal } from './MobileDocumentModal';

interface MobileCarReleaseProps {
  onBack: () => void;
  onFinish: () => void;
  releaseData?: any;
  onOpenDrawer?: () => void;
}

export const MobileCarRelease: React.FC<MobileCarReleaseProps> = ({
  onBack,
  onFinish,
  releaseData,
  onOpenDrawer,
}) => {
  const [releasing, setReleasing] = useState(false);
  const woNumber = releaseData?.woNumber || releaseData?.workOrderId || 'WO-00013';
  const customer = releaseData?.customer || releaseData?.customerName || 'Ali Hassan';
  const vehicle = releaseData?.vehicle || 'Toyota Land Cruiser';
  const plate = releaseData?.plate || releaseData?.plateNumber || 'QA-12345';
  const releaseDate = releaseData?.date || new Date().toLocaleDateString('en-GB');
  const releaseTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const [showDocModal, setShowDocModal] = useState(false);

  const handleDownloadPdf = () => {
    setShowDocModal(true);
  };

  const handleConfirmFinish = async () => {
    try {
      setReleasing(true);
      await workOrdersApi.update(woNumber, {
        status: 'Completed',
        vehicleReady: 'Yes - Released',
      }).catch(() => {});

      try {
        const LOCAL_KEY = 'garage_crm_work_orders_v1';
        const existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
        const updated = existing.map((o: any) =>
          (o.workOrderId === woNumber || o.id === woNumber)
            ? { ...o, status: 'Completed', vehicleReady: 'Yes - Released' }
            : o
        );
        localStorage.setItem(LOCAL_KEY, JSON.stringify(updated));
      } catch (_) {}

      window.dispatchEvent(new CustomEvent('garage_workorders_updated'));
      window.dispatchEvent(new Event('storage'));
      onFinish();
    } catch (err) {
      console.warn('Vehicle release error:', err);
      onFinish();
    } finally {
      setReleasing(false);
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
        className="mobile-header no-print"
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
          <button onClick={onBack} className="mobile-back-btn">
            <ChevronLeft size={20} />
          </button>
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
              <Menu size={20} strokeWidth={2.4} />
            </button>
          )}
        </div>

        <span style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
          Car Release
        </span>

        <button className="mobile-back-btn">
          <MoreHorizontal size={18} />
        </button>
      </div>

      {/* Main Release Content */}
      <div
        style={{
          padding: '24px 20px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          flex: 1,
        }}
      >
        {/* Animated Big Green Checkmark */}
        <motion.div
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', damping: 12, stiffness: 200 }}
          style={{
            width: '68px',
            height: '68px',
            borderRadius: '50%',
            backgroundColor: '#10b981',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: '0 4px 16px rgba(16, 185, 129, 0.25)',
            marginTop: '10px',
            marginBottom: '16px',
          }}
        >
          <Check size={36} strokeWidth={3} />
        </motion.div>

        {/* Title */}
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            fontSize: '20px',
            fontWeight: 800,
            color: '#0f172a',
            margin: '0 0 24px 0',
            textAlign: 'center',
          }}
        >
          Car Successfully Released!
        </motion.h2>

        {/* Gate Pass Summary Info Card matching image */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="mobile-card mobile-printable-sheet"
          style={{
            width: '100%',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b' }}>WO Number</span>
            <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>{woNumber}</span>
          </div>

          <div style={{ height: '1px', backgroundColor: '#f1f5f9' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b' }}>Customer</span>
            <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>{customer}</span>
          </div>

          <div style={{ height: '1px', backgroundColor: '#f1f5f9' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b' }}>Vehicle</span>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
              {vehicle} ({plate})
            </span>
          </div>

          <div style={{ height: '1px', backgroundColor: '#f1f5f9' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b' }}>Release Date & Time</span>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>
              {releaseDate} • {releaseTime}
            </span>
          </div>

          <div style={{ height: '1px', backgroundColor: '#f1f5f9' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b' }}>Exit Status</span>
            <span className="mobile-badge green" style={{ fontSize: '11px', padding: '3px 8px' }}>
              <ShieldCheck size={12} style={{ display: 'inline', marginRight: '3px' }} />
              Authorized for Exit
            </span>
          </div>
        </motion.div>
      </div>

      {/* Action Buttons */}
      <div className="no-print" style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <button onClick={handleDownloadPdf} className="mobile-btn-dark">
          <Download size={18} />
          <span>Download Gate Pass PDF</span>
        </button>

        <button
          onClick={handleConfirmFinish}
          disabled={releasing}
          className="mobile-btn-primary"
          style={{ marginTop: '4px' }}
        >
          <span>{releasing ? 'Releasing Vehicle...' : 'Confirm Release & Finish'}</span>
        </button>
      </div>

      {/* Official Full-Screen Document Viewer & PDF Download Modal */}
      <MobileDocumentModal
        isOpen={showDocModal}
        onClose={() => setShowDocModal(false)}
        type="gatepass"
        data={{
          ...releaseData,
          workOrderId: woNumber,
          customer,
          vehicle,
          plate,
          date: releaseDate,
          releaseTime,
        }}
      />
    </div>
  );
};
