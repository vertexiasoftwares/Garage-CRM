import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, MoreHorizontal, CheckCircle2, ArrowRight, Loader2, Menu } from 'lucide-react';
import { invoicesApi } from '../../lib/api';

interface MobilePaymentProps {
  onBack: () => void;
  onProceedToRelease: (paymentData: any) => void;
  paymentDetails?: any;
  currency?: string;
  onOpenDrawer?: () => void;
}

export const MobilePayment: React.FC<MobilePaymentProps> = ({
  onBack,
  onProceedToRelease,
  paymentDetails,
  currency = 'QAR',
  onOpenDrawer,
}) => {
  const invoiceNo = paymentDetails?.invoiceId || 'INV-00145';
  const totalAmount = Number(paymentDetails?.totalAmount) || 1900.0;

  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Card' | 'Bank Transfer'>('Cash');
  const [amountReceived, setAmountReceived] = useState(totalAmount.toString());
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isRecorded] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleNext = async () => {
    try {
      setLoading(true);
      const targetInvId = paymentDetails?.id || paymentDetails?._id || invoiceNo;
      await invoicesApi.markPaid(targetInvId, paymentMethod).catch(() => {});

      window.dispatchEvent(new CustomEvent('garage_invoices_updated'));
      window.dispatchEvent(new Event('storage'));

      onProceedToRelease({
        invoiceId: invoiceNo,
        amount: amountReceived,
        method: paymentMethod,
        date: paymentDate,
        woNumber: paymentDetails?.woNumber || 'WO-00013',
        customer: paymentDetails?.customer,
        vehicle: paymentDetails?.vehicle,
      });
    } catch (err) {
      console.warn('Mark paid API failed:', err);
      onProceedToRelease({
        invoiceId: invoiceNo,
        amount: amountReceived,
        method: paymentMethod,
        date: paymentDate,
        woNumber: paymentDetails?.woNumber || 'WO-00013',
        customer: paymentDetails?.customer,
        vehicle: paymentDetails?.vehicle,
      });
    } finally {
      setLoading(false);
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
          Payment
        </span>

        <button className="mobile-back-btn">
          <MoreHorizontal size={18} />
        </button>
      </div>

      {/* Content */}
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
        {/* Invoice Summary Row */}
        <div
          className="mobile-card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '16px',
          }}
        >
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>Invoice No.</div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{invoiceNo}</div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>Total Amount</div>
            <div style={{ fontSize: '16px', fontWeight: 900, color: '#0f172a' }}>
              {currency} {totalAmount.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Payment Form Card */}
        <div className="mobile-card" style={{ padding: '18px 16px' }}>
          {/* Payment Method */}
          <div className="mobile-input-group">
            <label className="mobile-input-label">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as any)}
              className="mobile-input-box"
              style={{ appearance: 'auto' }}
            >
              <option value="Cash">Cash</option>
              <option value="Card">Debit / Credit Card (POS)</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>

          {/* Amount Received */}
          <div className="mobile-input-group">
            <label className="mobile-input-label">Amount Received ({currency})</label>
            <input
              type="number"
              value={amountReceived}
              onChange={(e) => setAmountReceived(e.target.value)}
              className="mobile-input-box"
            />
          </div>

          {/* Payment Date */}
          <div className="mobile-input-group" style={{ marginBottom: 0 }}>
            <label className="mobile-input-label">Payment Date</label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="mobile-input-box"
            />
          </div>
        </div>

        {/* Green Payment Recorded Successfully Banner */}
        {isRecorded && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              color: '#065f46',
            }}
          >
            <div
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '50%',
                backgroundColor: '#10b981',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CheckCircle2 size={16} />
            </div>
            <span style={{ fontSize: '14px', fontWeight: 700 }}>
              Payment Recorded Successfully!
            </span>
          </motion.div>
        )}
      </div>

      {/* Bottom Next Button */}
      <div style={{ padding: '0 16px' }}>
        <button
          onClick={handleNext}
          disabled={loading}
          className="mobile-btn-primary"
        >
          {loading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span>Processing...</span>
            </>
          ) : (
            <>
              <span>Next</span>
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
