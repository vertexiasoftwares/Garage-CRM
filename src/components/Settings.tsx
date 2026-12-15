import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Building2,
  Receipt,
  Wrench,
  Database,
  Save,
  RotateCcw,
  Download,
  Upload,
  HardDrive,
  MapPin,
  Plus,
  Trash2,
  Check,
  RefreshCw,
  Sliders,
  Lock,
  Eye,
  EyeOff,
  X,
  ShieldAlert,
  Printer,
} from "lucide-react";
import { CustomDropdown } from "./CustomDropdown";
import { authService } from "../services/authService";
import { settingsApi } from "../lib/api";
import type { ReceiptData } from "../utils/thermalPrinter";
import { DEFAULT_CRM_BRAND_COLOR, extractBrandColorFromImage } from "../utils/documentPdf";

const SCHEDULE_DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"] as const;

const format12Hour = (time24: string): string => {
  const [hStr, mStr] = (time24 || "08:00").split(":");
  let h = parseInt(hStr, 10);
  if (isNaN(h)) h = 8;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${(mStr || "00").padStart(2, "0")} ${suffix}`;
};

const formatScheduleString = (openDays: string[], startTime: string, endTime: string): string => {
  if (openDays.length === 0) {
    return "Closed";
  }
  const timeRange = `${format12Hour(startTime)} – ${format12Hour(endTime)}`;
  if (openDays.length === 7) {
    return `Daily: ${timeRange}`;
  }
  const closedDays = SCHEDULE_DAYS.filter((d) => !openDays.includes(d));
  const orderedOpen = SCHEDULE_DAYS.filter((d) => openDays.includes(d));

  // Build readable consecutive range label if contiguous (e.g., Sat – Thu)
  let dayLabel = orderedOpen.join(", ");
  if (orderedOpen.length >= 3) {
    const indices = orderedOpen.map((d) => SCHEDULE_DAYS.indexOf(d));
    const isContiguous = indices.every((val, i) => i === 0 || val === indices[i - 1] + 1);
    if (isContiguous) {
      dayLabel = `${orderedOpen[0]} – ${orderedOpen[orderedOpen.length - 1]}`;
    } else if (closedDays.length === 1) {
      const closedIdx = SCHEDULE_DAYS.indexOf(closedDays[0]);
      const nextIdx = (closedIdx + 1) % 7;
      const prevIdx = (closedIdx + 6) % 7;
      dayLabel = `${SCHEDULE_DAYS[nextIdx]} – ${SCHEDULE_DAYS[prevIdx]}`;
    }
  }
  const closedNote = closedDays.length > 0 && closedDays.length <= 2 ? ` (${closedDays.join(", ")} Closed)` : "";
  return `${dayLabel}: ${timeRange}${closedNote}`;
};

const to24Hour = (hourStr: string, minStr: string, meridiem: string): string => {
  let h = parseInt(hourStr, 10) || 8;
  const m = (minStr || "00").padStart(2, "0");
  const mer = meridiem.toUpperCase();
  if (mer === "PM" && h < 12) h += 12;
  if (mer === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${m}`;
};

