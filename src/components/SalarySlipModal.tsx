import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Printer,
  Wrench,
} from "lucide-react";
import { SalaryPaymentData } from "./PaySalaryModal";

interface SalarySlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  slip: SalaryPaymentData | null;
}

export const SalarySlipModal: React.FC<SalarySlipModalProps> = ({
  isOpen,
  onClose,
  slip,
}) => {
  // Always call all hooks unconditionally at top level (React Rules of Hooks)
  const docSettings = React.useMemo(() => {
    try {
      const saved = localStorage.getItem("garage_crm_settings_v1");
      return saved ? JSON.parse(saved) : null;
    } catch (_) {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !slip) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, slip, onClose]);

  if (!isOpen || !slip) return null;

  const handlePrint = () => {
    window.print();
  };

  const currencyCode = (docSettings?.currency && docSettings.currency !== "USD") ? docSettings.currency : "QAR";
  const money = (val: any) => {
    const num = typeof val === "number" ? val : parseFloat(val);
    const safeNum = isNaN(num) ? 0 : num;
    return `${currencyCode} ${safeNum.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const safeMonth = slip.month || "Unknown";
  const safeSlipNo = slip.slipNo || `SLIP-${safeMonth.replace(/\s+/g, "")}-01`;
  const safeBaseSalary = Number(slip.baseSalary || 0);
  const safeBonus = Number(slip.bonus || 0);
  const safeDeductions = Number(slip.deductions || 0);
  const safeNetSalary = Number(
    slip.netSalary != null ? slip.netSalary : Math.max(0, safeBaseSalary + safeBonus - safeDeductions)
  );

  return createPortal(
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
      onClick={onClose}
    >
      <div
        className="salary-slip-dialog"
        style={{
          margin: "auto",
          position: "relative",
          flexShrink: 0,
          background: "#ffffff",
          borderRadius: "14px",
          width: "min(760px, 94vw)",
          maxWidth: "min(760px, 94vw)",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 50px -12px rgba(15, 23, 42, 0.25)",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Actions (Hidden in print) */}
        <header
          className="no-print"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 22px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span
              style={{
                fontSize: "13px",
                fontWeight: 700,
                color: "#0f172a",
              }}
            >
              Salary Pay Slip Voucher
            </span>
            <span
              style={{
                padding: "2px 8px",
                borderRadius: "4px",
                fontSize: "11px",
                fontWeight: 600,
                background: slip.status === "Paid" ? "#ecfdf5" : "#fff7ed",
                color: slip.status === "Paid" ? "#059669" : "#ea580c",
                border: `1px solid ${slip.status === "Paid" ? "#a7f3d0" : "#ffedd5"}`,
              }}
            >
              {slip.status}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              onClick={handlePrint}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 14px",
                borderRadius: "6px",
                border: "1px solid #dfe5ee",
                background: "#ffffff",
                color: "#1e293b",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Printer size={14} style={{ color: "#ea580c" }} />
              <span>Print Voucher</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              style={{
                background: "#f1f5f9",
                border: 0,
                width: "30px",
                height: "30px",
                borderRadius: "6px",
                display: "grid",
                placeItems: "center",
                color: "#64748b",
                cursor: "pointer",
              }}
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Printable Voucher Content */}
        <div
          id="printable-salary-slip"
          style={{
            padding: "20px 24px",
            overflowY: "auto",
            overflowX: "hidden",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            background: "#ffffff",
            boxSizing: "border-box",
            width: "100%",
          }}
        >
          {/* Workshop Header */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              borderBottom: "2px solid #0f172a",
              paddingBottom: "16px",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "6px",
                    background: "#ea580c",
                    color: "#ffffff",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <Wrench size={16} />
                </span>
                <h1
                  style={{
                    margin: 0,
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#0f172a",
                    letterSpacing: "-0.3px",
                  }}
                >
                  {docSettings?.garageName || "Automotive Care & Workshop Facility"}
                </h1>
              </div>
              <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#64748b" }}>
                {docSettings?.facilitySubtitle || docSettings?.address || "Main Garage Workshop & Service Facility"}
              </p>
              <p style={{ margin: "2px 0 0", fontSize: "11px", color: "#64748b" }}>
                {[
                  docSettings?.phone ? `Tel: ${docSettings.phone}` : null,
                  docSettings?.crNumber ? `CR No: ${docSettings.crNumber}` : null,
                  docSettings?.email || "support@garageworkspace.com",
                ].filter(Boolean).join(" • ")}
              </p>
            </div>

            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: 800,
                  color: "#ea580c",
                  textTransform: "uppercase",
                  letterSpacing: "1px",
                }}
              >
                PAYROLL SLIP
              </div>
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#0f172a",
                  marginTop: "2px",
                }}
              >
                {safeSlipNo}
              </div>
              <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                Month: <strong>{safeMonth}</strong>
              </div>
            </div>
          </div>

          {/* Employee & Payment Metadata Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "16px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
              padding: "14px 16px",
              fontSize: "12px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>Technician Name:</span>
                <strong style={{ color: "#0f172a" }}>{slip.mechanicName || "Technician"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>Specialty / Role:</span>
                <strong style={{ color: "#0f172a" }}>{slip.role || "Specialist"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>Technician ID:</span>
                <strong style={{ color: "#0f172a" }}>{slip.mechanicId || "—"}</strong>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>Payment Date:</span>
                <strong style={{ color: "#0f172a" }}>{slip.paymentDate || "—"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>Payment Mode:</span>
                <strong style={{ color: "#0f172a" }}>{slip.paymentMethod || "Cash"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>Transaction Ref:</span>
                <strong style={{ color: "#0f172a" }}>{slip.reference || "N/A (Cash/WPS)"}</strong>
              </div>
            </div>
          </div>

          {/* Detailed Itemized Earnings & Deductions */}
          <div style={{ width: "100%", overflowX: "hidden" }}>
            <table
              style={{
                width: "100%",
                tableLayout: "fixed",
                borderCollapse: "collapse",
                fontSize: "12.5px",
                border: "1px solid #cbd5e1",
              }}
            >
              <thead>
                <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                  <th style={{ width: "46%", padding: "9px 12px", textAlign: "left", fontWeight: 600 }}>Description</th>
                  <th style={{ width: "27%", padding: "9px 12px", textAlign: "right", fontWeight: 600, whiteSpace: "nowrap" }}>
                    Earnings ({currencyCode})
                  </th>
                  <th style={{ width: "27%", padding: "9px 12px", textAlign: "right", fontWeight: 600, whiteSpace: "nowrap" }}>
                    Deductions ({currencyCode})
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "9px 12px", color: "#1e293b", wordBreak: "break-word" }}>Basic Monthly Salary</td>
                  <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: 600, color: "#0f172a", whiteSpace: "nowrap" }}>
                    {money(safeBaseSalary)}
                  </td>
                  <td style={{ padding: "9px 12px", textAlign: "right", color: "#94a3b8" }}>—</td>
                </tr>

                {safeBonus > 0 && (
                  <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                    <td style={{ padding: "9px 12px", color: "#1e293b", wordBreak: "break-word" }}>
                      Overtime & Performance Incentive
                    </td>
                    <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: 600, color: "#16a34a", whiteSpace: "nowrap" }}>
                      + {money(safeBonus)}
                    </td>
                    <td style={{ padding: "9px 12px", textAlign: "right", color: "#94a3b8" }}>—</td>
                  </tr>
                )}

                {safeDeductions > 0 && (
                  <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                    <td style={{ padding: "9px 12px", color: "#1e293b", wordBreak: "break-word" }}>
                      Absence / Advance Deductions
                    </td>
                    <td style={{ padding: "9px 12px", textAlign: "right", color: "#94a3b8" }}>—</td>
                    <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: 600, color: "#dc2626", whiteSpace: "nowrap" }}>
                      - {money(safeDeductions)}
                    </td>
                  </tr>
                )}

                {/* Subtotals & Net Pay */}
                <tr style={{ background: "#f8fafc", borderTop: "2px solid #cbd5e1" }}>
                  <td style={{ padding: "9px 12px", fontWeight: 700, color: "#0f172a" }}>
                    Gross Total / Deductions
                  </td>
                  <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap" }}>
                    {money(safeBaseSalary + safeBonus)}
                  </td>
                  <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: 700, color: "#dc2626", whiteSpace: "nowrap" }}>
                    {money(safeDeductions)}
                  </td>
                </tr>

                {/* Net Disbursed Highlight */}
                <tr style={{ background: "#fff7ed", borderTop: "1.5px solid #fdba74" }}>
                  <td
                    style={{
                      padding: "11px 12px",
                      fontSize: "13.5px",
                      fontWeight: 800,
                      color: "#ea580c",
                      letterSpacing: "0.2px",
                    }}
                  >
                    NET SALARY DISBURSED
                  </td>
                  <td
                    colSpan={2}
                    style={{
                      padding: "11px 12px",
                      textAlign: "right",
                      fontSize: "15.5px",
                      fontWeight: 800,
                      color: "#ea580c",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {money(safeNetSalary)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Notes if any */}
          {slip.notes && (
            <div
              style={{
                fontSize: "11.5px",
                color: "#475569",
                background: "#f8fafc",
                padding: "8px 12px",
                borderRadius: "6px",
                border: "1px solid #e2e8f0",
              }}
            >
              <strong>Remarks:</strong> {slip.notes}
            </div>
          )}

          {/* Signatures Section */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "40px",
              marginTop: "20px",
              paddingTop: "20px",
              borderTop: "1px dashed #cbd5e1",
            }}
          >
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  height: "40px",
                  borderBottom: "1px solid #94a3b8",
                  marginBottom: "6px",
                }}
              />
              <span style={{ fontSize: "11.5px", color: "#475569", fontWeight: 600 }}>
                Technician / Employee Signature
              </span>
            </div>

            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  height: "40px",
                  borderBottom: "1px solid #94a3b8",
                  marginBottom: "6px",
                }}
              />
              <span style={{ fontSize: "11.5px", color: "#475569", fontWeight: 600 }}>
                Authorized Garage Manager Signature
              </span>
            </div>
          </div>
        </div>

        {/* Modal Bottom Print Button (Hidden in print) */}
        <footer
          className="no-print"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: "10px",
            padding: "12px 22px",
            borderTop: "1px solid #e2e8f0",
            background: "#f8fafc",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "7px 16px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              color: "#334155",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrint}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "7px 18px",
              borderRadius: "8px",
              border: 0,
              background: "linear-gradient(110deg, #ff631c, #ea580c)",
              color: "#ffffff",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: "pointer",
              boxShadow: "0 2px 6px rgba(234, 88, 12, 0.25)",
            }}
          >
            <Printer size={14} />
            <span>Print Pay Slip</span>
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
};
