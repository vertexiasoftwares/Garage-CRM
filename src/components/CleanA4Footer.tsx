import React from 'react';

interface CleanA4FooterProps {
  docSettings: any;
  documentTitle: string;
  documentNumber: string;
  variant?: 'print-a4' | 'mobile-preview';
}

const CleanA4Footer: React.FC<CleanA4FooterProps> = ({
  docSettings,
  documentTitle,
  documentNumber,
  variant = 'print-a4',
}) => {
  const showQrSection = docSettings?.showQrOnPrint !== false;
  const qrUrl = showQrSection ? String(docSettings?.footerQrCodeUrl || '').trim() : '';
  const qrLabel = String(docSettings?.footerQrLabel ?? 'Pay online').trim();
  const bottomText = showQrSection ? String(docSettings?.footerBottomText || '').trim() : '';

  if (variant === 'mobile-preview') {
    return (
      <div
        style={{
          marginTop: '14px',
          paddingTop: '12px',
          borderTop: '1px solid #cbd5e1',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: 1, minWidth: 0 }}>
          {qrUrl && (
            <div
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '0',
                padding: '5px 6px',
                background: '#ffffff',
                textAlign: 'center',
                flexShrink: 0,
              }}
            >
              <img
                src={qrUrl}
                alt="QR Code"
                style={{ width: '52px', height: '52px', objectFit: 'contain', display: 'block', margin: '0 auto' }}
              />
              {qrLabel && (
                <div style={{ marginTop: '3px', fontSize: '8.5px', fontWeight: 700, color: '#0f172a' }}>
                  {qrLabel}
                </div>
              )}
            </div>
          )}
          {bottomText && (
            <div
              style={{
                fontSize: '9.5px',
                color: '#475569',
                lineHeight: 1.45,
                whiteSpace: 'pre-line',
                wordBreak: 'break-word',
              }}
            >
              {bottomText}
            </div>
          )}
        </div>
        <div style={{ fontSize: '9.5px', color: '#64748b', whiteSpace: 'nowrap', flexShrink: 0 }}>
          Page 1 of 1 for {documentTitle} #{documentNumber}
        </div>
      </div>
    );
  }

  return (
    <div className="clean-a4-footer">
      <div className="clean-a4-footer-rule">
        <div className="clean-a4-footer-left">
          {qrUrl && (
            <div className="clean-a4-qr-card">
              <img src={qrUrl} alt="QR Code" />
              {qrLabel && <div className="clean-a4-qr-caption">{qrLabel}</div>}
            </div>
          )}
          {bottomText && <div className="clean-a4-footer-text">{bottomText}</div>}
        </div>
        <div className="clean-a4-footer-page">
          Page 1 of 1 for {documentTitle} #{documentNumber}
        </div>
      </div>
    </div>
  );
};

export default CleanA4Footer;
