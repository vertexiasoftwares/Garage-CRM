import React, { useState } from 'react';
import { ChevronLeft, Share2, Download, CreditCard, ArrowRight, Menu, ShieldCheck } from 'lucide-react';
import { MobileDocumentModal } from './MobileDocumentModal';

interface MobileInvoiceProps {
  onBack: () => void;
  onProceedToPayment: (invoiceData: any) => void;
  onProceedToRelease?: (releaseData: any) => void;
  invoiceData?: any;
  currency?: string;
  onOpenDrawer?: () => void;
}

export const MobileInvoice: React.FC<MobileInvoiceProps> = ({
  onBack,
  onProceedToPayment,
  onProceedToRelease,
  invoiceData,
  currency = 'QAR',
  onOpenDrawer,
}) => {
  const invoiceNo = invoiceData?.invoiceId || 'INV-00145';
  const status = invoiceData?.status || 'Paid';
  const date = invoiceData?.date || '14/04/2025';
  const customer = invoiceData?.customerName || invoiceData?.customer || 'Ali Hassan';
  const vehicle = invoiceData?.vehicle || 'Toyota Land Cruiser';

  const items = invoiceData?.items || [
    { desc: 'Brake Pads (Front)', qty: 1, unit: 400.0, total: 400.0 },
    { desc: 'AC Compressor', qty: 1, unit: 1400.0, total: 1400.0 },
    { desc: 'AC Filter', qty: 1, unit: 100.0, total: 100.0 },
  ];

  const total = items.reduce((sum: number, item: any) => sum + (Number(item.total) || 0), 0);
  const [showDocModal, setShowDocModal] = useState(false);

  const handleDownloadPdf = () => {
    setShowDocModal(true);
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

        <span style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
          Invoice
        </span>

        <button
          onClick={() => {
            if (navigator.share) {
              navigator.share({ title: `Invoice ${invoiceNo}`, text: `Invoice for ${customer} - ${vehicle}` }).catch(() => {});
            } else {
              alert(`Sharing Invoice ${invoiceNo}`);
            }
          }}
          className="mobile-back-btn"
        >
          <Share2 size={16} />
        </button>
      </div>

      {/* Content */}
      <div className="mobile-doc-content-wrapper" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
        {/* Invoice Header Card */}
        <div className="mobile-card mobile-printable-sheet" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>Invoice No.</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{invoiceNo}</div>
            </div>
            <span
              className={`mobile-badge ${status.toLowerCase() === 'paid' ? 'green' : 'orange'}`}
              style={{ fontSize: '12px', padding: '5px 12px' }}
            >
              {status}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              paddingTop: '10px',
              borderTop: '1px solid #f1f5f9',
              fontSize: '12px',
            }}
          >
            <div>
              <span style={{ color: '#64748b' }}>Date: </span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{date}</span>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Customer: </span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{customer}</span>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Vehicle: </span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{vehicle}</span>
            </div>
          </div>
        </div>

        {/* Itemized Table Card matching image */}
        <div className="mobile-card mobile-printable-sheet" style={{ padding: '16px' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
              <thead>
                <tr style={{ color: '#64748b', borderBottom: '1.5px solid #f1f5f9', textAlign: 'left' }}>
                  <th style={{ padding: '6px 4px' }}>Description</th>
                  <th style={{ padding: '6px 4px', textAlign: 'center' }}>Qty</th>
                  <th style={{ padding: '6px 4px', textAlign: 'right' }}>Unit Price</th>
                  <th style={{ padding: '6px 4px', textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it: any, idx: number) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td style={{ padding: '8px 4px', fontWeight: 600, color: '#0f172a' }}>{it.desc}</td>
                    <td style={{ padding: '8px 4px', textAlign: 'center', color: '#475569' }}>{it.qty}</td>
                    <td style={{ padding: '8px 4px', textAlign: 'right', color: '#475569' }}>
                      {Number(it.unit).toFixed(2)}
                    </td>
                    <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>
                      {Number(it.total).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '12px',
              paddingTop: '10px',
              borderTop: '1.5px dashed #e2e8f0',
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>Total</span>
            <span style={{ fontSize: '17px', fontWeight: 900, color: '#ea580c' }}>
              {currency} {total.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="no-print" style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <button onClick={handleDownloadPdf} className="mobile-btn-dark">
          <Download size={18} />
          <span>Download PDF Invoice</span>
        </button>

        {status.toLowerCase() !== 'paid' ? (
          /* Record Payment Button */
          <button
            onClick={() =>
              onProceedToPayment({
                invoiceId: invoiceNo,
                customer,
                vehicle,
                totalAmount: total,
              })
            }
            className="mobile-btn-primary"
            style={{ marginTop: '2px' }}
          >
            <CreditCard size={18} />
            <span>Record / Collect Payment</span>
            <ArrowRight size={18} />
          </button>
        ) : (
          /* If Already Paid, Allow Instant Gate Pass Generation */
          onProceedToRelease && (
            <button
              onClick={() =>
                onProceedToRelease({
                  invoiceId: invoiceNo,
                  woNumber: invoiceData?.workOrder || 'WO-00013',
                  customer,
                  vehicle,
                  date,
                })
              }
              className="mobile-btn-primary"
              style={{
                marginTop: '2px',
                backgroundColor: '#10b981',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
              }}
            >
              <ShieldCheck size={18} />
              <span>Generate / View Gate Pass</span>
              <ArrowRight size={18} />
            </button>
          )
        )}
      </div>

      {/* Official Full-Screen Document Viewer & PDF Download Modal */}
      <MobileDocumentModal
        isOpen={showDocModal}
        onClose={() => setShowDocModal(false)}
        type="invoice"
        data={{
          ...invoiceData,
          invoiceId: invoiceNo,
          customer,
          vehicle,
          date,
          status,
          items,
          total,
          amount: total,
        }}
        currency={currency}
      />
    </div>
  );
};
