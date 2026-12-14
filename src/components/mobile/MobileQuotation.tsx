import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  Share2,
  Check,
  X,
  ArrowRight,
  Menu,
  Download,
  User,
  Car,
  Receipt,
  Wrench,
} from 'lucide-react';
import { quotationsApi, workOrdersApi, invoicesApi } from '../../lib/api';
import { getNextInvoiceId, commitInvoiceId } from '../../lib/sequence';
import { downloadA4DocumentPdf, readStoredDocSettings, resolveDocumentTermsText } from '../../utils/documentPdf';
import CleanA4Footer from '../CleanA4Footer';

interface MobileQuotationProps {
  onBack: () => void;
  onProceedToRepair?: () => void;
  onNavigateToWorkOrder?: (wo?: any) => void;
  onNavigateToInvoice?: (inv?: any) => void;
  quotationData?: any;
  currency?: string;
  onOpenDrawer?: () => void;
}

export const MobileQuotation: React.FC<MobileQuotationProps> = ({
  onBack,
  onProceedToRepair,
  onNavigateToWorkOrder,
  onNavigateToInvoice,
  quotationData,
  currency = 'QAR',
  onOpenDrawer,
}) => {
  const [status, setStatus] = useState<string>(quotationData?.status || 'Pending Approval');
  const [loading, setLoading] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const quotationNo = quotationData?.quotationId || 'QT-00006';
  const woNumber = quotationData?.workOrderId || quotationData?.woNumber || 'WO-00006';
  const date = quotationData?.date || new Date().toISOString().split('T')[0];
  const validUntil = quotationData?.validUntil || (() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().split('T')[0];
  })();

  const settings = readStoredDocSettings();

  const customerName = quotationData?.customerName || quotationData?.customer || 'Ali Hassan';
  const customerPhone = quotationData?.phone || '+974 5512 3456';
  const customerEmail = quotationData?.email || 'customer@domain.qa';
  const customerAddress = quotationData?.address || 'Doha, Qatar';

  const vehicleName = quotationData?.vehicle || 'Toyota Land Cruiser';
  const plateNumber = quotationData?.plateNumber || 'QA-12345';
  const vehicleYear = quotationData?.year || '2024';
  const vehicleColor = quotationData?.color || 'White';
  const chassisNo = quotationData?.chassisNumber || '17-Digit Chassis VIN';
  const mileage = quotationData?.mileage || '45,000 KM';
  const advisor = quotationData?.advisor || 'Sheikh Ahmed';
  const complaints = quotationData?.complaints || 'AC not cooling properly, brake pedal vibration & front pad wear';

  const parts = quotationData?.parts || [
    { id: 1, desc: 'Brake Pads (Front OEM)', qty: 1, unit: 400.0, total: 400.0 },
    { id: 2, desc: 'AC Compressor Assembly', qty: 1, unit: 1400.0, total: 1400.0 },
    { id: 3, desc: 'OEM AC Cabin Filter', qty: 1, unit: 100.0, total: 100.0 },
  ];

  const labour = quotationData?.labour || [
    { id: 1, desc: 'AC System Service & Gas Refill', mechanic: 'Mohammad', total: 300.0 },
  ];

  const totalParts = parts.reduce((sum: number, p: any) => sum + (Number(p.total) || 0), 0);
  const totalLabour = labour.reduce((sum: number, l: any) => sum + (Number(l.total) || 0), 0);
  const grandTotal = totalParts + totalLabour;

  const handleApprove = async () => {
    try {
      setLoading(true);
      const qId = quotationData?.quotationId || quotationData?.id || quotationNo;
      const targetWoId = woNumber || quotationData?.workOrderId;

      // 1. Approve in backend API
      if (quotationData?.id || quotationData?._id || qId) {
        await quotationsApi.approve(quotationData?.id || quotationData?._id || qId).catch(() => {});
      }

      // 2. Update Quotation status in localStorage
      try {
        const LOCAL_KEY = 'garage_crm_quotations_v1';
        const existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
        const updated = existing.map((q: any) =>
          (q.quotationId === qId || q.id === qId) ? { ...q, status: 'Approved' } : q
        );
        localStorage.setItem(LOCAL_KEY, JSON.stringify(updated));
      } catch (_) {}

      // 3. Update Work Order status to 'In Progress' in backend and localStorage
      if (targetWoId) {
        await workOrdersApi.update(targetWoId, {
          status: 'In Progress',
          total: grandTotal,
          subtotal: grandTotal,
        }).catch(async () => {
          // If not existing, create it
          await workOrdersApi.create({
            workOrderId: targetWoId,
            customer: customerName,
            customerPhone,
            vehicle: vehicleName,
            plate: plateNumber,
            year: vehicleYear,
            service: 'Approved Quotation Repair',
            status: 'In Progress',
            total: grandTotal,
            subtotal: grandTotal,
            advisor,
            mechanic: labour[0]?.mechanic || 'Mohammad',
            notes: complaints,
          }).catch(() => {});
        });

        try {
          const LOCAL_ORDERS = 'garage_crm_work_orders_v1';
          const existingOrders = JSON.parse(localStorage.getItem(LOCAL_ORDERS) || '[]');
          const updatedOrders = existingOrders.map((o: any) =>
            (o.workOrderId === targetWoId || o.id === targetWoId) ? { ...o, status: 'In Progress' } : o
          );
          localStorage.setItem(LOCAL_ORDERS, JSON.stringify(updatedOrders));
        } catch (_) {}
      }

      // 4. Auto-create or ensure Invoice exists in MongoDB Atlas & localStorage
      try {
        const nextInvId = getNextInvoiceId();
        const invoicePayload = {
          invoiceId: nextInvId,
          customer: customerName,
          phone: customerPhone,
          vehicle: vehicleName,
          plate: plateNumber,
          year: vehicleYear,
          workOrder: targetWoId,
          service: 'Approved Quotation Repair',
          amount: grandTotal,
          total: grandTotal,
          status: 'Pending',
          advisor,
          items: [
            ...parts.map((p: any) => ({ name: p.desc, quantity: Number(p.qty) || 1, unitPrice: Number(p.unit) || 0 })),
            ...labour.map((l: any) => ({ name: l.desc, quantity: 1, unitPrice: Number(l.total) || 0 })),
          ],
          date: new Date().toLocaleDateString('en-GB'),
          dueDate: new Date().toLocaleDateString('en-GB'),
        };
        await invoicesApi.create(invoicePayload).catch(() => {});
        commitInvoiceId(nextInvId);
      } catch (err) {
        console.warn('Auto invoice creation sync error:', err);
      }

      // 5. Fire cross-component CRM sync events
      window.dispatchEvent(new CustomEvent('garage_quotations_updated'));
      window.dispatchEvent(new CustomEvent('garage_workorders_updated'));
      window.dispatchEvent(new CustomEvent('garage_invoices_updated'));
      window.dispatchEvent(new Event('storage'));

      setStatus('Approved');
      setSuccessToast(`✓ Quotation approved! Work Order ${targetWoId} is now In Progress.`);
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err) {
      console.warn('Quotation approve API failed:', err);
      setStatus('Approved');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    try {
      setLoading(true);
      const qId = quotationData?.quotationId || quotationData?.id || quotationNo;
      const targetWoId = woNumber || quotationData?.workOrderId;

      if (quotationData?.id || quotationData?._id || qId) {
        await quotationsApi.reject(quotationData?.id || quotationData?._id || qId).catch(() => {});
      }

      try {
        const LOCAL_KEY = 'garage_crm_quotations_v1';
        const existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
        const updated = existing.map((q: any) =>
          (q.quotationId === qId || q.id === qId) ? { ...q, status: 'Rejected' } : q
        );
        localStorage.setItem(LOCAL_KEY, JSON.stringify(updated));
      } catch (_) {}

      if (targetWoId) {
        await workOrdersApi.update(targetWoId, { status: 'Cancelled' }).catch(() => {});
      }

      window.dispatchEvent(new CustomEvent('garage_quotations_updated'));
      window.dispatchEvent(new CustomEvent('garage_workorders_updated'));
      window.dispatchEvent(new Event('storage'));

      setStatus('Rejected');
      setSuccessToast('Quotation marked as Rejected.');
      setTimeout(() => setSuccessToast(null), 3000);
    } catch (err) {
      console.warn('Quotation reject API failed:', err);
      setStatus('Rejected');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = () => {
    const items = [
      ...parts.map((p: any) => ({
        description: p.desc || p.name || 'Part Item',
        qty: Number(p.qty) || 1,
        unitPrice: Number(p.unit) || 0,
        total: Number(p.total) || 0,
      })),
      ...labour.map((l: any) => ({
        description: l.desc || l.service || 'Labour Service',
        subtext: l.mechanic ? `Technician: ${l.mechanic}` : undefined,
        qty: 1,
        unitPrice: Number(l.total) || 0,
        total: Number(l.total) || 0,
      })),
    ];

    downloadA4DocumentPdf({
      type: 'quotation',
      documentNumber: quotationNo,
      date,
      validUntilOrDueDate: validUntil,
      validUntilLabel: 'Valid Until',
      workOrderNumber: woNumber,
      status,
      currency,
      customer: {
        name: customerName,
        phone: customerPhone,
        email: customerEmail,
        address: customerAddress,
      },
      vehicle: {
        name: vehicleName,
        plate: plateNumber,
        year: vehicleYear,
        color: vehicleColor,
        vin: chassisNo,
        mileage,
      },
      advisor,
      scopeOrComplaint: complaints,
      items,
      subtotal: grandTotal,
      taxRate: 0,
      taxAmount: 0,
      total: grandTotal,
      terms: resolveDocumentTermsText('quotation', settings),
      docSettings: settings,
    });
  };

  return (
    <div
      className="mobile-screen-wrapper"
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100%',
        backgroundColor: '#f8fafc',
        paddingBottom: '28px',
      }}
    >
      {/* Top Header Bar */}
      <div
        className="mobile-header no-print"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 16px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #f1f5f9',
          position: 'sticky',
          top: 0,
          zIndex: 40,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button onClick={onBack} className="mobile-back-btn" title="Back">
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

        <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>
          Official Quotation
        </span>

        <button
          onClick={() => alert(`Quotation ${quotationNo} shared via WhatsApp`)}
          className="mobile-back-btn"
          title="Share"
        >
          <Share2 size={16} />
        </button>
      </div>

      {/* Toast Alert */}
      {successToast && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            margin: '12px 16px 0',
            padding: '10px 14px',
            backgroundColor: '#ecfdf5',
            border: '1px solid #a7f3d0',
            borderRadius: '10px',
            color: '#065f46',
            fontSize: '12.5px',
            fontWeight: 700,
            textAlign: 'center',
          }}
        >
          {successToast}
        </motion.div>
      )}

      {/* Official CRM Quotation Document Container */}
      <div className="mobile-doc-content-wrapper" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
        {/* Document Sheet (Styled exactly like Desktop CRM Printable Quotation Slip) */}
        <div
          className="mobile-card mobile-printable-sheet"
          style={{
            padding: '18px 16px',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          {/* Workshop Header & Logo */}
          <div
            className="mobile-doc-header"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: '12px',
              borderBottom: '1.5px solid #f1f5f9',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <img
                src="/Garage-crm-logo-light.png"
                alt="Garage Workspace"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/garage-workspace-logo.png';
                }}
                style={{ height: '36px', maxWidth: '48px', objectFit: 'contain' }}
              />
              <div>
                <div style={{ fontSize: '14px', fontWeight: 900, color: '#0f172a', letterSpacing: '0.04em' }}>
                  GARAGE WORKSPACE
                </div>
                <div style={{ fontSize: '9.5px', color: '#ea580c', fontWeight: 600, textTransform: 'uppercase' }}>
                  Automotive Care & Diagnostics
                </div>
                <div style={{ fontSize: '9px', color: '#64748b' }}>
                  CR: CR-98412-QA • Tel: +974 4455 6677
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: '#eff6ff',
                  color: '#1d4ed8',
                  border: '1px solid #bfdbfe',
                  fontSize: '9.5px',
                  fontWeight: 800,
                  padding: '3px 7px',
                  borderRadius: '6px',
                  textTransform: 'uppercase',
                }}
              >
                PRICE QUOTATION
              </span>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', marginTop: '3px' }}>
                {quotationNo}
              </div>
            </div>
          </div>

          {/* Quotation Meta & Status */}
          <div
            className="mobile-doc-meta"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px',
              padding: '10px 12px',
              backgroundColor: '#f8fafc',
              borderRadius: '10px',
              fontSize: '11.5px',
            }}
          >
            <div>
              <span style={{ color: '#64748b' }}>Work Order: </span>
              <strong style={{ color: '#0f172a' }}>{woNumber}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Status: </span>
              <span
                className={`mobile-badge ${
                  status === 'Approved' ? 'green' : status === 'Rejected' ? 'red' : 'orange'
                }`}
                style={{ fontSize: '11px', padding: '2px 8px' }}
              >
                {status}
              </span>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Date: </span>
              <strong style={{ color: '#0f172a' }}>{date}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Valid Until: </span>
              <strong style={{ color: '#0f172a' }}>{validUntil}</strong>
            </div>
          </div>

          {/* Customer & Vehicle Details 2-Column */}
          <div
            className="mobile-doc-info-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '10px',
              padding: '10px 12px',
              border: '1px solid #f1f5f9',
              borderRadius: '10px',
              fontSize: '11.5px',
            }}
          >
            {/* Customer Details */}
            <div>
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <User size={12} color="#ff631c" />
                <span>Customer</span>
              </div>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>{customerName}</div>
              <div style={{ color: '#64748b' }}>{customerPhone}</div>
              {customerEmail && <div style={{ color: '#64748b', fontSize: '10px' }}>{customerEmail}</div>}
              {customerAddress && <div style={{ color: '#94a3b8', fontSize: '10px' }}>{customerAddress}</div>}
              <div style={{ color: '#ea580c', fontSize: '10.5px', marginTop: '2px' }}>Advisor: {advisor}</div>
            </div>

            {/* Vehicle Details */}
            <div>
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Car size={12} color="#ff631c" />
                <span>Vehicle</span>
              </div>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>{vehicleName}</div>
              <div style={{ color: '#64748b' }}>Plate: {plateNumber} ({vehicleYear})</div>
              {vehicleColor && <div style={{ color: '#64748b', fontSize: '10px' }}>Color: {vehicleColor}</div>}
              {chassisNo && <div style={{ color: '#94a3b8', fontSize: '9.5px' }}>VIN: {chassisNo}</div>}
              <div style={{ color: '#64748b', fontSize: '10.5px' }}>ODO: {mileage}</div>
            </div>
          </div>

          {/* Reported Complaints */}
          {complaints && (
            <div
              className="mobile-doc-complaints"
              style={{
                padding: '8px 12px',
                backgroundColor: '#fffbeb',
                border: '1px solid #fef3c7',
                borderRadius: '8px',
                fontSize: '11.5px',
              }}
            >
              <strong style={{ color: '#92400e' }}>Customer Complaints & Scope: </strong>
              <span style={{ color: '#78350f' }}>{complaints}</span>
            </div>
          )}

          {/* Table 1: Spare Parts Itemized Table */}
          <div className="mobile-doc-parts">
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 800,
                color: '#0f172a',
                marginBottom: '6px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>Spare Parts ({parts.length})</span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', color: '#475569', textAlign: 'left' }}>
                    <th style={{ padding: '6px 6px', width: '20px' }}>#</th>
                    <th style={{ padding: '6px 6px' }}>Part Description</th>
                    <th style={{ padding: '6px 6px', textAlign: 'center', width: '35px' }}>Qty</th>
                    <th style={{ padding: '6px 6px', textAlign: 'right', width: '55px' }}>Unit</th>
                    <th style={{ padding: '6px 6px', textAlign: 'right', width: '65px' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {parts.map((p: any, idx: number) => (
                    <tr key={p.id || idx} style={{ borderBottom: '1px solid #f8fafc' }}>
                      <td style={{ padding: '7px 6px', color: '#94a3b8' }}>{idx + 1}</td>
                      <td style={{ padding: '7px 6px', fontWeight: 600, color: '#0f172a' }}>{p.desc}</td>
                      <td style={{ padding: '7px 6px', textAlign: 'center', color: '#475569' }}>{p.qty}</td>
                      <td style={{ padding: '7px 6px', textAlign: 'right', color: '#64748b' }}>
                        {Number(p.unit).toFixed(2)}
                      </td>
                      <td style={{ padding: '7px 6px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                        {Number(p.total).toFixed(2)}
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
                padding: '6px 6px 0',
                fontSize: '11.5px',
                borderTop: '1px dashed #e2e8f0',
                marginTop: '4px',
              }}
            >
              <span style={{ color: '#64748b' }}>Total Spare Parts</span>
              <strong style={{ color: '#0f172a' }}>{currency} {totalParts.toFixed(2)}</strong>
            </div>
          </div>

          {/* Table 2: Labour & Mechanic Services Table */}
          <div className="mobile-doc-labour">
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 800,
                color: '#0f172a',
                marginBottom: '6px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>Labour & Workshop Services ({labour.length})</span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', color: '#475569', textAlign: 'left' }}>
                    <th style={{ padding: '6px 6px', width: '20px' }}>#</th>
                    <th style={{ padding: '6px 6px' }}>Service / Repair</th>
                    <th style={{ padding: '6px 6px', textAlign: 'left' }}>Mechanic</th>
                    <th style={{ padding: '6px 6px', textAlign: 'right', width: '65px' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {labour.map((l: any, idx: number) => (
                    <tr key={l.id || idx} style={{ borderBottom: '1px solid #f8fafc' }}>
                      <td style={{ padding: '7px 6px', color: '#94a3b8' }}>{idx + 1}</td>
                      <td style={{ padding: '7px 6px', fontWeight: 600, color: '#0f172a' }}>{l.desc}</td>
                      <td style={{ padding: '7px 6px', color: '#2563eb', fontWeight: 500 }}>
                        {l.mechanic || 'Staff'}
                      </td>
                      <td style={{ padding: '7px 6px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                        {Number(l.total).toFixed(2)}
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
                padding: '6px 6px 0',
                fontSize: '11.5px',
                borderTop: '1px dashed #e2e8f0',
                marginTop: '4px',
              }}
            >
              <span style={{ color: '#64748b' }}>Total Labour Charges</span>
              <strong style={{ color: '#0f172a' }}>{currency} {totalLabour.toFixed(2)}</strong>
            </div>
          </div>

          {/* Official Totals Summary */}
          <div
            className="mobile-doc-totals"
            style={{
              backgroundColor: '#fff7ed',
              border: '1.5px solid #fed7aa',
              borderRadius: '12px',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              fontSize: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b' }}>
              <span>Subtotal (Parts & Labour):</span>
              <span>{currency} {grandTotal.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b' }}>
              <span>Tax / VAT (0%):</span>
              <span>{currency} 0.00</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '6px',
                borderTop: '1px solid #fed7aa',
                fontSize: '16px',
                fontWeight: 900,
                color: '#ea580c',
              }}
            >
              <span>Quotation Grand Total:</span>
              <span>{currency} {grandTotal.toFixed(2)}</span>
            </div>
          </div>

          {/* Terms & Warranty Clause (From Settings) */}
          {resolveDocumentTermsText('quotation', settings) && (
            <div className="mobile-doc-terms" style={{ fontSize: '10.5px', color: '#475569', lineHeight: 1.45, borderTop: '1px solid #f1f5f9', paddingTop: '8px', whiteSpace: 'pre-line' }}>
              <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '3px' }}>Terms &amp; Conditions</div>
              <div>{resolveDocumentTermsText('quotation', settings)}</div>
            </div>
          )}

          <CleanA4Footer
            variant="mobile-preview"
            docSettings={settings}
            documentTitle="Quotation"
            documentNumber={quotationNo}
          />
        </div>

        {/* Action Controls */}
        <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {/* Approve / Reject Buttons (when Pending Approval) */}
          {status !== 'Approved' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <button
                onClick={handleApprove}
                disabled={loading}
                style={{
                  backgroundColor: '#10b981',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '13px',
                  fontSize: '14px',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  boxShadow: '0 3px 10px rgba(16, 185, 129, 0.25)',
                }}
              >
                <Check size={18} />
                <span>Approve</span>
              </button>

              <button
                onClick={handleReject}
                disabled={loading}
                style={{
                  backgroundColor: '#ef4444',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '13px',
                  fontSize: '14px',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  boxShadow: '0 3px 10px rgba(239, 68, 68, 0.25)',
                }}
              >
                <X size={18} />
                <span>Reject</span>
              </button>
            </div>
          ) : (
            /* Once Approved, show Work Order, Invoice, and Repair shortcuts */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {onNavigateToWorkOrder && (
                <button
                  onClick={() =>
                    onNavigateToWorkOrder({
                      id: woNumber,
                      workOrderId: woNumber,
                      customer: customerName,
                      vehicle: vehicleName,
                      plate: plateNumber,
                      status: 'In Progress',
                      total: grandTotal,
                      advisor,
                      complaints,
                      parts,
                      labour,
                    })
                  }
                  className="mobile-btn-primary"
                  style={{
                    padding: '13px',
                    fontSize: '14px',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  <Wrench size={18} />
                  <span>Open Active Work Order</span>
                  <ArrowRight size={18} />
                </button>
              )}

              {onNavigateToInvoice && (
                <button
                  onClick={() =>
                    onNavigateToInvoice({
                      workOrder: woNumber,
                      customer: customerName,
                      vehicle: vehicleName,
                      amount: grandTotal,
                      items: [
                        ...parts.map((p: any) => ({ desc: p.desc, qty: p.qty, unit: p.unit, total: p.total })),
                        ...labour.map((l: any) => ({ desc: l.desc, qty: 1, unit: l.total, total: l.total })),
                      ],
                    })
                  }
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    border: '1.5px solid #10b981',
                    backgroundColor: '#ecfdf5',
                    color: '#065f46',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                  }}
                >
                  <Receipt size={17} />
                  <span>View / Download Invoice</span>
                </button>
              )}

              {onProceedToRepair && (
                <button
                  onClick={onProceedToRepair}
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontSize: '13px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                  }}
                >
                  <span>Mark Repair Done</span>
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          )}

          {/* Download Quotation PDF */}
          <button
            onClick={handleDownloadPdf}
            className="mobile-btn-dark"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px',
              fontSize: '13px',
            }}
          >
            <Download size={16} />
            <span>Download Quotation PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default MobileQuotation;