const ScheduleBuilderControl: React.FC<{
  value: string;
  onChange: (nextVal: string) => void;
}> = ({ value, onChange }) => {
  const [openDays, setOpenDays] = useState<string[]>(["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"]);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("20:00");

  useEffect(() => {
    const raw = String(value || "").trim();
    if (!raw) return;
    // Sync times if present (e.g. "8:00 AM – 8:00 PM")
    const timeMatches = Array.from(raw.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)/gi));
    if (timeMatches.length >= 2) {
      setStartTime(to24Hour(timeMatches[0][1], timeMatches[0][2], timeMatches[0][3]));
      setEndTime(to24Hour(timeMatches[1][1], timeMatches[1][2], timeMatches[1][3]));
    }
    if (/daily/i.test(raw)) {
      setOpenDays([...SCHEDULE_DAYS]);
    } else if (/mon\s*[–-]\s*sat/i.test(raw)) {
      setOpenDays(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    } else if (/sat\s*[–-]\s*thu/i.test(raw)) {
      setOpenDays(["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"]);
    } else if (/mon\s*[–-]\s*fri/i.test(raw)) {
      setOpenDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
    } else {
      const closedMatch = raw.match(/\(([^)]+)\s+closed\)/i);
      if (closedMatch) {
        const closedStr = closedMatch[1].toLowerCase();
        setOpenDays(SCHEDULE_DAYS.filter((d) => !closedStr.includes(d.toLowerCase())));
      }
    }
  }, [value]);

  const applySelection = (nextDays: string[], nextStart: string, nextEnd: string) => {
    setOpenDays(nextDays);
    setStartTime(nextStart);
    setEndTime(nextEnd);
    onChange(formatScheduleString(nextDays, nextStart, nextEnd));
  };

  const toggleDay = (day: string) => {
    const nextDays = openDays.includes(day)
      ? openDays.filter((d) => d !== day)
      : SCHEDULE_DAYS.filter((d) => d === day || openDays.includes(d));
    applySelection(nextDays, startTime, endTime);
  };

  return (
    <div
      style={{
        padding: "12px",
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        borderRadius: "8px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
        {/* Day Pills */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", alignItems: "center" }}>
          <span style={{ fontSize: "11px", fontWeight: 600, color: "#52647f", marginRight: "4px" }}>Open Days:</span>
          {SCHEDULE_DAYS.map((day) => {
            const active = openDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                style={{
                  padding: "4px 9px",
                  borderRadius: "6px",
                  fontSize: "11px",
                  fontWeight: 700,
                  cursor: "pointer",
                  border: active ? "1px solid #ff631c" : "1px solid #cbd5e1",
                  background: active ? "#ff631c" : "#ffffff",
                  color: active ? "#ffffff" : "#475569",
                  transition: "all 0.15s ease",
                }}
              >
                {day}
              </button>
            );
          })}
        </div>

        {/* Time Pickers & Presets */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "#475569", fontWeight: 600 }}>
            <span>From:</span>
            <input
              type="time"
              value={startTime}
              onChange={(e) => applySelection(openDays, e.target.value, endTime)}
              style={{
                height: "30px",
                padding: "0 6px",
                border: "1px solid #cbd5e1",
                borderRadius: "5px",
                fontSize: "11.5px",
                background: "#ffffff",
                color: "#0f172a",
              }}
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "#475569", fontWeight: 600 }}>
            <span>To:</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => applySelection(openDays, startTime, e.target.value)}
              style={{
                height: "30px",
                padding: "0 6px",
                border: "1px solid #cbd5e1",
                borderRadius: "5px",
                fontSize: "11.5px",
                background: "#ffffff",
                color: "#0f172a",
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => applySelection([...SCHEDULE_DAYS], "00:00", "23:59")}
            style={{
              padding: "4px 8px",
              borderRadius: "5px",
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              color: "#334155",
              fontSize: "10.5px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            All Days
          </button>
        </div>
      </div>

      {/* Editable Custom Text Input */}
      <div>
        <label style={{ display: "block", fontSize: "10.5px", fontWeight: 600, color: "#64748b", marginBottom: "4px" }}>
          Schedule Display / Custom Text (Auto-updates from selection above, or type your own)
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. Sat – Thu: 8:00 AM – 8:00 PM (Fri Closed) or Custom schedule"
          style={{
            width: "100%",
            height: "36px",
            padding: "0 10px",
            border: "1px solid #dfe5ee",
            borderRadius: "6px",
            fontSize: "12.5px",
            color: "#1e293b",
            background: "#ffffff",
            outline: "none",
          }}
        />
      </div>
    </div>
  );
};

export interface GarageSettings {
  // Workshop Profile
  garageName: string;
  facilitySubtitle: string;
  ownerName: string;
  ownerRole: string;
  phone: string;
  whatsapp: string;
  email: string;
  crNumber: string;
  taxNumber: string;
  address: string;
  city: string;
  country: string;
  currency: string;
  operatingHours: string;
  logoUrl: string;
  brandColor?: string;

  // Invoicing & Tax
  taxRate: number;
  invoicePrefix: string;
  workOrderPrefix: string;
  quotationPrefix: string;
  quotationValidityDays: number;
  paymentTerms: string;
  showLogoOnPrint: boolean;
  showSignatureLine: boolean;
  showTaxBreakdown: boolean;
  autoInvoiceOnApproval: boolean;
  quotationFooterNotes: string;
  invoiceFooterNotes: string;
  gatePassDisclaimer: string;
  showQrOnPrint?: boolean;
  footerQrCodeUrl?: string;
  footerQrLabel?: string;
  footerBottomText?: string;

  // Hardware & Receipt / Document Printer (Tested Standard from Pharmacy POS)
  printerMode?: "demo" | "windows";
  paperSize?: "58mm" | "80mm" | "A4";
  printerName?: string;
  autoPrint?: boolean;

  // Labor & Rates
  laborHourlyRate: number;
  diagnosticFee: number;
  inspectionFee: number;
  acRechargeFee: number;
  alignmentFee: number;

  // Payroll & Staff
  defaultCommissionRate: number;
  defaultBaseSalary: number;
  overtimeMultiplier: number;
  workingDaysPerMonth: number;
  wpsEmployerId: string;
  defaultPaymentMethod: string;
}

export interface ServiceCatalogItem {
  id: string;
  name: string;
  category: string;
  estimatedHours: number;
  standardRate: number;
}

export const SETTINGS_STORAGE_KEY = "garage_crm_settings_v1";
export const SERVICES_STORAGE_KEY = "garage_crm_services_catalog_v1";

export const defaultSettings: GarageSettings = {
  garageName: "Garage Workshop",
  facilitySubtitle: "Automotive Care & Diagnostics Center",
  ownerName: "Workshop Owner",
  ownerRole: "Garage Owner",
  phone: "",
  whatsapp: "",
  email: "",
  crNumber: "",
  taxNumber: "",
  address: "",
  city: "",
  country: "",
  currency: "USD",
  operatingHours: "Sat – Thu: 8:00 AM – 8:00 PM (Friday Closed)",
  logoUrl: "Garage-crm-logo.png",
  brandColor: DEFAULT_CRM_BRAND_COLOR,

  taxRate: 0,
  invoicePrefix: "INV-",
  workOrderPrefix: "WO-",
  quotationPrefix: "QT-",
  quotationValidityDays: 7,
  paymentTerms: "Due Upon Receipt",
  showLogoOnPrint: true,
  showSignatureLine: true,
  showTaxBreakdown: false,
  autoInvoiceOnApproval: true,
  quotationFooterNotes:
    "This quotation is valid for 15 days from the date of issue. All estimates are subject to final physical inspection. Work will commence upon customer authorization.",
  invoiceFooterNotes:
    "Thank you for choosing Auto Care & Service Hub. All parts and services carry an official 30-day workshop warranty. Payment is due upon delivery.",
  gatePassDisclaimer:
    "The vehicle has passed safety verification inspection and is authorized for release from workshop bays.",
  showQrOnPrint: true,
  footerQrCodeUrl: "",
  footerQrLabel: "Pay online",
  footerBottomText: "",

  // Printer Defaults
  printerMode: "windows",
  paperSize: "A4",
  printerName: "",
  autoPrint: true,

  laborHourlyRate: 150,
  diagnosticFee: 200,
  inspectionFee: 100,
  acRechargeFee: 250,
  alignmentFee: 180,

  defaultCommissionRate: 5,
  defaultBaseSalary: 4500,
  overtimeMultiplier: 1.25,
  workingDaysPerMonth: 26,
  wpsEmployerId: "QNBAQAQA-GARAGE",
  defaultPaymentMethod: "Bank Transfer",
};

export const defaultServicesCatalog: ServiceCatalogItem[] = [
  {
    id: "SRV-001",
    name: "Complete Engine Computer Diagnostics",
    category: "Diagnostics",
    estimatedHours: 1.5,
    standardRate: 200,
  },
  {
    id: "SRV-002",
    name: "Full Brake Pad & Rotor Replacement",
    category: "Brakes",
    estimatedHours: 2.0,
    standardRate: 350,
  },
  {
    id: "SRV-003",
    name: "Air Conditioning Gas Recharge & Leak Test",
    category: "AC & Climate",
    estimatedHours: 1.0,
    standardRate: 250,
  },
  {
    id: "SRV-004",
    name: "4-Wheel Computerized Alignment & Balancing",
    category: "Tyres & Suspension",
    estimatedHours: 1.5,
    standardRate: 180,
  },
  {
    id: "SRV-005",
    name: "Transmission Fluid Flush & Filter Renewal",
    category: "Transmission",
    estimatedHours: 2.5,
    standardRate: 450,
  },
  {
    id: "SRV-006",
    name: "Major Service & 45-Point Vehicle Inspection",
    category: "General Maintenance",
    estimatedHours: 3.0,
    standardRate: 550,
  },
];

type SettingsTab = "profile" | "invoicing" | "services" | "data";

export function SettingsView({ notify }: { notify: (msg: string) => void }) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [settings, setSettings] = useState<GarageSettings>(defaultSettings);
  const [services, setServices] = useState<ServiceCatalogItem[]>(defaultServicesCatalog);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // New service form modal/inline
  const [newServiceName, setNewServiceName] = useState("");
  const [newServiceCategory, setNewServiceCategory] = useState("Mechanical");
  const [newServiceHours, setNewServiceHours] = useState<number>(1.5);
  const [newServiceRate, setNewServiceRate] = useState<number>(200);
  const [showAddServiceForm, setShowAddServiceForm] = useState(false);

  // File import ref
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  // Live Windows Printers (MedKit Pharmacy POS Standard)
  const [printers, setPrinters] = useState<any[]>([]);
  const [testingPrint, setTestingPrint] = useState(false);

  useEffect(() => {
    const fetchPrinters = async () => {
      try {
        const desktop = (window as any).desktopApp || (window as any).electronAPI;
        if (desktop?.getPrinterList) {
          const list = await desktop.getPrinterList();
          if (Array.isArray(list)) {
            setPrinters(list);
          }
        }
      } catch (err) {
        console.warn("Could not retrieve local printers:", err);
      }
    };
    fetchPrinters();
  }, []);

  const handleTestPrint = async () => {
    setTestingPrint(true);
    try {
      const { printThermalOrWindowsReceipt } = await import("../utils/thermalPrinter");
      const sampleReceipt: ReceiptData = {
        storeName: settings.garageName || "AUTO CARE & SERVICE HUB",
        storeAddress: settings.address || "Automotive Care & Diagnostics Center",
        storePhone: settings.phone || "+974 4455 6677",
        storeEmail: settings.email || "services@garageworkspace.com",
        taxNumber: settings.taxNumber || "QA-7749210",
        crNumber: settings.crNumber || "CR-98412-QA",
        invoiceNumber: "TEST-0001",
        date: new Date().toLocaleDateString("en-GB"),
        customer: {
          name: "Walk-in Test Customer",
          phone: "+974 5511 2233",
          vehicle: "Toyota Land Cruiser",
          plate: "QA-99120",
        },
        items: [
          { name: "Synthetic Engine Oil 5W-40 (4L)", quantity: 1, price: 180, subtotal: 180 },
          { name: "OEM Engine Oil Filter", quantity: 1, price: 45, subtotal: 45 },
          { name: "General Periodic Inspection Service", quantity: 1, price: 120, subtotal: 120 },
        ],
        subtotal: 345,
        discount: 0,
        tax: Number(((345 * (settings.taxRate || 0)) / 100).toFixed(2)),
        total: Number((345 + (345 * (settings.taxRate || 0)) / 100).toFixed(2)),
        paidAmount: Number((345 + (345 * (settings.taxRate || 0)) / 100).toFixed(2)),
        changeAmount: 0,
        paymentMethod: "Cash",
        receiptFooter: settings.invoiceFooterNotes || "Thank you for trusting Auto Care & Service Hub!",
        receiptTerms: "All workshop repairs carry 30-day workmanship warranty.",
      };

      const res = await printThermalOrWindowsReceipt({
        receipt: sampleReceipt,
        settings: {
          printerMode: settings.printerMode || "windows",
          paperSize: settings.paperSize || "A4",
          printerName: settings.printerName || "",
          autoPrint: true,
        },
        type: "Test Receipt",
        manual: true,
      });

      if (res.success) {
        notify("Test receipt sent to printer successfully!");
      } else {
        notify(res.reason || "Printer command initiated. Please check printer.");
      }
    } catch (err: any) {
      notify("Printer error: " + (err.message || "Failed to print"));
    } finally {
      setTestingPrint(false);
    }
  };

  // Load persisted settings on mount
  useEffect(() => {
    const isRemote = authService.isRemoteSession();
    try {
      const saved = isRemote
        ? (sessionStorage.getItem('garage_crm_remote_settings_v1') || localStorage.getItem('garage_crm_remote_settings_v1'))
        : localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch (e) {
      console.warn("Could not load settings from storage:", e);
    }

    try {
      const savedServices = localStorage.getItem(SERVICES_STORAGE_KEY);
      if (savedServices) {
        const parsedSrv = JSON.parse(savedServices);
        if (Array.isArray(parsedSrv) && parsedSrv.length > 0) {
          setServices(parsedSrv);
        }
      }
    } catch (e) {
      console.warn("Could not load services catalog:", e);
    }

    // Authoritative Cloud Sync: Fetch settings from MongoDB Atlas
    settingsApi
      .get()
      .then(async (res) => {
        if (res && res.success && res.settings) {
          const remoteData = { ...res.settings };
          let detectedFromCustomLogo: string | undefined;
          const rawLogo = remoteData.logoUrl;
          if (rawLogo && !String(rawLogo).includes('Garage-crm-logo') && (!remoteData.brandColor || remoteData.brandColor === DEFAULT_CRM_BRAND_COLOR)) {
            detectedFromCustomLogo = await extractBrandColorFromImage(rawLogo);
          }

          setSettings((prev) => {
            const merged = {
              ...prev,
              ...remoteData,
              // Preserve local values if DB document has not defined these fields yet
              footerQrCodeUrl: remoteData.footerQrCodeUrl !== undefined ? remoteData.footerQrCodeUrl : prev.footerQrCodeUrl,
              footerQrLabel: remoteData.footerQrLabel !== undefined ? remoteData.footerQrLabel : prev.footerQrLabel,
              footerBottomText: remoteData.footerBottomText !== undefined ? remoteData.footerBottomText : prev.footerBottomText,
              showQrOnPrint: remoteData.showQrOnPrint !== undefined ? remoteData.showQrOnPrint : prev.showQrOnPrint,
              brandColor:
                remoteData.brandColor && remoteData.brandColor !== DEFAULT_CRM_BRAND_COLOR
                  ? remoteData.brandColor
                  : detectedFromCustomLogo || (prev.brandColor && prev.brandColor !== DEFAULT_CRM_BRAND_COLOR ? prev.brandColor : remoteData.brandColor || DEFAULT_CRM_BRAND_COLOR),
            };
            try {
              if (authService.isRemoteSession()) {
                sessionStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(merged));
                if (localStorage.getItem('garage_crm_remote_user_v1') || localStorage.getItem('garage_crm_remote_settings_v1')) {
                  localStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(merged));
                }
              } else {
                localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
              }
              window.dispatchEvent(new CustomEvent("garage-settings-updated", { detail: merged }));
            } catch (_) {}
            return merged;
          });
          if (Array.isArray(res.services) && res.services.length > 0) {
            setServices(res.services);
            try {
              localStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(res.services));
            } catch (_) {}
          }
        }
      })
      .catch((e) => {
        console.warn("Could not load cloud settings:", e);
      });
  }, []);

  const handleChange = (key: keyof GarageSettings, value: any) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      try {
        if (authService.isRemoteSession()) {
          sessionStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(next));
          if (localStorage.getItem('garage_crm_remote_user_v1')) {
            localStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(next));
          }
        } else {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
        }
        window.dispatchEvent(
          new CustomEvent("garage-settings-updated", { detail: next })
        );
      } catch (err) {
        console.warn("Auto sync failed:", err);
      }
      return next;
    });
    setSaveSuccess(false);
  };

  const compressLogoDataUrl = (rawDataUrl: string, fileType: string): Promise<string> => {
    // Keep SVGs or already-compact images untouched
    if (fileType === "image/svg+xml" || rawDataUrl.length <= 55000) {
      return Promise.resolve(rawDataUrl);
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.max(1, Math.round((height * maxDim) / width));
            width = maxDim;
          } else {
            width = Math.max(1, Math.round((width * maxDim) / height));
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const pngOut = canvas.toDataURL("image/png");
        if (pngOut.length <= 55000) {
          resolve(pngOut);
          return;
        }
        const webpOut = canvas.toDataURL("image/webp", 0.84);
        if (webpOut.startsWith("data:image/webp") && webpOut.length <= 55000) {
          resolve(webpOut);
          return;
        }
        // Fill white background for JPEG fallback if transparent PNG/WebP was still too large
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        const jpegOut = canvas.toDataURL("image/jpeg", 0.82);
        resolve(jpegOut.length < rawDataUrl.length ? jpegOut : rawDataUrl);
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      notify("Please select an image file (PNG, JPG, SVG, WebP).");
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      notify("Image size is too large. Please select an image under 4 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (loadEvt) => {
      const dataUrl = loadEvt.target?.result as string;
      if (dataUrl) {
        const optimizedUrl = await compressLogoDataUrl(dataUrl, file.type);
        const detectedColor = await extractBrandColorFromImage(optimizedUrl);
        setSettings((prev) => {
          const next = { ...prev, logoUrl: optimizedUrl, brandColor: detectedColor };
          try {
            if (authService.isRemoteSession()) {
              sessionStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(next));
              if (localStorage.getItem('garage_crm_remote_user_v1')) {
                localStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(next));
              }
            } else {
              localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
            }
            window.dispatchEvent(new CustomEvent("garage-settings-updated", { detail: next }));
          } catch (_) {}
          return next;
        });
        setSaveSuccess(false);
        notify(`Logo & highlight color (${detectedColor.toUpperCase()}) updated! Click 'Save Changes' to save permanently.`);
      }
    };
    reader.readAsDataURL(file);
    // Reset file input so same file can be selected again if needed
    e.target.value = "";
  };

  const handleResetLogo = () => {
    setSettings((prev) => {
      const next = { ...prev, logoUrl: "Garage-crm-logo.png", brandColor: DEFAULT_CRM_BRAND_COLOR };
      try {
        if (authService.isRemoteSession()) {
          sessionStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(next));
          if (localStorage.getItem('garage_crm_remote_user_v1')) {
            localStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(next));
          }
        } else {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
        }
        window.dispatchEvent(new CustomEvent("garage-settings-updated", { detail: next }));
      } catch (_) {}
      return next;
    });
    setSaveSuccess(false);
    notify("Company logo and orange CRM highlight color restored. Click 'Save Changes' to save permanently.");
  };

  const compressQrDataUrl = (rawDataUrl: string, fileType: string): Promise<string> => {
    if (fileType === "image/svg+xml" || rawDataUrl.length <= 85000) {
      return Promise.resolve(rawDataUrl);
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 240;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.max(1, Math.round((height * maxDim) / width));
            width = maxDim;
          } else {
            width = Math.max(1, Math.round((width * maxDim) / height));
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const pngOut = canvas.toDataURL("image/png");
        if (pngOut.length <= 85000) {
          resolve(pngOut);
          return;
        }
        const webpOut = canvas.toDataURL("image/webp", 0.9);
        resolve(webpOut.startsWith("data:image/webp") && webpOut.length < rawDataUrl.length ? webpOut : pngOut);
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  };

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImageExt = /\.(png|jpe?g|svg|webp|gif|bmp|ico|avif|tiff?)$/i.test(file.name || "");
    if (!file.type.startsWith("image/") && !isImageExt) {
      notify("Please select a valid image file for QR code (PNG, JPG, SVG, WebP, etc.).");
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      notify("QR image is too large. Please select an image under 4 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (loadEvt) => {
      const dataUrl = loadEvt.target?.result as string;
      if (dataUrl) {
        const optimizedQr = await compressQrDataUrl(dataUrl, file.type);
        handleChange("footerQrCodeUrl", optimizedQr);
        if (settings.showQrOnPrint === false) {
          handleChange("showQrOnPrint", true);
        }
        notify("QR code image updated! Click 'Save Changes' to save permanently.");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleRemoveQr = () => {
    handleChange("footerQrCodeUrl", "");
    notify("QR code removed. Click 'Save Changes' to save permanently.");
  };

  // Security Verification Modal State (Settings require user password to save or reset)
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'save' | 'reset' | null>(null);
  const [securityPassword, setSecurityPassword] = useState('');
  const [showSecurityPassword, setShowSecurityPassword] = useState(false);
  const [securityError, setSecurityError] = useState('');
  const [verifyingSecurity, setVerifyingSecurity] = useState(false);

  const currentUser = authService.getCurrentUser();

  const handleSave = () => {
    setPendingAction('save');
    setSecurityPassword('');
    setSecurityError('');
    setSecurityModalOpen(true);
  };

  const handleResetDefaults = () => {
    setPendingAction('reset');
    setSecurityPassword('');
    setSecurityError('');
    setSecurityModalOpen(true);
  };

  const executeVerifiedAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!securityPassword) {
      setSecurityError('Please enter your account password to verify.');
      return;
    }

    setVerifyingSecurity(true);
    setSecurityError('');

    try {
      const isValid = await authService.verifyPassword(securityPassword);
      if (!isValid) {
        setSecurityError('Incorrect password! Verification failed. Settings were NOT changed.');
        setVerifyingSecurity(false);
        return;
      }

      // Password verified successfully!
      if (pendingAction === 'save') {
        setIsSaving(true);
        const payloadSettings: any = { ...settings };
        delete payloadSettings._id;
        delete payloadSettings.__v;
        delete payloadSettings.createdAt;
        delete payloadSettings.updatedAt;

        // Sync to Cloud MongoDB Atlas so all PCs and restarts retain exact QR, footer & workshop settings
        let persistedSettings: any = payloadSettings;
        try {
          const saveRes: any = await settingsApi.save(payloadSettings, services);
          if (saveRes?.settings) {
            persistedSettings = { ...defaultSettings, ...payloadSettings, ...saveRes.settings };
          }
        } catch (cloudErr: any) {
          setIsSaving(false);
          setSecurityError(
            cloudErr?.message ||
              'Failed to sync settings to cloud database. Please try a smaller logo or QR image or check your connection.'
          );
          notify('Failed to save settings to cloud database.');
          return;
        }

        setSettings(persistedSettings);
        if (authService.isRemoteSession()) {
          sessionStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(persistedSettings));
          if (localStorage.getItem('garage_crm_remote_user_v1')) {
            localStorage.setItem('garage_crm_remote_settings_v1', JSON.stringify(persistedSettings));
          }
        } else {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(persistedSettings));
          localStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(services));
        }

        window.dispatchEvent(
          new CustomEvent("garage-settings-updated", { detail: persistedSettings })
        );

        setSaveSuccess(true);
        notify("Workshop settings verified and synced to cloud successfully.");
        setTimeout(() => setSaveSuccess(false), 3000);
        setIsSaving(false);
      } else if (pendingAction === 'reset') {
        setSettings(defaultSettings);
        setServices(defaultServicesCatalog);
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(defaultSettings));
        localStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(defaultServicesCatalog));
        window.dispatchEvent(
          new CustomEvent("garage-settings-updated", { detail: defaultSettings })
        );
        try {
          await settingsApi.save(defaultSettings, defaultServicesCatalog);
        } catch (_) {}
        notify("Workshop configuration verified and reset to factory defaults.");
      }

      setSecurityModalOpen(false);
      setSecurityPassword('');
    } catch (err: any) {
      setSecurityError(err.message || 'Verification error occurred.');
    } finally {
      setVerifyingSecurity(false);
    }
  };

  // Add new service item
  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim()) return;

    const newItem: ServiceCatalogItem = {
      id: `SRV-${String(services.length + 1).padStart(3, "0")}`,
      name: newServiceName.trim(),
      category: newServiceCategory,
      estimatedHours: Number(newServiceHours || 1),
      standardRate: Number(newServiceRate || 100),
    };

    const updated = [...services, newItem];
    setServices(updated);
    localStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("garage_services_updated", { detail: updated }));
    setNewServiceName("");
    setShowAddServiceForm(false);
    notify(`Service "${newItem.name}" added to garage catalog.`);
  };

  const handleDeleteService = (id: string) => {
    const updated = services.filter((s) => s.id !== id);
    setServices(updated);
    localStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("garage_services_updated", { detail: updated }));
    notify("Service removed from catalog.");
  };

  // Export Complete Backup JSON
  const handleExportBackup = () => {
    try {
      const backupData = {
        exportedAt: new Date().toISOString(),
        version: "2.0.0",
        settings,
        services,
        invoices: JSON.parse(localStorage.getItem("garage-pos-invoices") || "[]"),
        workOrders: JSON.parse(localStorage.getItem("garage_crm_work_orders_v1") || "[]"),
        quotations: JSON.parse(localStorage.getItem("garage_crm_quotations_v1") || "[]"),
        customers: JSON.parse(localStorage.getItem("garage_crm_customers_v1") || "[]"),
        vehicles: JSON.parse(localStorage.getItem("garage_crm_vehicles_v1") || "[]"),
        mechanics: JSON.parse(localStorage.getItem("garage_crm_mechanics_v1") || "[]"),
        salaries: JSON.parse(localStorage.getItem("garage_crm_mechanic_salaries_v1") || "[]"),
        partsInventory: JSON.parse(localStorage.getItem("garage_crm_parts_inventory_v1") || "[]"),
        sequences: {
          wo: localStorage.getItem("garage_work_order_seq"),
          inv: localStorage.getItem("garage_invoice_seq"),
          qt: localStorage.getItem("garage_quotation_seq"),
        },
      };

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute(
        "download",
        `garage-crm-backup-${new Date().toISOString().split("T")[0]}.json`
      );
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      notify("Complete CRM database backup downloaded successfully.");
    } catch (e: any) {
      console.error("Backup failed:", e);
      notify("Failed to generate backup JSON: " + e.message);
    }
  };

  // Restore Backup JSON
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!json || typeof json !== "object") {
          throw new Error("Invalid backup JSON format.");
        }

        if (json.settings) {
          setSettings(json.settings);
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(json.settings));
          window.dispatchEvent(new CustomEvent("garage-settings-updated", { detail: json.settings }));
        }
        if (Array.isArray(json.services)) {
          setServices(json.services);
          localStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(json.services));
          window.dispatchEvent(new CustomEvent("garage_services_updated", { detail: json.services }));
        }
        if (Array.isArray(json.invoices)) {
          localStorage.setItem("garage-pos-invoices", JSON.stringify(json.invoices));
        }
        if (Array.isArray(json.workOrders)) {
          localStorage.setItem("garage_crm_work_orders_v1", JSON.stringify(json.workOrders));
        }
        if (Array.isArray(json.quotations)) {
          localStorage.setItem("garage_crm_quotations_v1", JSON.stringify(json.quotations));
        }
        if (Array.isArray(json.customers)) {
          localStorage.setItem("garage_crm_customers_v1", JSON.stringify(json.customers));
        }
        if (Array.isArray(json.vehicles)) {
          localStorage.setItem("garage_crm_vehicles_v1", JSON.stringify(json.vehicles));
        }
        if (Array.isArray(json.mechanics)) {
          localStorage.setItem("garage_crm_mechanics_v1", JSON.stringify(json.mechanics));
        }
        if (Array.isArray(json.salaries)) {
          localStorage.setItem("garage_crm_mechanic_salaries_v1", JSON.stringify(json.salaries));
        }
        if (Array.isArray(json.partsInventory)) {
          localStorage.setItem("garage_crm_parts_inventory_v1", JSON.stringify(json.partsInventory));
        }
        if (json.sequences) {
          if (json.sequences.wo) localStorage.setItem("garage_work_order_seq", json.sequences.wo);
          if (json.sequences.inv) localStorage.setItem("garage_invoice_seq", json.sequences.inv);
          if (json.sequences.qt) localStorage.setItem("garage_quotation_seq", json.sequences.qt);
        }

        notify("Backup data restored successfully! Refreshing dashboard...");
        setTimeout(() => window.location.reload(), 1500);
      } catch (err: any) {
        console.error("Restore failed:", err);
        notify("Failed to restore backup: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Approximate Storage Calculation
  const getStorageSizeKB = () => {
    let total = 0;
    for (let x in localStorage) {
      if (localStorage.hasOwnProperty(x)) {
        total += ((localStorage[x].length + x.length) * 2);
      }
    }
    return (total / 1024).toFixed(1);
  };

  useEffect(() => {
    if (!securityModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !verifyingSecurity) {
        e.stopPropagation();
        setSecurityModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [securityModalOpen, verifyingSecurity]);

  return (
    <main
      className="settings-page"
      style={{
        width: "100%",
        maxWidth: "100%",
        margin: 0,
        padding: "16px 20px 60px",
        color: "#14213a",
        boxSizing: "border-box",
      }}
    >
      {/* Header */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          marginBottom: "16px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, #ff631c, #ea580c)",
              display: "grid",
              placeItems: "center",
              color: "#ffffff",
              boxShadow: "0 4px 12px rgba(234, 88, 12, 0.25)",
            }}
          >
            <Sliders size={22} />
          </div>
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: "22px",
                fontWeight: 700,
                color: "#17223a",
              }}
            >
              Settings &amp; Workshop Configuration
            </h1>
            <p style={{ margin: "2px 0 0", color: "#667995", fontSize: "11.5px" }}>
              Configure garage profile, branding, invoice terms, labor rates, and database backups.
            </p>
          </div>
        </div>

        {/* Global Save Button */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            onClick={handleResetDefaults}
            style={{
              height: "38px",
              padding: "0 14px",
              background: "#ffffff",
              border: "1px solid #dfe5ee",
              borderRadius: "8px",
              color: "#64748b",
              fontSize: "12px",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              cursor: "pointer",
            }}
          >
            <RotateCcw size={14} />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            style={{
              height: "38px",
              padding: "0 18px",
              background: saveSuccess
                ? "linear-gradient(110deg, #16a34a, #15803d)"
                : "linear-gradient(110deg, #ff631c, #ea580c)",
              border: 0,
              borderRadius: "8px",
              color: "#ffffff",
              fontSize: "12.5px",
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
              boxShadow: saveSuccess
                ? "0 2px 8px rgba(22, 163, 74, 0.3)"
                : "0 2px 8px rgba(234, 88, 12, 0.3)",
              transition: "all 0.2s ease",
            }}
          >
            {isSaving ? (
              <RefreshCw size={15} className="animate-spin" />
            ) : saveSuccess ? (
              <Check size={16} />
            ) : (
              <Save size={15} />
            )}
            <span>{isSaving ? "Saving..." : saveSuccess ? "Saved Successfully" : "Save Changes"}</span>
          </button>
        </div>
      </header>

      {/* Navigation Sub-Tabs Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "6px",
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "10px",
          marginBottom: "16px",
          overflowX: "auto",
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "7px",
            border: 0,
            fontSize: "12.5px",
            fontWeight: 700,
            cursor: "pointer",
            background: activeTab === "profile" ? "#ff631c" : "transparent",
            color: activeTab === "profile" ? "#ffffff" : "#475569",
            transition: "all 0.15s ease",
            whiteSpace: "nowrap",
          }}
        >
          <Building2 size={16} />
          <span>Workshop Profile</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("invoicing")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "7px",
            border: 0,
            fontSize: "12.5px",
            fontWeight: 700,
            cursor: "pointer",
            background: activeTab === "invoicing" ? "#ff631c" : "transparent",
            color: activeTab === "invoicing" ? "#ffffff" : "#475569",
            transition: "all 0.15s ease",
            whiteSpace: "nowrap",
          }}
        >
          <Receipt size={16} />
          <span>Invoicing, POS &amp; Tax</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("services")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "7px",
            border: 0,
            fontSize: "12.5px",
            fontWeight: 700,
            cursor: "pointer",
            background: activeTab === "services" ? "#ff631c" : "transparent",
            color: activeTab === "services" ? "#ffffff" : "#475569",
            transition: "all 0.15s ease",
            whiteSpace: "nowrap",
          }}
        >
          <Wrench size={16} />
          <span>Labor &amp; Service Rates</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("data")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "7px",
            border: 0,
            fontSize: "12.5px",
            fontWeight: 700,
            cursor: "pointer",
            background: activeTab === "data" ? "#ff631c" : "transparent",
            color: activeTab === "data" ? "#ffffff" : "#475569",
            transition: "all 0.15s ease",
            whiteSpace: "nowrap",
          }}
        >
          <Database size={16} />
          <span>Backup &amp; System Health</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: WORKSHOP PROFILE & BRANDING                                        */}
      {/* ========================================================================= */}
      {activeTab === "profile" && (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Card 1: Branding & Identity */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "16px",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: "10px",
              }}
            >
              <Building2 size={18} style={{ color: "#ea580c" }} />
              <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#172640" }}>
                Workshop Branding &amp; Commercial Identity
              </h2>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "16px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Garage / Business Name *
                </label>
                <input
                  type="text"
                  value={settings.garageName}
                  onChange={(e) => handleChange("garageName", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    fontWeight: 600,
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Facility / Branch Subtitle
                </label>
                <input
                  type="text"
                  value={settings.facilitySubtitle}
                  onChange={(e) => handleChange("facilitySubtitle", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Commercial Registration (CR No) *
                </label>
                <input
                  type="text"
                  value={settings.crNumber}
                  onChange={(e) => handleChange("crNumber", e.target.value)}
                  placeholder="e.g. CR-98412-QA"
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Tax Identification / TIN Number
                </label>
                <input
                  type="text"
                  value={settings.taxNumber}
                  onChange={(e) => handleChange("taxNumber", e.target.value)}
                  placeholder="e.g. QA-7749210"
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>



              <div
                style={{
                  gridColumn: "1 / -1",
                  marginTop: "6px",
                  padding: "16px",
                  background: "#f8fafc",
                  borderRadius: "8px",
                  border: "1px dashed #cbd5e1",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "20px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  <div
                    style={{
                      width: "80px",
                      height: "80px",
                      borderRadius: "8px",
                      background: "#ffffff",
                      border: "1px solid #e2e8f0",
                      display: "grid",
                      placeItems: "center",
                      overflow: "hidden",
                      padding: "4px",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                    }}
                  >
                    <img
                      src={
                        settings.logoUrl?.startsWith("data:")
                          ? settings.logoUrl
                          : `${import.meta.env.BASE_URL}${settings.logoUrl || "Garage-crm-logo-light.png"}`
                      }
                      alt="Workshop Logo Preview"
                      style={{
                        maxWidth: "100%",
                        maxHeight: "100%",
                        objectFit: "contain",
                      }}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}Garage-crm-logo-light.png`;
                      }}
                    />
                  </div>
                  <div>
                    <strong style={{ display: "block", fontSize: "13px", color: "#1e293b", fontWeight: 700 }}>
                      Official Company Logo
                    </strong>
                    <span style={{ fontSize: "11px", color: "#64748b", display: "block", marginTop: "2px" }}>
                      Upload image from your computer (PNG, JPG, SVG). Automatically updates on Splash Screen, Sidepanel, Quotations, POS &amp; Invoices.
                    </span>
                    <div style={{ display: "flex", gap: "10px", marginTop: "10px", alignItems: "center" }}>
                      <button
                        type="button"
                        onClick={() => logoFileInputRef.current?.click()}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "6px 14px",
                          borderRadius: "6px",
                          background: "#ff631c",
                          color: "#ffffff",
                          fontSize: "12px",
                          fontWeight: 600,
                          border: 0,
                          cursor: "pointer",
                          boxShadow: "0 2px 5px rgba(255, 99, 28, 0.25)",
                        }}
                      >
                        <Upload size={14} />
                        <span>Upload Logo from Computer</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleResetLogo}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          background: "#ffffff",
                          color: "#64748b",
                          fontSize: "12px",
                          fontWeight: 600,
                          border: "1px solid #cbd5e1",
                          cursor: "pointer",
                        }}
                      >
                        <RotateCcw size={13} />
                        <span>Reset Logo</span>
                      </button>

                      <input
                        ref={logoFileInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={handleLogoUpload}
                      />
                    </div>
                  </div>
                </div>

                <div style={{ minWidth: "220px", flex: "1 1 240px", maxWidth: "340px" }}>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#64748b", marginBottom: "4px" }}>
                    Logo Image Source / Path (Optional)
                  </label>
                  <input
                    type="text"
                    value={settings.logoUrl?.startsWith("data:") ? "[Uploaded Custom Logo File]" : settings.logoUrl}
                    onChange={(e) => {
                      if (e.target.value !== "[Uploaded Custom Logo File]") {
                        handleChange("logoUrl", e.target.value);
                      }
                    }}
                    placeholder="Garage-crm-logo-light.png"
                    style={{
                      width: "100%",
                      height: "34px",
                      padding: "0 10px",
                      border: "1px solid #dfe5ee",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#1e293b",
                      background: "#ffffff",
                      outline: "none",
                    }}
                  />
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "8px", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#52647f" }}>
                      Document Highlight Color:
                    </span>
                    <input
                      type="color"
                      value={settings.brandColor || DEFAULT_CRM_BRAND_COLOR}
                      onChange={(e) => handleChange("brandColor", e.target.value)}
                      title="Auto-detected from logo (click to customize)"
                      style={{
                        width: "28px",
                        height: "24px",
                        padding: "0",
                        border: "1px solid #cbd5e1",
                        borderRadius: "4px",
                        background: "transparent",
                        cursor: "pointer",
                      }}
                    />
                    <span
                      style={{
                        fontSize: "10.5px",
                        fontWeight: 700,
                        color: "#334155",
                        fontFamily: "monospace",
                      }}
                    >
                      {(settings.brandColor || DEFAULT_CRM_BRAND_COLOR).toUpperCase()}
                    </span>
                    <span style={{ fontSize: "10px", color: "#64748b" }}>
                      (Auto-matches logo)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Contact, Address & Management */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "16px",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: "10px",
              }}
            >
              <MapPin size={18} style={{ color: "#ea580c" }} />
              <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#172640" }}>
                Contact Details &amp; Physical Workshop Location
              </h2>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "16px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Workshop Telephone / Hotline *
                </label>
                <input
                  type="text"
                  value={settings.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Customer WhatsApp / Support Mobile
                </label>
                <input
                  type="text"
                  value={settings.whatsapp}
                  onChange={(e) => handleChange("whatsapp", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Official Email Address *
                </label>
                <input
                  type="email"
                  value={settings.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "6px" }}>
                  Operating Schedule / Working Hours (Select Days &amp; Time or Type Custom)
                </label>
                <ScheduleBuilderControl
                  value={settings.operatingHours}
                  onChange={(val) => handleChange("operatingHours", val)}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Workshop Physical Address (Prints on Invoices &amp; Gate Passes) *
                </label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) => handleChange("address", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: INVOICING, POS & TAX CONFIGURATION                                 */}
      {/* ========================================================================= */}
      {activeTab === "invoicing" && (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "16px",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: "10px",
              }}
            >
              <Receipt size={18} style={{ color: "#ea580c" }} />
              <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#172640" }}>
                Billing, Document Prefixes &amp; Tax Policy
              </h2>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "16px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Default VAT / Sales Tax Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={settings.taxRate}
                  onChange={(e) => handleChange("taxRate", Number(e.target.value))}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
                <span style={{ fontSize: "10.5px", color: "#64748b" }}>
                  Set to 0% for standard Qatar domestic automotive repair
                </span>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Invoice Sequence Prefix
                </label>
                <input
                  type="text"
                  value={settings.invoicePrefix}
                  onChange={(e) => handleChange("invoicePrefix", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Work Order Sequence Prefix
                </label>
                <input
                  type="text"
                  value={settings.workOrderPrefix}
                  onChange={(e) => handleChange("workOrderPrefix", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Quotation Sequence Prefix
                </label>
                <input
                  type="text"
                  value={settings.quotationPrefix}
                  onChange={(e) => handleChange("quotationPrefix", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Quotation Validity (Days)
                </label>
                <CustomDropdown
                  value={String(settings.quotationValidityDays)}
                  onChange={(val) => handleChange("quotationValidityDays", Number(val))}
                  options={[
                    { value: "7", label: "7 Calendar Days" },
                    { value: "14", label: "14 Calendar Days" },
                    { value: "30", label: "30 Calendar Days" },
                  ]}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Default Payment Terms
                </label>
                <CustomDropdown
                  value={settings.paymentTerms}
                  onChange={(val) => handleChange("paymentTerms", val)}
                  options={[
                    { value: "Due Upon Receipt", label: "Due Upon Receipt" },
                    { value: "Net 15 Days", label: "Net 15 Days (Corporate Account)" },
                    { value: "Net 30 Days", label: "Net 30 Days (Fleet Contract)" },
                  ]}
                />
              </div>
            </div>

            {/* Checkbox Toggles */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "12px",
                marginTop: "20px",
                padding: "14px",
                background: "#f8fafc",
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
              }}
            >
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px" }}>
                <input
                  type="checkbox"
                  checked={settings.showLogoOnPrint}
                  onChange={(e) => handleChange("showLogoOnPrint", e.target.checked)}
                  style={{ accentColor: "#ff631c", width: "16px", height: "16px" }}
                />
                <span style={{ fontWeight: 600, color: "#1e293b" }}>
                  Print Company Logo on Invoices &amp; Quotations
                </span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px" }}>
                <input
                  type="checkbox"
                  checked={settings.showSignatureLine}
                  onChange={(e) => handleChange("showSignatureLine", e.target.checked)}
                  style={{ accentColor: "#ff631c", width: "16px", height: "16px" }}
                />
                <span style={{ fontWeight: 600, color: "#1e293b" }}>
                  Include Customer Sign-off Block on Gate Pass
                </span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px" }}>
                <input
                  type="checkbox"
                  checked={settings.autoInvoiceOnApproval}
                  onChange={(e) => handleChange("autoInvoiceOnApproval", e.target.checked)}
                  style={{ accentColor: "#ff631c", width: "16px", height: "16px" }}
                />
                <span style={{ fontWeight: 600, color: "#1e293b" }}>
                  Auto-create Tax Invoice when Quotation is Approved
                </span>
              </label>
            </div>

            {/* Terms and Footers Textarea */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "16px", marginTop: "18px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Standard Quotation Terms &amp; Footer Notes
                </label>
                <textarea
                  rows={3}
                  value={settings.quotationFooterNotes || ""}
                  onChange={(e) => handleChange("quotationFooterNotes", e.target.value)}
                  placeholder="Enter quotation validity, estimate disclaimer, or terms..."
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12px",
                    color: "#1e293b",
                    outline: "none",
                    fontFamily: "inherit",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Standard Invoice Warranty &amp; Footer Terms
                </label>
                <textarea
                  rows={3}
                  value={settings.invoiceFooterNotes || ""}
                  onChange={(e) => handleChange("invoiceFooterNotes", e.target.value)}
                  placeholder="Enter invoice warranty and payment terms..."
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12px",
                    color: "#1e293b",
                    outline: "none",
                    fontFamily: "inherit",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Gate Pass Security Disclaimer
                </label>
                <textarea
                  rows={3}
                  value={settings.gatePassDisclaimer || ""}
                  onChange={(e) => handleChange("gatePassDisclaimer", e.target.value)}
                  placeholder="Enter gate exit clearance and handover disclaimer..."
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12px",
                    color: "#1e293b",
                    outline: "none",
                    fontFamily: "inherit",
                  }}
                />
              </div>
            </div>

            {/* Document Bottom QR Code & Editable Footer Payment Text */}
            <div
              style={{
                marginTop: "20px",
                padding: "16px",
                background: "#f8fafc",
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
                <div>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>
                    Document Bottom QR Code &amp; Payment / Footer Text
                  </div>
                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                    Displayed cleanly at the bottom of every Invoice, Quotation, Gate Pass, and POS Receipt.
                  </div>
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px" }}>
                  <input
                    type="checkbox"
                    checked={settings.showQrOnPrint !== false}
                    onChange={(e) => handleChange("showQrOnPrint", e.target.checked)}
                    style={{ accentColor: "#ff631c", width: "16px", height: "16px" }}
                  />
                  <span style={{ fontWeight: 600, color: "#1e293b" }}>
                    Show QR &amp; Bottom Section on Documents
                  </span>
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "18px", alignItems: "start" }}>
                {/* QR Image Upload + Label */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: "180px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <div
                      style={{
                        width: "76px",
                        height: "76px",
                        borderRadius: "8px",
                        border: "1px dashed #cbd5e1",
                        background: "#ffffff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                        flexShrink: 0,
                      }}
                    >
                      {settings.footerQrCodeUrl ? (
                        <img
                          src={settings.footerQrCodeUrl}
                          alt="Footer QR"
                          style={{ width: "100%", height: "100%", objectFit: "contain", padding: "4px" }}
                        />
                      ) : (
                        <span style={{ fontSize: "10px", color: "#94a3b8", textAlign: "center", padding: "6px" }}>
                          No QR
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "6px 10px",
                          background: "#0f172a",
                          color: "#ffffff",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Upload size={13} />
                        <span>{settings.footerQrCodeUrl ? "Change QR" : "Upload QR"}</span>
                        <input
                          type="file"
                          accept="image/*,.svg,.png,.jpg,.jpeg,.webp,.gif,.bmp,.ico"
                          onChange={handleQrUpload}
                          style={{ display: "none" }}
                        />
                      </label>
                      {settings.footerQrCodeUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveQr}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "5px",
                            padding: "5px 10px",
                            background: "#fee2e2",
                            color: "#b91c1c",
                            border: "1px solid #fecaca",
                            borderRadius: "6px",
                            fontSize: "11px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Remove QR
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "4px" }}>
                      QR Caption Text
                    </label>
                    <input
                      type="text"
                      value={settings.footerQrLabel ?? "Pay online"}
                      onChange={(e) => handleChange("footerQrLabel", e.target.value)}
                      placeholder="e.g. Pay online"
                      style={{
                        width: "100%",
                        padding: "6px 8px",
                        border: "1px solid #dfe5ee",
                        borderRadius: "6px",
                        fontSize: "12px",
                        color: "#1e293b",
                        background: "#ffffff",
                        outline: "none",
                      }}
                    />
                  </div>
                </div>

                {/* Editable Multi-line Footer Text */}
                <div>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                    Bottom Payment / Bank / Custom Footer Text (Editable)
                  </label>
                  <textarea
                    rows={4}
                    value={settings.footerBottomText || ""}
                    onChange={(e) => handleChange("footerBottomText", e.target.value)}
                    placeholder={"Bank: Example Bank   Account No.: 12345678\nAccount Holder: Garage Name   IBAN: ...\nOr scan the QR code using your phone's camera."}
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      border: "1px solid #dfe5ee",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#1e293b",
                      background: "#ffffff",
                      outline: "none",
                      fontFamily: "inherit",
                      lineHeight: 1.5,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card: Hardware & Receipt / Document Printer (Tested from Pharmacy POS) */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "16px",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: "10px",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Printer size={18} style={{ color: "#ea580c" }} />
                <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#172640" }}>
                  Hardware &amp; Receipt / Document Printer
                </h2>
              </div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "3px 10px",
                  borderRadius: "20px",
                  background: "#f0fdf4",
                  color: "#16a34a",
                  border: "1px solid #bbf7d0",
                }}
              >
                Direct Windows Spooler Ready
              </span>
            </div>

            <p style={{ margin: "0 0 16px 0", fontSize: "12px", color: "#64748b", lineHeight: 1.5 }}>
              Configure your A4 laser/inkjet office printer (or optional thermal receipt printer).
              Works directly with Windows drivers for A4 quotations, tax invoices, gate passes, and POS billing invoices.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "16px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Printer Mode
                </label>
                <select
                  value={settings.printerMode || "windows"}
                  onChange={(e) => handleChange("printerMode", e.target.value as "windows" | "demo")}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                    background: "#ffffff",
                  }}
                >
                  <option value="windows">Windows Direct System Spooler (Silent Driver)</option>
                  <option value="demo">Demo / Interactive Print Dialog</option>
                </select>
                <span style={{ fontSize: "10.5px", color: "#64748b" }}>
                  "Windows" mode prints directly to your USB/LAN hardware printer.
                </span>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Paper Size / Document Format
                </label>
                <select
                  value={settings.paperSize || "A4"}
                  onChange={(e) => handleChange("paperSize", e.target.value as "58mm" | "80mm" | "A4")}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                    background: "#ffffff",
                  }}
                >
                  <option value="A4">A4 Full Sheet (Standard Laser / Inkjet — Default)</option>
                  <option value="80mm">80mm Thermal Receipt (Workshop Roll)</option>
                  <option value="58mm">58mm Thermal Receipt (Compact Mini Roll)</option>
                </select>
                <span style={{ fontSize: "10.5px", color: "#64748b" }}>
                  Standard office printer format is A4 Full Sheet (210mm × 297mm).
                </span>
              </div>

              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "5px" }}>
                  <label style={{ fontSize: "11px", fontWeight: 600, color: "#52647f" }}>
                    Installed Windows Printer Device
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      const desktop = (window as any).desktopApp || (window as any).electronAPI;
                      if (desktop?.getPrinterList) {
                        const list = await desktop.getPrinterList();
                        if (Array.isArray(list)) setPrinters(list);
                        notify("Printer list refreshed (" + (list?.length || 0) + " detected)");
                      }
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#ea580c",
                      fontSize: "10.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    Refresh List
                  </button>
                </div>
                <select
                  value={settings.printerName || ""}
                  onChange={(e) => handleChange("printerName", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    color: "#1e293b",
                    outline: "none",
                    background: "#ffffff",
                  }}
                >
                  <option value="">Default Windows Printer (System Default)</option>
                  {printers.map((p: any) => (
                    <option key={p.name} value={p.name}>
                      {p.name} {p.isDefault ? "(Default)" : ""}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: "10.5px", color: "#64748b" }}>
                  {printers.length > 0
                    ? `${printers.length} live printer(s) connected to this computer.`
                    : "Using Windows system default printer."}
                </span>
              </div>
            </div>

            <div
              style={{
                marginTop: "16px",
                paddingTop: "16px",
                borderTop: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "10px",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#334155",
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(settings.autoPrint)}
                  onChange={(e) => handleChange("autoPrint", e.target.checked)}
                  style={{
                    width: "17px",
                    height: "17px",
                    accentColor: "#ea580c",
                    cursor: "pointer",
                  }}
                />
                <span>Automatically print receipt immediately when POS checkout payment completes</span>
              </label>

              <button
                type="button"
                onClick={handleTestPrint}
                disabled={testingPrint}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 18px",
                  borderRadius: "7px",
                  border: "1px solid #ea580c",
                  background: "#fff7ed",
                  color: "#ea580c",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: testingPrint ? "wait" : "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                <Printer size={15} />
                <span>{testingPrint ? "Printing Test Receipt..." : "Send Test Print Receipt"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: LABOR & SERVICE RATES CATALOG                                      */}
      {/* ========================================================================= */}
      {activeTab === "services" && (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Base rates cards */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "16px",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: "10px",
              }}
            >
              <Wrench size={18} style={{ color: "#ea580c" }} />
              <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#172640" }}>
                Default Workshop Hourly &amp; Diagnostic Charges
              </h2>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "14px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Standard Labor Rate (QAR / Hr) *
                </label>
                <input
                  type="number"
                  min="50"
                  step="10"
                  value={settings.laborHourlyRate}
                  onChange={(e) => handleChange("laborHourlyRate", Number(e.target.value))}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0f172a",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Computer Diagnostics Fee (QAR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={settings.diagnosticFee}
                  onChange={(e) => handleChange("diagnosticFee", Number(e.target.value))}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0f172a",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  AC Recharge &amp; Test (QAR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={settings.acRechargeFee}
                  onChange={(e) => handleChange("acRechargeFee", Number(e.target.value))}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0f172a",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#52647f", marginBottom: "5px" }}>
                  Wheel Alignment Charge (QAR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={settings.alignmentFee}
                  onChange={(e) => handleChange("alignmentFee", Number(e.target.value))}
                  style={{
                    width: "100%",
                    height: "36px",
                    padding: "0 10px",
                    border: "1px solid #dfe5ee",
                    borderRadius: "6px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0f172a",
                    outline: "none",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Service catalog management table */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "16px",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: "10px",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#172640" }}>
                  Standard Workshop Services Catalog ({services.length} services)
                </h2>
                <p style={{ margin: "2px 0 0", fontSize: "11px", color: "#64748b" }}>
                  Pre-configured services automatically suggested in New Intake &amp; Quotations
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddServiceForm(!showAddServiceForm)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 14px",
                  borderRadius: "6px",
                  background: "#ff631c",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: 600,
                  border: 0,
                  cursor: "pointer",
                }}
              >
                <Plus size={14} />
                <span>Add Service</span>
              </button>
            </div>

            {/* Inline add service form */}
            {showAddServiceForm && (
              <form
                onSubmit={handleAddService}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "10px",
                  padding: "14px",
                  background: "#fff7ed",
                  border: "1px solid #fed7aa",
                  borderRadius: "8px",
                  marginBottom: "16px",
                  alignItems: "flex-end",
                }}
              >
                <div>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#9a3412", marginBottom: "4px" }}>
                    Service Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Engine Valve Clearance Adjustment"
                    value={newServiceName}
                    onChange={(e) => setNewServiceName(e.target.value)}
                    style={{ width: "100%", height: "34px", padding: "0 8px", borderRadius: "5px", border: "1px solid #fdba74", fontSize: "12px" }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#9a3412", marginBottom: "4px" }}>
                    Category
                  </label>
                  <input
                    type="text"
                    value={newServiceCategory}
                    onChange={(e) => setNewServiceCategory(e.target.value)}
                    style={{ width: "100%", height: "34px", padding: "0 8px", borderRadius: "5px", border: "1px solid #fdba74", fontSize: "12px" }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#9a3412", marginBottom: "4px" }}>
                    Est. Hours
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={newServiceHours}
                    onChange={(e) => setNewServiceHours(Number(e.target.value))}
                    style={{ width: "100%", height: "34px", padding: "0 8px", borderRadius: "5px", border: "1px solid #fdba74", fontSize: "12px" }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#9a3412", marginBottom: "4px" }}>
                    Rate (QAR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={newServiceRate}
                    onChange={(e) => setNewServiceRate(Number(e.target.value))}
                    style={{ width: "100%", height: "34px", padding: "0 8px", borderRadius: "5px", border: "1px solid #fdba74", fontSize: "12px" }}
                  />
                </div>

                <button
                  type="submit"
                  style={{
                    height: "34px",
                    padding: "0 14px",
                    borderRadius: "5px",
                    background: "#ea580c",
                    color: "#ffffff",
                    border: 0,
                    fontWeight: 600,
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  Save Item
                </button>
              </form>
            )}

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", textAlign: "left", color: "#64748b" }}>
                    <th style={{ padding: "8px 10px", fontWeight: 600 }}>Code</th>
                    <th style={{ padding: "8px 10px", fontWeight: 600 }}>Service Description</th>
                    <th style={{ padding: "8px 10px", fontWeight: 600 }}>Department</th>
                    <th style={{ padding: "8px 10px", fontWeight: 600 }}>Est. Time</th>
                    <th style={{ padding: "8px 10px", fontWeight: 600 }}>Standard Charge</th>
                    <th style={{ padding: "8px 10px", fontWeight: 600, textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((srv) => (
                    <tr key={srv.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "8px 10px", fontWeight: 700, color: "#475569" }}>{srv.id}</td>
                      <td style={{ padding: "8px 10px", fontWeight: 600, color: "#0f172a" }}>{srv.name}</td>
                      <td style={{ padding: "8px 10px" }}>
                        <span style={{ padding: "2px 7px", borderRadius: "4px", background: "#f1f5f9", fontSize: "11px", color: "#475569" }}>
                          {srv.category}
                        </span>
                      </td>
                      <td style={{ padding: "8px 10px", color: "#64748b" }}>{srv.estimatedHours} hrs</td>
                      <td style={{ padding: "8px 10px", fontWeight: 700, color: "#ea580c" }}>
                        QAR {srv.standardRate.toFixed(2)}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        <button
                          type="button"
                          onClick={() => handleDeleteService(srv.id)}
                          style={{
                            background: "transparent",
                            border: 0,
                            color: "#dc2626",
                            cursor: "pointer",
                            padding: "4px",
                          }}
                          title="Delete Service"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: BACKUP, RESTORE & SYSTEM HEALTH                                    */}
      {/* ========================================================================= */}
      {activeTab === "data" && (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Backup & restore card */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "16px",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: "10px",
              }}
            >
              <Database size={18} style={{ color: "#ea580c" }} />
              <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#172640" }}>
                Database Backup &amp; Instant Snapshot Restoration
              </h2>
            </div>

            <p style={{ margin: "0 0 16px", fontSize: "12px", color: "#64748b" }}>
              Export a standalone snapshot of all workshop invoices, work orders, customers, vehicles,
              mechanics, and stock items. Backups can be archived or restored instantly on any device.
            </p>

            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={handleExportBackup}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 18px",
                  borderRadius: "7px",
                  background: "linear-gradient(110deg, #ff631c, #ea580c)",
                  color: "#ffffff",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  border: 0,
                  cursor: "pointer",
                  boxShadow: "0 2px 6px rgba(234, 88, 12, 0.25)",
                }}
              >
                <Download size={15} />
                <span>Export Full CRM Backup (JSON)</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 18px",
                  borderRadius: "7px",
                  background: "#f8fafc",
                  color: "#1e293b",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  border: "1px solid #cbd5e1",
                  cursor: "pointer",
                }}
              >
                <Upload size={15} />
                <span>Restore Backup From File</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                style={{ display: "none" }}
                onChange={handleImportBackup}
              />
            </div>
          </div>

          {/* System storage diagnostic card */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "16px",
                borderBottom: "1px solid #f1f5f9",
                paddingBottom: "10px",
              }}
            >
              <HardDrive size={18} style={{ color: "#2563eb" }} />
              <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#172640" }}>
                System Diagnostics &amp; Storage Footprint
              </h2>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "12px",
              }}
            >
              <div style={{ padding: "12px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                <span style={{ fontSize: "11px", color: "#64748b" }}>Local Storage Cache</span>
                <strong style={{ display: "block", fontSize: "16px", color: "#0f172a", marginTop: "2px" }}>
                  {getStorageSizeKB()} KB Used
                </strong>
                <span style={{ fontSize: "10px", color: "#16a34a" }}>Healthy (under 5 MB limit)</span>
              </div>

              <div style={{ padding: "12px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                <span style={{ fontSize: "11px", color: "#64748b" }}>Active Database Engine</span>
                <strong style={{ display: "block", fontSize: "16px", color: "#0f172a", marginTop: "2px" }}>
                  MongoDB Atlas
                </strong>
                <span style={{ fontSize: "10px", color: "#16a34a" }}>● Cloud Synced</span>
              </div>

              <div style={{ padding: "12px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                <span style={{ fontSize: "11px", color: "#64748b" }}>Application Version</span>
                <strong style={{ display: "block", fontSize: "16px", color: "#0f172a", marginTop: "2px" }}>
                  Vertexia Garage CRM Suite — Version 2.0.2
                </strong>
                <span style={{ fontSize: "10px", color: "#64748b" }}>Publisher: Vertexia (v2.0.2)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Security Password Verification Dialog */}
      {securityModalOpen && createPortal(
        <div
          className="modal-backdrop"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: "100vw",
            height: "100vh",
            margin: 0,
            backgroundColor: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            zIndex: 999999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            overflowY: "auto",
          }}
          onClick={() => !verifyingSecurity && setSecurityModalOpen(false)}
        >
          <div
            style={{
              margin: "auto",
              position: "relative",
              flexShrink: 0,
              background: "#ffffff",
              borderRadius: "14px",
              width: "100%",
              maxWidth: "460px",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              border: "1px solid #e2e8f0",
              overflow: "hidden",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <header
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "16px 20px",
                borderBottom: "1px solid #e2e8f0",
                background: "#fafbfc",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "9px",
                    background: "linear-gradient(135deg, #ff631c, #ea580c)",
                    display: "grid",
                    placeItems: "center",
                    color: "#ffffff",
                    boxShadow: "0 4px 10px rgba(234, 88, 12, 0.25)",
                  }}
                >
                  <Lock size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#17223a" }}>
                    Security Verification Required
                  </h3>
                  <p style={{ margin: "2px 0 0", color: "#667995", fontSize: "10.5px" }}>
                    {pendingAction === "reset" ? "Resetting configuration" : "Updating workshop settings"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                disabled={verifyingSecurity}
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "6px",
                  border: "1px solid #e2e8f0",
                  background: "#ffffff",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  color: "#64748b",
                }}
              >
                <X size={15} />
              </button>
            </header>

            <form onSubmit={executeVerifiedAction} style={{ padding: "20px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  background: "#fff8f3",
                  border: "1px solid #ffd8c4",
                  marginBottom: "16px",
                }}
              >
                <ShieldAlert size={20} style={{ color: "#ea580c", flexShrink: 0 }} />
                <p style={{ margin: 0, fontSize: "11px", color: "#9a3412", lineHeight: 1.45 }}>
                  Enter your login password (<strong>@{currentUser?.username || "owner"}</strong>) to authorize changes to workshop settings.
                </p>
              </div>

              {securityError && (
                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: "6px",
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#dc2626",
                    fontSize: "11.5px",
                    marginBottom: "14px",
                    fontWeight: 500,
                  }}
                >
                  {securityError}
                </div>
              )}

              <div style={{ marginBottom: "18px" }}>
                <label
                  style={{
                    display: "block",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#334155",
                    marginBottom: "6px",
                  }}
                >
                  Account Login Password *
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showSecurityPassword ? "text" : "password"}
                    required
                    autoFocus
                    value={securityPassword}
                    onChange={(e) => setSecurityPassword(e.target.value)}
                    placeholder="Enter your password..."
                    style={{
                      width: "100%",
                      height: "36px",
                      padding: "0 34px 0 10px",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      fontSize: "12px",
                      color: "#1e293b",
                      outline: "none",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecurityPassword(!showSecurityPassword)}
                    style={{
                      position: "absolute",
                      right: "8px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "#64748b",
                      cursor: "pointer",
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    {showSecurityPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  gap: "8px",
                }}
              >
                <button
                  type="button"
                  onClick={() => setSecurityModalOpen(false)}
                  disabled={verifyingSecurity}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    color: "#475569",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={verifyingSecurity}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "8px 18px",
                    borderRadius: "6px",
                    border: "none",
                    background: "linear-gradient(110deg, #ff631c, #f04c08)",
                    fontSize: "11.5px",
                    fontWeight: 700,
                    cursor: "pointer",
                    color: "#ffffff",
                    boxShadow: "0 4px 10px rgba(234, 88, 12, 0.25)",
                  }}
                >
                  {verifyingSecurity ? (
                    <span>Verifying...</span>
                  ) : (
                    <>
                      <Check size={14} />
                      <span>{pendingAction === "reset" ? "Authorize Reset" : "Verify & Save Settings"}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </main>
  );
}

export default SettingsView;
