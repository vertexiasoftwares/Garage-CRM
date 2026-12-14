import { settingsApi } from '../lib/api';

export const DEFAULT_CRM_BRAND_COLOR = '#ff631c';

const normalizeHexColor = (hex?: string): string | null => {
  if (!hex || typeof hex !== 'string') return null;
  const cleaned = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [, a, b, c] = cleaned;
    return `#${a}${a}${b}${b}${c}${c}`.toLowerCase();
  }
  return null;
};

const hexToRgb = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
};

const rgbToHex = (r: number, g: number, b: number): string =>
  '#' +
  [r, g, b]
    .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
    .join('');

export const extractBrandColorFromImage = async (imageSrc?: string): Promise<string> => {
  if (!imageSrc || typeof imageSrc !== 'string') return DEFAULT_CRM_BRAND_COLOR;
  const trimmed = imageSrc.trim();
  if (!trimmed || trimmed.includes('Garage-crm-logo')) {
    return DEFAULT_CRM_BRAND_COLOR;
  }
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return DEFAULT_CRM_BRAND_COLOR;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(DEFAULT_CRM_BRAND_COLOR);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const bins = new Map<string, { rSum: number; gSum: number; bSum: number; count: number; score: number }>();
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 90) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          // Skip near-white background and ultra-dark black outlines
          if (min > 230 || max < 32) continue;

          const sat = max === 0 ? 0 : (max - min) / max;
          if (sat < 0.16 && max - min < 26) continue;

          const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const midWeight = 1 - Math.abs(lum - 0.48);
          const weight = (0.4 + sat * 2.4) * Math.max(0.25, midWeight);

          const entry = bins.get(key) || { rSum: 0, gSum: 0, bSum: 0, count: 0, score: 0 };
          entry.rSum += r;
          entry.gSum += g;
          entry.bSum += b;
          entry.count += 1;
          entry.score += weight;
          bins.set(key, entry);
        }

        if (bins.size === 0) {
          resolve(DEFAULT_CRM_BRAND_COLOR);
          return;
        }

        let best: { rSum: number; gSum: number; bSum: number; count: number; score: number } | null = null;
        for (const b of bins.values()) {
          if (!best || b.score > best.score) best = b;
        }
        if (!best || best.count === 0) {
          resolve(DEFAULT_CRM_BRAND_COLOR);
          return;
        }

        let r = best.rSum / best.count;
        let g = best.gSum / best.count;
        let b = best.bSum / best.count;

        // Slightly deepen very bright highlight colors so white text remains sharp
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum > 0.72) {
          r *= 0.78;
          g *= 0.78;
          b *= 0.78;
        }
        resolve(rgbToHex(r, g, b));
      } catch {
        resolve(DEFAULT_CRM_BRAND_COLOR);
      }
    };
    img.onerror = () => resolve(DEFAULT_CRM_BRAND_COLOR);
    img.src = trimmed;
  });
};

export const resolveDocumentAccentTheme = (docSettings: any, fallbackHex?: string) => {
  const logoRaw = String(docSettings?.logoUrl || '').trim();
  const isDefaultLogo = !logoRaw || logoRaw.includes('Garage-crm-logo');
  const configured = normalizeHexColor(docSettings?.brandColor);
  const accent =
    configured && (!isDefaultLogo || configured !== DEFAULT_CRM_BRAND_COLOR)
      ? configured
      : isDefaultLogo
      ? configured || DEFAULT_CRM_BRAND_COLOR
      : normalizeHexColor(fallbackHex) || DEFAULT_CRM_BRAND_COLOR;

  const [r, g, b] = hexToRgb(accent);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const headerText = lum > 0.68 ? '#0f172a' : '#ffffff';
  const darkR = Math.round(r * 0.45 + 15 * 0.55);
  const darkG = Math.round(g * 0.45 + 23 * 0.55);
  const darkB = Math.round(b * 0.45 + 42 * 0.55);

  return {
    accent,
    headerText,
    tint: `rgba(${r}, ${g}, ${b}, 0.08)`,
    tintStrong: `rgba(${r}, ${g}, ${b}, 0.13)`,
    borderTint: `rgba(${r}, ${g}, ${b}, 0.28)`,
    darkText: `rgb(${darkR}, ${darkG}, ${darkB})`,
  };
};

export const getDocumentAccentCssVars = (docSettings: any): Record<string, string> => {
  const t = resolveDocumentAccentTheme(docSettings);
  return {
    '--doc-accent': t.accent,
    '--doc-accent-text': t.headerText,
    '--doc-accent-tint': t.tint,
    '--doc-accent-dark': t.darkText,
    '--doc-accent-border': t.borderTint,
  };
};

