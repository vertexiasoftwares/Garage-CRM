import React, { useState } from 'react';
import { ChevronLeft, MoreHorizontal, ArrowRight, Car, Check, Menu } from 'lucide-react';
import { workOrdersApi } from '../../lib/api';

interface MobileRepairDoneProps {
  onBack: () => void;
  onProceedToInvoice: (jobData: any) => void;
  jobData?: any;
  onOpenDrawer?: () => void;
}

export const MobileRepairDone: React.FC<MobileRepairDoneProps> = ({
  onBack,
  onProceedToInvoice,
  jobData,
  onOpenDrawer,
}) => {
  const [workCompleted, setWorkCompleted] = useState(true);
  const [qualityPassed, setQualityPassed] = useState(true);
  const [readyForInvoice, setReadyForInvoice] = useState(true);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const woNumber = jobData?.workOrderId || 'WO-00013';
  const vehicle = jobData?.vehicle || 'Toyota Land Cruiser';

  const handleNext = async () => {
    try {
      setSaving(true);
      if (jobData?.id || jobData?._id) {
        await workOrdersApi.updateStatus(jobData.id || jobData._id, 'Completed');
      }
      onProceedToInvoice({
        ...jobData,
        workOrderId: woNumber,
        vehicle,
        notes,
      });
    } catch (err) {
      console.warn('Update status failed:', err);
      onProceedToInvoice({
        ...jobData,
        workOrderId: woNumber,
        vehicle,
        notes,
      });
    } finally {
      setSaving(false);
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
      {/* Top Bar */}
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
          Repair Done
        </span>

        <button className="mobile-back-btn">
          <MoreHorizontal size={18} />
        </button>
      </div>

      {/* Content */}
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
        {/* Vehicle Header Card matching image */}
        <div
          className="mobile-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            padding: '16px',
          }}
        >
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '16px',
              backgroundColor: '#fff7ed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ea580c',
              border: '1.5px solid #fed7aa',
              flexShrink: 0,
            }}
          >
            <Car size={26} />
          </div>

          <div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
              {woNumber}
            </div>
            <div style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
              {vehicle}
            </div>
          </div>
        </div>

        {/* Repair Details Checklist Card */}
        <div className="mobile-card" style={{ padding: '18px 16px' }}>
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>
            Repair Details
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Checklist Item 1 */}
            <div
              onClick={() => setWorkCompleted(!workCompleted)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: workCompleted ? '#ff631c' : '#ffffff',
                  border: workCompleted ? 'none' : '2px solid #cbd5e1',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: workCompleted ? '0 2px 6px rgba(255, 99, 28, 0.4)' : 'none',
                  transition: 'all 0.2s',
                }}
              >
                {workCompleted && <Check size={14} strokeWidth={3} />}
              </div>
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#1e293b' }}>
                Work Completed
              </span>
            </div>

            {/* Checklist Item 2 */}
            <div
              onClick={() => setQualityPassed(!qualityPassed)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: qualityPassed ? '#ff631c' : '#ffffff',
                  border: qualityPassed ? 'none' : '2px solid #cbd5e1',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: qualityPassed ? '0 2px 6px rgba(255, 99, 28, 0.4)' : 'none',
                  transition: 'all 0.2s',
                }}
              >
                {qualityPassed && <Check size={14} strokeWidth={3} />}
              </div>
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#1e293b' }}>
                Quality Check Passed
              </span>
            </div>

            {/* Checklist Item 3 */}
            <div
              onClick={() => setReadyForInvoice(!readyForInvoice)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: readyForInvoice ? '#ff631c' : '#ffffff',
                  border: readyForInvoice ? 'none' : '2px solid #cbd5e1',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: readyForInvoice ? '0 2px 6px rgba(255, 99, 28, 0.4)' : 'none',
                  transition: 'all 0.2s',
                }}
              >
                {readyForInvoice && <Check size={14} strokeWidth={3} />}
              </div>
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#1e293b' }}>
                Ready for Invoice
              </span>
            </div>
          </div>
        </div>

        {/* Garage Notes Card */}
        <div className="mobile-card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
            Garage Notes (Optional)
          </div>
          <textarea
            rows={4}
            placeholder="Add any notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '12px',
              border: '1.5px solid #e2e8f0',
              fontSize: '13px',
              fontFamily: 'inherit',
              outline: 'none',
              boxSizing: 'border-box',
              resize: 'none',
              backgroundColor: '#f8fafc',
            }}
          />
        </div>
      </div>

      {/* Bottom Next Button */}
      <div style={{ padding: '0 16px' }}>
        <button
          onClick={handleNext}
          disabled={saving}
          className="mobile-btn-primary"
        >
          <span>{saving ? 'Updating...' : 'Next'}</span>
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
};
