import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Download,
  Printer,
  CheckCircle2,
  Car,
  User,
  Wrench,
  ShieldCheck,
} from 'lucide-react';
import { downloadA4DocumentPdf, readStoredDocSettings, resolveDocumentTermsText } from '../../utils/documentPdf';
import CleanA4Footer from '../CleanA4Footer';

export type DocType = 'jobcard' | 'invoice' | 'quotation' | 'gatepass';

interface MobileDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: DocType;
  data: any;
  currency?: string;
  docSettings?: any;
}

export const MobileDocumentModal: React.FC<MobileDocumentModalProps> = ({
  isOpen,
  onClose,
  type,
  data,
  currency = 'QAR',
  docSettings,
}) => {
  if (!isOpen || !data) return null;

  const resolvedSettings = docSettings || readStoredDocSettings();
  const garageName = resolvedSettings?.garageName || 'Garage Workshop';
  const logoUrl = resolvedSettings?.logoUrl || '/Garage-crm-logo.png';
  const commercialReg = resolvedSettings?.crNumber || resolvedSettings?.commercialReg || '';
  const phone = resolvedSettings?.phone || '';
  const email = resolvedSettings?.email || '';
  const address = [resolvedSettings?.address, resolvedSettings?.city, resolvedSettings?.country].filter(Boolean).join(', ') || resolvedSettings?.facilitySubtitle || '';

  const woNumber = data?.workOrderId || data?.id || 'WO-00005';
  const cleanId = String(woNumber).replace(/^WO-?/, '');
  const invoiceNo = data?.invoiceId || `INV-${cleanId.padStart(5, '0')}`;
  const quotationNo = data?.quotationId || `QT-${cleanId.padStart(5, '0')}`;
  const gatePassNo = `GP-${cleanId.padStart(5, '0')}`;

  const customerName = data?.customer || data?.customerName || 'Customer';
  const customerPhone = data?.customerPhone || data?.phone || '+974 5512 3456';
  const vehicleName = data?.vehicle || 'Toyota Land Cruiser';
  const plateNumber = data?.plate || data?.plateNumber || 'QA-12345';
  const vehicleYear = data?.year || '2024';
  const advisor = data?.advisor || 'Sheikh Ahmed';
  const mechanic = data?.mechanic || 'Mohammad';
  const dateStr = data?.date || new Date().toLocaleDateString('en-GB');
  const complaints = data?.complaints || data?.detail || data?.notes || 'Customer reported vibration and AC cooling inspection';
  const technicianNotes = data?.technicianNotes || data?.notes || '';

  const parts = data?.parts || data?.externalParts || [
    { desc: 'OEM Front Brake Pads', name: 'OEM Front Brake Pads', qty: 1, unit: 400, total: 400, originalPrice: 400 },
    { desc: 'AC Cabin Filter', name: 'AC Cabin Filter', qty: 1, unit: 100, total: 100, originalPrice: 100 },
  ];

  const labour = data?.labour || data?.labourCharges || [
    { desc: 'Comprehensive Diagnostics & Brake Service', service: 'Comprehensive Diagnostics & Brake Service', mechanic, total: 350, amount: 350 },
  ];

  const totalParts = parts.reduce((sum: number, p: any) => sum + (Number(p.total ?? (p.originalPrice || 0) * (p.qty || 1)) || 0), 0);
  const totalLabour = labour.reduce((sum: number, l: any) => sum + (Number(l.total ?? l.amount) || 0), 0);
  const totalAmount = Number(data?.total ?? (totalParts + totalLabour)) || 850.0;

  const getDocTitle = () => {
    switch (type) {
      case 'jobcard':
        return {
          header: 'WORKSHOP JOB CARD',
          badge: 'JOB CARD / بطاقة عمل ورشة',
          number: `JC-${cleanId.padStart(5, '0')}`,
        };
      case 'invoice':
        return {
          header: 'TAX INVOICE',
          badge: 'TAX INVOICE / فاتورة ضريبية',
          number: invoiceNo,
        };
      case 'quotation':
        return {
          header: 'PRICE QUOTATION',
          badge: 'PRICE QUOTATION / عرض أسعار',
          number: quotationNo,
        };
      case 'gatepass':
        return {
          header: 'VEHICLE GATE PASS',
          badge: 'VEHICLE GATE PASS / تصريح خروج مركبة',
          number: gatePassNo,
        };
    }
  };

  const meta = getDocTitle();

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const items =
      type === 'gatepass'
        ? [
            {
              description: 'Work Order Service & Repairs Completed',
              subtext: `${data?.service || 'General Service / Repair'} - Quality inspected`,
              qty: 1,
              total: 0,
              statusText: 'VERIFIED & PASSED',
            },
            {
              description: 'Invoice & Accounting Clearance',
              subtext: `Total Amount: ${currency} ${totalAmount.toFixed(2)} · Billing cleared`,
              qty: 1,
              total: 0,
              statusText: 'CLEARED',
            },
            {
              description: 'Vehicle Key & Documents Handover',
              subtext: 'Authorized for release from workshop premises',
              qty: 1,
              total: 0,
              statusText: 'RELEASED',
            },
          ]
        : [
            ...parts.map((p: any) => {
              const qty = Number(p.qty ?? p.quantity) || 1;
              const tot = Number(p.total ?? (p.originalPrice || p.unit || 0) * qty) || 0;
              return {
                description: p.desc || p.name || 'Part Item',
                qty,
                unitPrice: qty > 0 ? tot / qty : tot,
                total: tot,
              };
            }),
            ...labour.map((l: any) => {
              const amt = Number(l.total ?? l.amount) || 0;
              return {
                description: l.desc || l.service || 'Labour Charge',
                subtext: l.mechanic || mechanic,
                qty: 1,
                unitPrice: amt,
                total: amt,
              };
            }),
          ];

    downloadA4DocumentPdf({
      type,
      documentNumber: meta.number,
      date: dateStr,
      workOrderNumber: woNumber,
      status: data?.status || (type === 'gatepass' ? 'Authorized for Exit' : 'Active'),
      currency,
      customer: {
        name: customerName,
        phone: customerPhone,
        address,
      },
      vehicle: {
        name: vehicleName,
        plate: plateNumber,
        year: vehicleYear,
      },
      advisor,
      mechanic,
      scopeOrComplaint: complaints,
      items,
      subtotal: totalAmount,
      taxRate: 0,
      taxAmount: 0,
      total: totalAmount,
      notes: type === 'jobcard' ? (technicianNotes || undefined) : undefined,
      terms: resolveDocumentTermsText(type, resolvedSettings),
      docSettings: resolvedSettings,
    });
  };

  return (
    <AnimatePresence>
      <div
        className="mobile-doc-modal-backdrop"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          backgroundColor: 'rgba(15, 23, 42, 0.75)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        {/* Modal Window Container */}
        <motion.div
          className="mobile-doc-modal-content"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 26, stiffness: 280 }}
          style={{
            width: '100%',
            maxWidth: '480px',
            height: '92vh',
            backgroundColor: '#f8fafc',
            borderTopLeftRadius: '24px',
            borderTopRightRadius: '24px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.3)',
          }}
        >
          {/* Top Navbar */}
          <div
            className="mobile-doc-modal-header no-print"
            style={{
              padding: '14px 18px',
              backgroundColor: '#ffffff',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                {meta.header}
              </span>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#ea580c',
                  backgroundColor: '#fff7ed',
                  padding: '2px 8px',
                  borderRadius: '6px',
                }}
              >
                {meta.number}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                onClick={handlePrint}
                className="mobile-back-btn"
                title="Print A4"
                style={{ color: '#0f172a' }}
              >
                <Printer size={18} />
              </button>
              <button
                onClick={handleDownloadPdf}
                className="mobile-back-btn"
                title="Download A4 PDF"
                style={{ color: '#0f172a' }}
              >
                <Download size={18} />
              </button>
              <button
                onClick={onClose}
                className="mobile-back-btn"
                title="Close"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Printable Document Sheet Scroll Area */}
          <div
            className="mobile-doc-modal-scroll"
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {/* Sheet Card */}
            <div
              className="printable-sheet mobile-printable-sheet"
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '18px 16px',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                fontSize: '11.5px',
                color: '#334155',
              }}
            >
              {/* Header: Logo, Workshop Info & Badge */}
              <div
                className="mobile-doc-header"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  paddingBottom: '12px',
                  borderBottom: '1.5px solid #f1f5f9',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <img
                    src={logoUrl}
                    alt={garageName}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/garage-workspace-logo.png';
                    }}
                    style={{ height: '38px', maxWidth: '48px', objectFit: 'contain' }}
                  />
                  <div>
                    <h2
                      style={{
                        margin: 0,
                        fontSize: '14px',
                        fontWeight: 900,
                        color: '#0f2942',
                        letterSpacing: '0.03em',
                      }}
                    >
                      {garageName}
                    </h2>
                    <div style={{ fontSize: '9.5px', color: '#ea580c', fontWeight: 600 }}>
                      Automotive Care & Diagnostics Center
                    </div>
                    <div style={{ fontSize: '9px', color: '#64748b' }}>
                      CR: {commercialReg} • Tel: {phone} • {email}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      backgroundColor: type === 'invoice' ? '#ecfdf5' : '#eff6ff',
                      color: type === 'invoice' ? '#047857' : '#1d4ed8',
                      border: `1px solid ${type === 'invoice' ? '#a7f3d0' : '#bfdbfe'}`,
                      fontSize: '9.5px',
                      fontWeight: 800,
                      padding: '3px 7px',
                      borderRadius: '6px',
                      textTransform: 'uppercase',
                    }}
                  >
                    {meta.badge}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', marginTop: '3px' }}>
                    {meta.number}
                  </div>
                  <div style={{ fontSize: '10px', color: '#64748b' }}>
                    Date: {dateStr}
                  </div>
                </div>
              </div>

              {/* Document Meta Row */}
              <div
                className="mobile-doc-meta"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '8px',
                  backgroundColor: '#f8fafc',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  fontSize: '11px',
                }}
              >
                <div>
                  <span style={{ color: '#64748b' }}>Work Order: </span>
                  <strong style={{ color: '#0f172a' }}>{woNumber}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Advisor: </span>
                  <strong style={{ color: '#0f172a' }}>{advisor}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Assigned Mechanic: </span>
                  <strong style={{ color: '#2563eb' }}>{mechanic}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Status: </span>
                  <strong style={{ color: '#10b981' }}>{data?.status || 'Active'}</strong>
                </div>
              </div>

              {/* Customer & Vehicle 2-Column Grid */}
              <div
                className="mobile-doc-info-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '10px',
                  padding: '10px 12px',
                  border: '1px solid #f1f5f9',
                  borderRadius: '10px',
                }}
              >
                {/* Customer */}
                <div>
                  <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <User size={12} color="#ff631c" />
                    <span>Customer Details</span>
                  </div>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{customerName}</div>
                  <div style={{ color: '#64748b' }}>{customerPhone}</div>
                  <div style={{ color: '#94a3b8', fontSize: '9.5px' }}>{address}</div>
                </div>

                {/* Vehicle */}
                <div>
                  <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Car size={12} color="#ff631c" />
                    <span>Vehicle Particulars</span>
                  </div>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{vehicleName}</div>
                  <div style={{ color: '#64748b' }}>Plate: <strong>{plateNumber}</strong> ({vehicleYear})</div>
                  <div style={{ color: '#94a3b8', fontSize: '9.5px' }}>Lead Tech: {mechanic}</div>
                </div>
              </div>

              {/* Reported Complaints / Scope */}
              {complaints && (
                <div
                  className="mobile-doc-complaints"
                  style={{
                    padding: '8px 12px',
                    backgroundColor: '#fffbeb',
                    border: '1px solid #fef3c7',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                >
                  <strong style={{ color: '#92400e' }}>Customer Complaints & Scope: </strong>
                  <span style={{ color: '#78350f' }}>{complaints}</span>
                </div>
              )}

              {/* JOB CARD SPECIFIC: Technician Checklist & Quality Signoff */}
              {type === 'jobcard' && (
                <div className="mobile-doc-checklist" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Wrench size={13} color="#ea580c" />
                    <span>Workshop Inspection & Diagnostics Checklist</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    {[
                      'Computer OBD-II Scan Completed',
                      'Brake Pads & Rotors Checked',
                      'Engine Oil & Fluid Levels OK',
                      'Suspension & Steering Inspected',
                      'Cooling System & AC Pressure Verified',
                      'Road Test & Quality Inspection Done',
                    ].map((item, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 8px',
                          backgroundColor: '#f8fafc',
                          borderRadius: '6px',
                          fontSize: '10px',
                          color: '#334155',
                        }}
                      >
                        <CheckCircle2 size={12} color="#10b981" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>

                  {technicianNotes && (
                    <div style={{ padding: '8px 10px', backgroundColor: '#f1f5f9', borderRadius: '6px', fontSize: '10.5px' }}>
                      <strong style={{ color: '#475569' }}>Technician Notes: </strong>
                      <span>{technicianNotes}</span>
                    </div>
                  )}
                </div>
              )}

              {/* INVOICE & QUOTATION SPECIFIC: Parts & Labour Itemized Tables */}
              {(type === 'invoice' || type === 'quotation') && (
                <div className="mobile-doc-items">
                  <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                    Itemized Parts & Services
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f1f5f9', color: '#475569', textAlign: 'left' }}>
                        <th style={{ padding: '6px 6px', width: '20px' }}>#</th>
                        <th style={{ padding: '6px 6px' }}>Description</th>
                        <th style={{ padding: '6px 6px', textAlign: 'center', width: '35px' }}>Qty</th>
                        <th style={{ padding: '6px 6px', textAlign: 'right', width: '70px' }}>Amount ({currency})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parts.map((p: any, idx: number) => {
                        const name = p.desc || p.name || 'Part Item';
                        const qty = p.qty || 1;
                        const tot = Number(p.total ?? (p.originalPrice || 0) * qty) || 0;
                        return (
                          <tr key={`p-${idx}`} style={{ borderBottom: '1px solid #f8fafc' }}>
                            <td style={{ padding: '6px 6px', color: '#94a3b8' }}>{idx + 1}</td>
                            <td style={{ padding: '6px 6px', fontWeight: 600, color: '#0f172a' }}>{name}</td>
                            <td style={{ padding: '6px 6px', textAlign: 'center', color: '#475569' }}>{qty}</td>
                            <td style={{ padding: '6px 6px', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>
                              {tot.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                      {labour.map((l: any, idx: number) => {
                        const desc = l.desc || l.service || 'Labour Charge';
                        const amt = Number(l.total ?? l.amount) || 0;
                        return (
                          <tr key={`l-${idx}`} style={{ borderBottom: '1px solid #f8fafc' }}>
                            <td style={{ padding: '6px 6px', color: '#94a3b8' }}>{parts.length + idx + 1}</td>
                            <td style={{ padding: '6px 6px', fontWeight: 600, color: '#0f172a' }}>
                              {desc} <span style={{ color: '#2563eb', fontWeight: 400 }}>({l.mechanic || mechanic})</span>
                            </td>
                            <td style={{ padding: '6px 6px', textAlign: 'center', color: '#475569' }}>1</td>
                            <td style={{ padding: '6px 6px', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>
                              {amt.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Totals Block */}
                  <div
                    className="mobile-doc-totals"
                    style={{
                      marginTop: '8px',
                      padding: '10px 12px',
                      backgroundColor: '#fff7ed',
                      border: '1px solid #fed7aa',
                      borderRadius: '8px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Subtotal: {currency} {totalAmount.toFixed(2)} • Tax: 0%</span>
                      <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>Total Payable</div>
                    </div>
                    <div style={{ fontSize: '17px', fontWeight: 900, color: '#ea580c' }}>
                      {currency} {totalAmount.toFixed(2)}
                    </div>
                  </div>
                </div>
              )}

              {/* GATE PASS SPECIFIC: Release Checklist */}
              {type === 'gatepass' && (
                <div
                  className="mobile-doc-gatepass"
                  style={{
                    padding: '12px',
                    backgroundColor: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#065f46', fontWeight: 800 }}>
                    <ShieldCheck size={16} />
                    <span>Gate Clearance & Security Authorization</span>
                  </div>
                  <div style={{ fontSize: '10.5px', color: '#047857' }}>
                    Vehicle has successfully passed all workshop quality checks and payment has been verified. The security gate is authorized to release this vehicle to the registered owner.
                  </div>
                </div>
              )}

              {/* Official Terms & Warranty Footer (From Settings) */}
              {resolveDocumentTermsText(type, docSettings) && (
                <div className="mobile-doc-terms" style={{ fontSize: '10px', color: '#475569', lineHeight: 1.45, borderTop: '1px solid #f1f5f9', paddingTop: '8px', whiteSpace: 'pre-line' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '3px' }}>
                    {type === 'gatepass' ? 'Gate Clearance Terms' : 'Terms & Conditions'}
                  </div>
                  <div>{resolveDocumentTermsText(type, docSettings)}</div>
                </div>
              )}

              {/* Dual Signature Lines */}
              <div
                className="mobile-doc-signatures"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '20px',
                  paddingTop: '16px',
                }}
              >
                <div style={{ textAlign: 'center' }}>
                  <div style={{ borderBottom: '1px solid #94a3b8', height: '24px', marginBottom: '4px' }} />
                  <span style={{ fontSize: '9.5px', color: '#64748b' }}>Lead Mechanic / Inspector</span>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ borderBottom: '1px solid #94a3b8', height: '24px', marginBottom: '4px' }} />
                  <span style={{ fontSize: '9.5px', color: '#64748b' }}>Customer Signature / Release</span>
                </div>
              </div>

              <CleanA4Footer
                variant="mobile-preview"
                docSettings={resolvedSettings}
                documentTitle={type === 'gatepass' ? 'Gate Pass' : type === 'quotation' ? 'Quotation' : type === 'jobcard' ? 'Job Card' : 'Invoice'}
                documentNumber={meta.number}
              />
            </div>
          </div>

          {/* Sticky Bottom Bar */}
          <div
            className="mobile-doc-modal-footer no-print"
            style={{
              padding: '12px 16px',
              backgroundColor: '#ffffff',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              gap: '10px',
              flexShrink: 0,
            }}
          >
            <button
              onClick={handleDownloadPdf}
              className="mobile-btn-primary"
              style={{
                flex: 1,
                padding: '13px',
                fontSize: '14px',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <Download size={18} />
              <span>Download {meta.header} PDF</span>
            </button>

            <button
              onClick={onClose}
              style={{
                padding: '13px 18px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#f1f5f9',
                color: '#475569',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
export default MobileDocumentModal;