export type A4DocType =
  | 'quotation'
  | 'invoice'
  | 'gatepass'
  | 'pos-invoice'
  | 'pos-return'
  | 'jobcard';

export interface A4LineItem {
  description: string;
  subtext?: string;
  qty: string | number;
  unit?: string;
  unitPrice?: number;
  vatRate?: number;
  discount?: number;
  total: number;
  statusText?: string;
}

export interface A4DocumentPayload {
  type: A4DocType;
  documentNumber: string;
  date: string;
  validUntilOrDueDate?: string;
  validUntilLabel?: string;
  status?: string;
  workOrderNumber?: string;
  currency?: string;
  customer: {
    name: string;
    phone?: string;
    email?: string;
    address?: string;
  };
  vehicle?: {
    name?: string;
    make?: string;
    model?: string;
    year?: string;
    plate?: string;
    vin?: string;
    mileage?: string;
    color?: string;
  };
  advisor?: string;
  mechanic?: string;
  paymentMethod?: string;
  scopeOrComplaint?: string;
  items: A4LineItem[];
  subtotal?: number;
  discount?: number;
  taxRate?: number;
  taxAmount?: number;
  total: number;
  paidAmount?: number;
  balanceDue?: number;
  notes?: string;
  terms?: string;
  leftSignatureLabel?: string;
  rightSignatureLabel?: string;
  docSettings?: any;
}

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatMoney = (value: number | undefined, currency: string): string => {
  const num = Number(value) || 0;
  return `${currency} ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatAmountOnly = (value: number | undefined): string => {
  const num = Number(value) || 0;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const readStoredDocSettings = (): any => {
  try {
    const isRemote = Boolean(
      sessionStorage.getItem('garage_crm_remote_user_v1') ||
        localStorage.getItem('garage_crm_remote_user_v1')
    );
    if (isRemote) {
      const remoteRaw =
        sessionStorage.getItem('garage_crm_remote_settings_v1') ||
        localStorage.getItem('garage_crm_remote_settings_v1');
      if (remoteRaw) return JSON.parse(remoteRaw);
    }
    const localRaw = localStorage.getItem('garage_crm_settings_v1');
    if (localRaw) return JSON.parse(localRaw);

    const fallbackRemote =
      sessionStorage.getItem('garage_crm_remote_settings_v1') ||
      localStorage.getItem('garage_crm_remote_settings_v1');
    if (fallbackRemote) return JSON.parse(fallbackRemote);
  } catch {
    // ignore storage errors
  }
  return null;
};

const resolveLatestDocSettings = async (provided?: any): Promise<any> => {
  const stored = readStoredDocSettings();
  const merged = { ...(provided || {}), ...(stored || {}) };
  // If garageName is still missing or generic default, attempt one quick cloud settings fetch
  if (!merged.garageName || merged.garageName === 'Garage Workshop') {
    try {
      const cloudRes = await settingsApi.get();
      if (cloudRes?.success && cloudRes.settings) {
        return { ...merged, ...cloudRes.settings };
      }
    } catch {
      // fall back to stored settings
    }
  }
  return merged;
};

const resolveImageSource = async (
  raw?: string,
  fallbackPath?: string
): Promise<string> => {
  const source = typeof raw === 'string' && raw.trim() ? raw.trim() : fallbackPath || '';
  if (!source) return '';
  if (source.startsWith('data:') || source.startsWith('blob:')) {
    return source;
  }
  const baseUrl = (import.meta as any).env?.BASE_URL || '/';
  const absoluteUrl = /^https?:\/\//i.test(source)
    ? source
    : new URL(`${baseUrl}${source.replace(/^\/+/, '')}`, window.location.href).href;

  try {
    const response = await fetch(absoluteUrl);
    if (response.ok) {
      const blob = await response.blob();
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      });
      if (dataUrl) return dataUrl;
    }
  } catch {
    // fallback to absolute URL
  }
  return absoluteUrl;
};

const resolveLogoSource = async (docSettings: any): Promise<string> => {
  if (docSettings?.showLogoOnPrint === false) return '';
  return resolveImageSource(docSettings?.logoUrl, 'Garage-crm-logo.png');
};

let cachedLunaFontDataUrl: string | null = null;

const resolveLunaFontDataUrl = async (): Promise<string> => {
  if (cachedLunaFontDataUrl) return cachedLunaFontDataUrl;
  try {
    const baseUrl = (import.meta as any).env?.BASE_URL || '/';
    const fontUrl = new URL(`${baseUrl}fonts/LunaObscura.woff2`, window.location.href).href;
    const response = await fetch(fontUrl);
    if (response.ok) {
      const blob = await response.blob();
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      });
      if (dataUrl) {
        cachedLunaFontDataUrl = dataUrl;
        return dataUrl;
      }
    }
  } catch {
    // fallback if font fails to load
  }
  return '';
};

const resolveQrSource = async (docSettings: any): Promise<string> => {
  if (docSettings?.showQrOnPrint === false) return '';
  return resolveImageSource(docSettings?.footerQrCodeUrl);
};

export const resolveDocumentTermsText = (
  type: A4DocType,
  docSettings: any,
  fallbackTerms?: string
): string => {
  const settings = docSettings || {};
  if (type === 'quotation') {
    const configured = settings.quotationFooterNotes;
    return String(configured !== undefined ? configured : fallbackTerms || '').trim();
  }
  if (type === 'gatepass') {
    const configured = settings.gatePassDisclaimer;
    return String(configured !== undefined ? configured : fallbackTerms || '').trim();
  }
  if (type === 'pos-return') {
    return String(fallbackTerms || 'Returned parts have been inspected and restocked into inventory.').trim();
  }
  if (type === 'jobcard') {
    return String(fallbackTerms ?? settings.invoiceFooterNotes ?? '').trim();
  }
  const configured = settings.invoiceFooterNotes;
  return String(configured !== undefined ? configured : fallbackTerms || '').trim();
};

const getDocMeta = (type: A4DocType) => {
  switch (type) {
    case 'quotation':
      return {
        title: 'Quotation',
        docLabel: 'Quotation',
        dateLabel: 'Quote Date',
        partyLabel: 'Quote to:',
        filePrefix: 'Quotation',
      };
    case 'invoice':
      return {
        title: 'Invoice',
        docLabel: 'Invoice',
        dateLabel: 'Invoice Date',
        partyLabel: 'Bill to:',
        filePrefix: 'Invoice',
      };
    case 'pos-invoice':
      return {
        title: 'POS Invoice',
        docLabel: 'Invoice',
        dateLabel: 'Invoice Date',
        partyLabel: 'Bill to:',
        filePrefix: 'POS_Invoice',
      };
    case 'pos-return':
      return {
        title: 'Credit Note',
        docLabel: 'Credit Note',
        dateLabel: 'Return Date',
        partyLabel: 'Refund to:',
        filePrefix: 'Credit_Note',
      };
    case 'gatepass':
      return {
        title: 'Gate Pass',
        docLabel: 'Gate Pass',
        dateLabel: 'Issue Date',
        partyLabel: 'Released to:',
        filePrefix: 'GatePass',
      };
    case 'jobcard':
      return {
        title: 'Job Card',
        docLabel: 'Job Card',
        dateLabel: 'Date',
        partyLabel: 'Customer:',
        filePrefix: 'JobCard',
      };
  }
};

export const buildA4DocumentHtml = (
  doc: A4DocumentPayload,
  resolvedLogoUrl = '',
  resolvedQrUrl = '',
  resolvedAccentHex?: string,
  resolvedFontDataUrl = ''
): string => {
  const stored = readStoredDocSettings() || {};
  const settings = { ...stored, ...(doc.docSettings || {}) };
  const theme = resolveDocumentAccentTheme(settings, resolvedAccentHex);
  const currency = doc.currency || settings.currency || 'QAR';
  const meta = getDocMeta(doc.type);
  const qrSrc =
    settings.showQrOnPrint !== false
      ? resolvedQrUrl || (typeof settings.footerQrCodeUrl === 'string' && settings.footerQrCodeUrl.startsWith('data:') ? settings.footerQrCodeUrl : '')
      : '';
  const qrLabel = String(settings.footerQrLabel ?? 'Pay online').trim();
  const bottomFooterText =
    settings.showQrOnPrint !== false ? String(settings.footerBottomText || '').trim() : '';

  const garageName = String(settings.garageName || 'Garage Workshop').trim();
  const addressParts = [
    settings.address,
    settings.city,
    settings.country,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  const fullAddress = Array.from(new Set(addressParts)).join(', ');
  const subtitle =
    settings.facilitySubtitle && settings.facilitySubtitle !== fullAddress
      ? String(settings.facilitySubtitle).trim()
      : '';

  const regItems = [
    settings.crNumber || settings.commercialReg
      ? `Co. Reg. No.: ${settings.crNumber || settings.commercialReg}`
      : null,
    settings.taxNumber || settings.trn
      ? `Tax / VAT No.: ${settings.taxNumber || settings.trn}`
      : null,
  ].filter(Boolean);

  const contactItems = [
    settings.email ? `Email: ${settings.email}` : null,
    settings.phone ? `Phone: ${settings.phone}` : null,
    settings.whatsapp && settings.whatsapp !== settings.phone
      ? `WhatsApp: ${settings.whatsapp}`
      : null,
  ].filter(Boolean);

  const isGatePass = doc.type === 'gatepass';
  const isReturn = doc.type === 'pos-return';
  const showLogo = settings.showLogoOnPrint !== false && Boolean(resolvedLogoUrl);
  const showSignature = settings.showSignatureLine !== false;

  const subtotal =
    doc.subtotal !== undefined ? Number(doc.subtotal) : Number(doc.total) || 0;
  const discount = Number(doc.discount) || 0;
  const taxRate =
    typeof doc.taxRate === 'number'
      ? doc.taxRate
      : typeof settings.taxRate === 'number'
      ? settings.taxRate
      : 0;
  const taxAmount =
    doc.taxAmount !== undefined
      ? Number(doc.taxAmount)
      : Math.max(0, ((subtotal - discount) * taxRate) / 100);
  const grandTotal = Number(doc.total) || 0;

  const termsText = resolveDocumentTermsText(doc.type, settings, doc.terms);

  const leftSig =
    doc.leftSignatureLabel ||
    (doc.type === 'quotation'
      ? 'Service Advisor'
      : doc.type === 'gatepass'
      ? 'Gate Security / Supervisor'
      : 'Authorized Signature');
  const rightSig =
    doc.rightSignatureLabel ||
    (doc.type === 'quotation'
      ? 'Customer Approval'
      : doc.type === 'gatepass'
      ? 'Customer Received'
      : 'Customer Signature');

  const vehicleName =
    doc.vehicle?.name ||
    [doc.vehicle?.make, doc.vehicle?.model].filter(Boolean).join(' ') ||
    '';
  const vehicleSummaryParts = [
    vehicleName ? `${vehicleName}${doc.vehicle?.year ? ` (${doc.vehicle.year})` : ''}` : '',
    doc.vehicle?.plate ? `Plate: ${doc.vehicle.plate}` : '',
    doc.vehicle?.vin ? `VIN: ${doc.vehicle.vin}` : '',
    doc.vehicle?.mileage ? `Mileage: ${doc.vehicle.mileage} KM` : '',
    doc.vehicle?.color ? `Color: ${doc.vehicle.color}` : '',
  ].filter(Boolean);

  const itemsRowsHtml =
    doc.items.length > 0
      ? doc.items
          .map((item) => {
            if (isGatePass) {
              return `
                <tr>
                  <td>
                    <div class="item-name">${escapeHtml(item.description)}</div>
                    ${
                      item.subtext
                        ? `<div class="item-sub">${escapeHtml(item.subtext)}</div>`
                        : ''
                    }
                  </td>
                  <td style="text-align:right;font-weight:700;color:#15803d;white-space:nowrap;">
                    ${escapeHtml(item.statusText || 'VERIFIED & PASSED')}
                  </td>
                </tr>`;
            }

            const unitPrice =
              item.unitPrice !== undefined
                ? item.unitPrice
                : Number(item.qty) > 0
                ? item.total / Number(item.qty)
                : item.total;
            const itemVat =
              typeof item.vatRate === 'number' ? `${item.vatRate}%` : `${taxRate}%`;

            return `
              <tr>
                <td>
                  <div class="item-name">${escapeHtml(item.description)}</div>
                  ${
                    item.subtext
                      ? `<div class="item-sub">${escapeHtml(item.subtext)}</div>`
                      : ''
                  }
                </td>
                <td style="text-align:center;">${escapeHtml(item.qty)}</td>
                <td style="text-align:center;color:#475569;">${escapeHtml(item.unit || 'each')}</td>
                <td style="text-align:right;">${formatAmountOnly(unitPrice)}</td>
                <td style="text-align:right;color:#475569;">${escapeHtml(itemVat)}</td>
                <td style="text-align:right;font-weight:600;color:${isReturn ? '#dc2626' : '#0f172a'};">
                  ${isReturn ? '-' : ''}${formatAmountOnly(item.total)}
                </td>
              </tr>`;
          })
          .join('')
      : `<tr><td colspan="${isGatePass ? 2 : 6}" style="text-align:center;padding:18px 0;color:#64748b;">No items recorded.</td></tr>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(meta.title)} - ${escapeHtml(doc.documentNumber)}</title>
  <style>
    ${
      resolvedFontDataUrl
        ? `@font-face {
      font-family: "LunaObscura";
      src: url("${resolvedFontDataUrl}") format("woff2");
      font-weight: 100 900;
      font-style: normal;
      font-display: swap;
    }`
        : ''
    }
    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1e293b;
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.5;
    }
    .a4-sheet {
      width: 100%;
      max-width: 794px;
      min-height: 1040px;
      margin: 0 auto;
      padding: 28px 34px 22px;
      background: #ffffff;
      color: #1e293b;
      display: flex;
      flex-direction: column;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 28px;
      padding-bottom: 20px;
      border-bottom: 1px solid #cbd5e1;
      margin-bottom: 20px;
    }
    .logo-wrap img {
      max-height: 98px;
      max-width: 240px;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
    }
    .company-info {
      text-align: right;
      font-size: 13px;
      color: #334155;
      line-height: 1.65;
      margin-left: auto;
    }
    .company-info .company-name {
      font-family: 'LunaObscura', 'HS_LunaObscura', 'Segoe UI', sans-serif;
      font-size: 21px;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #0f172a;
      display: block;
      margin-bottom: 3px;
    }
    .party-boxes-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 14px;
    }
    .info-box {
      border: 1px solid ${theme.borderTint};
      border-radius: 0;
      overflow: hidden;
      background: #ffffff;
      display: flex;
      flex-direction: column;
    }
    .info-box-header {
      background: ${theme.tint};
      color: ${theme.darkText};
      border-bottom: 1px solid ${theme.borderTint};
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 6px 12px;
    }
    .info-box-body {
      padding: 9px 12px 11px;
      font-size: 11px;
      color: #1e293b;
      line-height: 1.55;
      min-height: 70px;
    }
    .info-box-body .cust-name {
      font-size: 12.5px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 2px;
    }
    .info-box-body .sub-line {
      color: #475569;
    }
    table.ref-strip-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      border: 1px solid ${theme.borderTint};
      border-radius: 0;
    }
    table.ref-strip-table thead th {
      background: ${theme.tint};
      color: ${theme.darkText};
      font-size: 8.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 6px 10px;
      text-align: center;
      border-bottom: 1px solid ${theme.borderTint};
      border-right: 1px solid ${theme.borderTint};
    }
    table.ref-strip-table thead th:last-child {
      border-right: none;
    }
    table.ref-strip-table tbody td {
      padding: 7px 10px;
      font-size: 11px;
      font-weight: 600;
      color: #0f172a;
      text-align: center;
      border-right: 1px solid #e2e8f0;
      background: #ffffff;
    }
    table.ref-strip-table tbody td:last-child {
      border-right: none;
    }
    table.items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
      border: 1px solid ${theme.borderTint};
      border-radius: 0;
    }
    table.items-table thead th {
      padding: 8px 10px;
      font-size: 9px;
      font-weight: 700;
      color: ${theme.headerText};
      text-transform: uppercase;
      letter-spacing: 0.05em;
      text-align: left;
      background: ${theme.accent};
      border-right: 1px solid rgba(255, 255, 255, 0.22);
    }
    table.items-table thead th:last-child {
      border-right: none;
    }
    table.items-table tbody td {
      padding: 10px 10px;
      font-size: 11px;
      color: #0f172a;
      border-right: 1px solid #eef2f6;
      border-bottom: 1px solid #eef2f6;
      background: #ffffff;
      vertical-align: top;
    }
    table.items-table tbody tr:nth-child(even) td {
      background: #fafbfc;
    }
    table.items-table tbody td:last-child {
      border-right: none;
    }
    table.items-table tbody tr:last-child td {
      border-bottom: none;
    }
    table.items-table tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .item-name {
      font-weight: 600;
      color: #0f172a;
    }
    .item-sub {
      font-size: 10.5px;
      color: #64748b;
      margin-top: 2px;
      line-height: 1.4;
    }
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 4px;
      margin-bottom: 24px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .totals-block {
      width: 290px;
      font-size: 11.5px;
      color: #334155;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 4px 0;
    }
    .totals-row.divider {
      margin-top: 6px;
      padding-top: 8px;
      border-top: 1px solid #cbd5e1;
    }
    .totals-row.strong-total {
      font-size: 13px;
      font-weight: 700;
      color: ${theme.darkText};
      background: ${theme.tint};
      border: 1px solid ${theme.borderTint};
      border-radius: 0;
      padding: 8px 10px;
      margin-top: 6px;
      line-height: 1.25;
    }
    .terms-section {
      margin-top: 8px;
      padding-top: 14px;
      border-top: 1px solid #e2e8f0;
      font-size: 11px;
      color: #475569;
      line-height: 1.55;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .terms-section h4 {
      margin: 0 0 5px;
      font-size: 11.5px;
      font-weight: 700;
      color: #0f172a;
    }
    .terms-section p {
      margin: 0 0 4px;
      white-space: pre-line;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 56px;
      margin-top: 28px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sig-box {
      text-align: center;
    }
    .sig-line {
      height: 32px;
      border-bottom: 1px solid #94a3b8;
      margin-bottom: 6px;
    }
    .sig-box span {
      font-size: 10.5px;
      color: #64748b;
    }
    .footer-bar {
      margin-top: auto;
      padding-top: 22px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .footer-rule-row {
      border-top: 1px solid #cbd5e1;
      padding-top: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 18px;
      position: relative;
    }
    .footer-left-group {
      display: flex;
      align-items: flex-start;
      gap: 16px;
      flex: 1;
      min-width: 0;
    }
    .footer-qr-card {
      margin-top: -28px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-bottom: none;
      border-radius: 0;
      padding: 8px 10px 4px;
      text-align: center;
      flex-shrink: 0;
    }
    .footer-qr-card img {
      width: 68px;
      height: 68px;
      object-fit: contain;
      display: block;
      margin: 0 auto;
    }
    .footer-qr-caption {
      margin-top: 4px;
      font-size: 9.5px;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.2;
    }
    .footer-bottom-text {
      font-size: 10px;
      color: #475569;
      line-height: 1.5;
      white-space: pre-line;
      word-break: break-word;
    }
    .footer-page-label {
      font-size: 10px;
      color: #64748b;
      white-space: nowrap;
      flex-shrink: 0;
      text-align: right;
    }
  </style>
</head>
<body>
  <div class="a4-sheet">
    <!-- Top Header: Logo Left, Workshop Info Right -->
    <div class="header">
      <div class="logo-wrap">
        ${showLogo ? `<img src="${escapeHtml(resolvedLogoUrl)}" alt="${escapeHtml(garageName)}" />` : ''}
      </div>
      <div class="company-info">
        <span class="company-name">${escapeHtml(garageName)}</span>
        ${fullAddress ? `<div>${escapeHtml(fullAddress)}</div>` : ''}
        ${subtitle ? `<div>${escapeHtml(subtitle)}</div>` : ''}
        ${regItems.length > 0 ? `<div>${escapeHtml(regItems.join('   '))}</div>` : ''}
        ${contactItems.length > 0 ? `<div>${escapeHtml(contactItems.join('   '))}</div>` : ''}
      </div>
    </div>

    <!-- Boxed 2-Column Party & Vehicle Details -->
    <div class="party-boxes-grid">
      <div class="info-box">
        <div class="info-box-header">${escapeHtml(meta.partyLabel.replace(/:$/, ''))}:</div>
        <div class="info-box-body">
          <div class="cust-name">${escapeHtml(doc.customer.name || 'Walk-in Customer')}</div>
          ${doc.customer.phone ? `<div class="sub-line">Phone: ${escapeHtml(doc.customer.phone)}</div>` : ''}
          ${doc.customer.email ? `<div class="sub-line">Email: ${escapeHtml(doc.customer.email)}</div>` : ''}
          ${doc.customer.address ? `<div class="sub-line">${escapeHtml(doc.customer.address)}</div>` : ''}
        </div>
      </div>

      <div class="info-box">
        <div class="info-box-header">VEHICLE &amp; SERVICE DETAILS:</div>
        <div class="info-box-body">
          ${
            vehicleSummaryParts.length > 0
              ? `<div class="sub-line"><strong>Vehicle:</strong> ${escapeHtml(vehicleSummaryParts.join(' · '))}</div>`
              : `<div class="sub-line">Over The Counter / Workshop Service</div>`
          }
          ${
            doc.advisor || doc.mechanic
              ? `<div class="sub-line">${[
                  doc.advisor ? `Advisor: ${doc.advisor}` : null,
                  doc.mechanic ? `Technician: ${doc.mechanic}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}</div>`
              : ''
          }
          ${
            doc.scopeOrComplaint
              ? `<div class="sub-line"><strong>${isReturn ? 'Reason' : 'Scope'}:</strong> ${escapeHtml(doc.scopeOrComplaint)}</div>`
              : ''
          }
        </div>
      </div>
    </div>

    <!-- Boxed 4-Column Reference Strip -->
    <table class="ref-strip-table">
      <thead>
        <tr>
          <th style="width:25%;">${escapeHtml(meta.docLabel)} NO.</th>
          <th style="width:25%;">${doc.workOrderNumber ? 'WORK ORDER / REF.' : escapeHtml((doc.validUntilLabel || 'REFERENCE').toUpperCase())}</th>
          <th style="width:25%;">${doc.paymentMethod ? 'PAYMENT / STATUS' : 'STATUS'}</th>
          <th style="width:25%;">${escapeHtml(meta.dateLabel)}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(doc.documentNumber)}</td>
          <td>${escapeHtml(doc.workOrderNumber ? `#${doc.workOrderNumber}` : (doc.validUntilOrDueDate || '—'))}</td>
          <td>${escapeHtml([doc.status, doc.paymentMethod].filter(Boolean).join(' · ') || 'Active')}</td>
          <td>${escapeHtml(doc.date)}</td>
        </tr>
      </tbody>
    </table>

    <!-- Boxed Items Table -->
    <table class="items-table">
      <thead>
        ${
          isGatePass
            ? `<tr>
                <th>Inspection &amp; Clearance Verification</th>
                <th style="width:160px;text-align:right;">Status</th>
              </tr>`
            : `<tr>
                <th>Description</th>
                <th style="width:65px;text-align:center;">Quantity</th>
                <th style="width:55px;text-align:center;">Unit</th>
                <th style="width:100px;text-align:right;">Price</th>
                <th style="width:58px;text-align:right;">VAT</th>
                <th style="width:110px;text-align:right;">Amount (${escapeHtml(currency)})</th>
              </tr>`
        }
      </thead>
      <tbody>
        ${itemsRowsHtml}
      </tbody>
    </table>

    <!-- Clean Right-Aligned Totals -->
    <div class="totals-wrap">
      <div class="totals-block">
        ${
          isGatePass
            ? `<div class="totals-row"><span>Clearance Status</span><span style="font-weight:700;color:#15803d;">CLEARED</span></div>
               <div class="totals-row"><span>Invoice Total</span><span>${formatMoney(grandTotal, currency)}</span></div>
               <div class="totals-row divider strong-total"><span>Gate Exit Approval</span><span style="color:#15803d;">APPROVED</span></div>`
            : `<div class="totals-row"><span>Subtotal without VAT</span><span>${formatAmountOnly(subtotal)}</span></div>
               ${
                 discount > 0
                   ? `<div class="totals-row"><span>Discount</span><span>-${formatAmountOnly(discount)}</span></div>`
                   : ''
               }
               <div class="totals-row"><span>VAT ${taxRate}%</span><span>${formatAmountOnly(taxAmount)}</span></div>
               <div class="totals-row divider strong-total">
                 <span>${isReturn ? `Total Refund (${escapeHtml(currency)})` : `Total ${escapeHtml(currency)}`}</span>
                 <span>${isReturn ? '-' : ''}${formatAmountOnly(grandTotal)}</span>
               </div>
               ${
                 doc.paidAmount !== undefined || doc.balanceDue !== undefined
                   ? `<div class="totals-row divider"><span>Amount Paid</span><span>${formatAmountOnly(doc.paidAmount ?? 0)}</span></div>
                      <div class="totals-row strong-total"><span>Amount Due (${escapeHtml(currency)})</span><span>${formatAmountOnly(doc.balanceDue ?? Math.max(0, grandTotal - (doc.paidAmount ?? 0)))}</span></div>`
                   : ''
               }`
        }
      </div>
    </div>

    <!-- Terms & Footer Notes (Directly from Settings Box) -->
    ${
      termsText || (doc.type === 'jobcard' && doc.notes)
        ? `<div class="terms-section">
            <h4>${isGatePass ? 'Gate Clearance Terms' : 'Terms &amp; Conditions'}</h4>
            ${termsText ? `<p>${escapeHtml(termsText)}</p>` : ''}
            ${doc.type === 'jobcard' && doc.notes ? `<p>${escapeHtml(doc.notes)}</p>` : ''}
          </div>`
        : ''
    }

    ${
      showSignature
        ? `<div class="signatures">
            <div class="sig-box">
              <div class="sig-line"></div>
              <span>${escapeHtml(leftSig)}</span>
            </div>
            <div class="sig-box">
              <div class="sig-line"></div>
              <span>${escapeHtml(rightSig)}</span>
            </div>
          </div>`
        : ''
    }

    <!-- Clean Bottom QR Code + Editable Footer Text -->
    <div class="footer-bar">
      <div class="footer-rule-row">
        <div class="footer-left-group">
          ${
            qrSrc
              ? `<div class="footer-qr-card">
                  <img src="${escapeHtml(qrSrc)}" alt="QR Code" />
                  ${qrLabel ? `<div class="footer-qr-caption">${escapeHtml(qrLabel)}</div>` : ''}
                </div>`
              : ''
          }
          ${
            bottomFooterText
              ? `<div class="footer-bottom-text">${escapeHtml(bottomFooterText)}</div>`
              : ''
          }
        </div>
        <div class="footer-page-label">
          Page 1 of 1 for ${escapeHtml(meta.title)} #${escapeHtml(doc.documentNumber)}
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
};

const sanitizeFileName = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');

export const downloadA4DocumentPdf = async (
  doc: A4DocumentPayload,
  notify?: (message: string) => void
): Promise<boolean> => {
  const settings = await resolveLatestDocSettings(doc.docSettings);
  const meta = getDocMeta(doc.type);
  const safeDocNo = sanitizeFileName(doc.documentNumber || 'Document');
  const fileName = `${meta.filePrefix}_${safeDocNo}.pdf`;

  if (notify) {
    notify(`Preparing A4 PDF (${fileName})...`);
  }

  const [resolvedLogoUrl, resolvedQrUrl, resolvedFontUrl] = await Promise.all([
    resolveLogoSource(settings),
    resolveQrSource(settings),
    resolveLunaFontDataUrl(),
  ]);
  const isCustomLogo = Boolean(settings.logoUrl && !String(settings.logoUrl).includes('Garage-crm-logo'));
  let resolvedAccent = normalizeHexColor(settings.brandColor) || undefined;
  if (isCustomLogo && (!resolvedAccent || resolvedAccent === DEFAULT_CRM_BRAND_COLOR) && resolvedLogoUrl) {
    resolvedAccent = await extractBrandColorFromImage(resolvedLogoUrl);
  }
  const htmlContent = buildA4DocumentHtml(
    { ...doc, docSettings: settings },
    resolvedLogoUrl,
    resolvedQrUrl,
    resolvedAccent,
    resolvedFontUrl
  );

  const desktopApi = (window as any).desktopApp || (window as any).electronAPI;
  if (desktopApi && typeof desktopApi.exportPDF === 'function') {
    try {
      const res = await desktopApi.exportPDF({
        htmlContent,
        documentTitle: `${meta.title} - ${doc.documentNumber}`,
        defaultFileName: fileName,
        directDownload: true,
      });
      if (res?.success) {
        if (notify) {
          notify(`Downloaded A4 PDF: ${res.fileName || fileName}`);
        }
        return true;
      }
      if (res?.cancelled) {
        return false;
      }
    } catch (err) {
      console.warn('Electron exportPDF error, falling back to browser PDF:', err);
    }
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-99999px';
  iframe.style.top = '0';
  iframe.style.width = '794px';
  iframe.style.height = '1123px';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  try {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      throw new Error('Could not initialize PDF render frame');
    }
    iframeDoc.open();
    iframeDoc.write(htmlContent);
    iframeDoc.close();

    await new Promise<void>((resolve) => {
      const imgs = Array.from(iframeDoc.images || []);
      if (imgs.length === 0) {
        setTimeout(resolve, 80);
        return;
      }
      let settled = 0;
      const done = () => {
        settled += 1;
        if (settled >= imgs.length) setTimeout(resolve, 60);
      };
      imgs.forEach((img) => {
        if (img.complete) done();
        else {
          img.onload = done;
          img.onerror = done;
        }
      });
      setTimeout(resolve, 1200);
    });

    try {
      await (iframeDoc as any).fonts?.ready;
    } catch {
      // ignore if fonts api unavailable
    }

    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);

    const targetEl = (iframeDoc.querySelector('.a4-sheet') as HTMLElement) || iframeDoc.body;
    const canvas = await html2canvas(targetEl, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      width: 794,
      windowWidth: 794,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidthMm = 210;
    const pageHeightMm = 297;
    const imgWidthMm = pageWidthMm;
    const imgHeightMm = (canvas.height * imgWidthMm) / canvas.width;
    const imgData = canvas.toDataURL('image/png');

    let heightLeft = imgHeightMm;
    let position = 0;

    pdf.addImage(imgData, 'PNG', 0, position, imgWidthMm, imgHeightMm, undefined, 'FAST');
    heightLeft -= pageHeightMm;

    while (heightLeft > 2) {
      position = heightLeft - imgHeightMm;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidthMm, imgHeightMm, undefined, 'FAST');
      heightLeft -= pageHeightMm;
    }

    pdf.save(fileName);
    if (notify) {
      notify(`Downloaded A4 PDF: ${fileName}`);
    }
    return true;
  } catch (err) {
    console.warn('Browser PDF generation failed, falling back to print dialog:', err);
    const prevTitle = document.title;
    document.title = fileName.replace(/\.pdf$/i, '');
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 1500);
    return false;
  } finally {
    try {
      document.body.removeChild(iframe);
    } catch {
      // ignore
    }
  }
};
