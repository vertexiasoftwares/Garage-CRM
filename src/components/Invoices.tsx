import { useEffect, useMemo, useState } from "react";
import { invoicesApi, mechanicsApi } from "../lib/api";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import ViewInfoModal, { type ViewInfoTarget } from "./ViewInfoModal";
import { CustomDropdown } from "./CustomDropdown";
import { DateRangeFilter, type DateFilterValue, matchesDateFilter } from "./DateRangeFilter";
import {
  AlertCircle,
  Activity,
  CarFront,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Download,
  Eye,
  FileText,
  Package,
  Printer,
  Search,
  RotateCcw,
  Share2,
  Trash2,
  Wrench,
} from "lucide-react";
import { downloadA4DocumentPdf, getDocumentAccentCssVars, readStoredDocSettings, resolveDocumentTermsText } from "../utils/documentPdf";
import CleanA4Footer from "./CleanA4Footer";
import CleanA4HeaderBoxes from "./CleanA4HeaderBoxes";

type InvoiceStatus = "Pending" | "Paid" | "Overdue" | "Partial" | "Returned" | "Partially Returned";
type InvoiceItem = { name: string; quantity: number; unitPrice: number };
type Invoice = {
  id: string;
  customer: string;
  phone: string;
  email: string;
  vehicle: string;
  year: string;
  plate: string;
  workOrder: string;
  service: string;
  detail: string;
  status: InvoiceStatus;
  date: string;
  dueDate: string;
  amount: number;
  discount: number;
  advisor: string;
  items: InvoiceItem[];
  type?: string;
};

const initialInvoices: Invoice[] = [];

const statusClass: Record<string, string> = {
  Pending: "pending",
  Paid: "paid",
  Overdue: "overdue",
  Partial: "partial",
  Returned: "pending",
  "Partially Returned": "pending",
};

function Invoices(props: { notify: (message: string) => void; onCreate?: (initialTab?: string, invoiceId?: string) => void; refreshTrigger?: number }) {
  const { notify, refreshTrigger, onCreate } = props;
  const [invoices, setInvoices] = useState(initialInvoices);
  const [invoiceTypeTab, setInvoiceTypeTab] = useState<'Service' | 'Parts'>('Service');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({ type: 'today' });
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [advisorFilter, setAdvisorFilter] = useState("All Service Advisors");
  const [page, setPage] = useState(1);
  const [deleteModalInvoice, setDeleteModalInvoice] = useState<Invoice | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewInfoTarget, setViewInfoTarget] = useState<ViewInfoTarget | null>(null);
  const [docSettings, setDocSettings] = useState<any>(() => readStoredDocSettings());

  const currencyCode = docSettings?.currency || "USD";
  const money = (value: number) => `${currencyCode} ${(Number(value) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const [availableMechanics, setAvailableMechanics] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("garage_crm_mechanics_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((m: any) => m.name || m.fullName).filter(Boolean);
        }
      }
    } catch (_) {}
    return [];
  });

  useEffect(() => {
    const loadMechanics = () => {
      try {
        const saved = localStorage.getItem("garage_crm_mechanics_v1");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setAvailableMechanics(parsed.map((m: any) => m.name || m.fullName).filter(Boolean));
            return;
          }
        }
      } catch (_) {}
      mechanicsApi
        .getAll({ limit: 100 })
        .then((res) => {
          if (res.data && Array.isArray(res.data) && res.data.length > 0) {
            setAvailableMechanics(res.data.map((m: any) => m.name || m.fullName).filter(Boolean));
          } else {
            setAvailableMechanics([]);
          }
        })
        .catch(() => setAvailableMechanics([]));
    };
    loadMechanics();
    window.addEventListener("garage_mechanics_updated", loadMechanics);
    window.addEventListener("storage", loadMechanics);
    window.addEventListener("focus", loadMechanics);
    return () => {
      window.removeEventListener("garage_mechanics_updated", loadMechanics);
      window.removeEventListener("storage", loadMechanics);
      window.removeEventListener("focus", loadMechanics);
    };
  }, []);

  useEffect(() => {
    const onSettings = (e: any) => {
      if (e.detail) setDocSettings(e.detail);
      else setDocSettings(readStoredDocSettings());
    };
    window.addEventListener('garage-settings-updated', onSettings);
    window.addEventListener('garage-auth-changed', onSettings);
    return () => {
      window.removeEventListener('garage-settings-updated', onSettings);
      window.removeEventListener('garage-auth-changed', onSettings);
    };
  }, []);

  useEffect(() => {
    invoicesApi.getAll({ limit: 100 })
      .then((res) => {
        const backendList: Invoice[] = res.data || [];
        // Merge with local POS invoices so POS counter sales always appear
        try {
          const localPos = JSON.parse(localStorage.getItem('garage-pos-invoices') || '[]');
          if (Array.isArray(localPos) && localPos.length > 0) {
            const existingIds = new Set(backendList.map(inv => inv.id));
            const convertedLocal: Invoice[] = localPos.filter(pos => !existingIds.has(pos.id)).map(pos => ({
              id: pos.id,
              customer: pos.customer?.name || 'Direct Customer',
              phone: pos.customer?.phone || '',
              email: '',
              vehicle: pos.customer?.vehicle || 'Over The Counter',
              year: '2024',
              plate: pos.customer?.plate || '-',
              workOrder: 'POS',
              service: 'Parts Sale (POS)',
              detail: `${pos.items?.length || 0} part(s) sold over-the-counter`,
              status: pos.status || 'Paid',
              date: pos.date || new Date().toLocaleDateString('en-GB'),
              dueDate: pos.date || new Date().toLocaleDateString('en-GB'),
              amount: pos.total || 0,
              discount: 0,
              advisor: 'Main Counter',
              items: (pos.items || []).map((it: any) => ({
                name: it.name || `Part #${it.productId}`,
                quantity: it.quantity || 1,
                unitPrice: it.price || 0,
              })),
              type: 'Parts',
            }));
            const combined = [...convertedLocal, ...backendList];
            const seenInv = new Set<string>();
            const dedupedInv = combined.filter((item: any) => {
              const key = item.workOrder && item.workOrder !== 'POS'
                ? `${item.customer}_${item.workOrder}`.toLowerCase()
                : item.id || item.invoiceId;
              if (seenInv.has(key)) return false;
              seenInv.add(key);
              return true;
            });
            setInvoices(dedupedInv);
            return;
          }
        } catch {}
        const seenInv = new Set<string>();
        const dedupedBackend = backendList.filter((item: any) => {
          const key = item.workOrder && item.workOrder !== 'POS'
            ? `${item.customer}_${item.workOrder}`.toLowerCase()
            : item.id || item.invoiceId;
          if (seenInv.has(key)) return false;
          seenInv.add(key);
          return true;
        });
        setInvoices(dedupedBackend);
      })
      .catch((err) => {
        console.warn("Could not fetch invoices from backend:", err);
      });
  }, [refreshTrigger]);

  const filteredInvoices = useMemo(() => invoices.filter((invoice) => {
    const isParts = invoice.type === 'Parts' || invoice.service?.toLowerCase().includes('part') || invoice.workOrder === 'POS';
    const matchesType = invoiceTypeTab === 'Parts' ? isParts : !isParts;
    const matchesSearch = `${invoice.id} ${invoice.customer} ${invoice.vehicle} ${invoice.service} ${invoice.detail} ${invoice.workOrder}`.toLowerCase().includes(search.trim().toLowerCase());
    const matchesStatus = statusFilter === "All Status" || invoice.status === statusFilter;
    const matchesAdvisor = advisorFilter === "All Service Advisors" || invoice.advisor === advisorFilter;
    const matchesDate = matchesDateFilter(invoice.date || (invoice as any).created_at, dateFilter);
    return matchesType && matchesSearch && matchesStatus && matchesAdvisor && matchesDate;
  }), [advisorFilter, invoices, search, statusFilter, invoiceTypeTab, dateFilter]);
  const pageCount = Math.max(1, Math.ceil(filteredInvoices.length / 10));
  const currentPage = Math.min(page, pageCount);
  const pageInvoices = filteredInvoices.slice((currentPage - 1) * 10, currentPage * 10);
  const selectedInvoice = filteredInvoices.find((invoice) => invoice.id === selectedId) ?? filteredInvoices[0] ?? invoices.find((invoice) => invoice.id === selectedId);
  const counts = {
    total: invoices.length,
    paid: invoices.filter((inv) => inv.status === "Paid").length,
    pending: invoices.filter((inv) => inv.status === "Pending" || inv.status === "Partial").length,
    overdue: invoices.filter((inv) => inv.status === "Overdue").length,
    parts: invoices.filter((inv) => inv.type === 'Parts' || inv.service?.toLowerCase().includes('part') || inv.workOrder === 'POS').length,
    service: invoices.filter((inv) => inv.type !== 'Parts' && !inv.service?.toLowerCase().includes('part') && inv.workOrder !== 'POS').length,
  };

  const markPaid = (targetInvoiceId?: string) => {
    const targetId = targetInvoiceId || selectedInvoice?.id;
    if (!targetId) return;
    const target = invoices.find((inv) => inv.id === targetId);
    if (!target || target.status === "Paid") return;

    setInvoices((current) => current.map((invoice) => invoice.id === targetId ? { ...invoice, status: "Paid" } : invoice));

    // Sync markPaid to MongoDB Atlas
    invoicesApi.markPaid(targetId).catch((err) => console.warn("MarkPaid sync error:", err));

    notify(`${targetId} marked paid.`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteModalInvoice) return;
    setIsDeleting(true);
    try {
      await invoicesApi.delete(deleteModalInvoice.id);
      setInvoices((current) => current.filter((inv) => inv.id !== deleteModalInvoice.id));
      if (selectedId === deleteModalInvoice.id) setSelectedId("");
      notify(`Invoice ${deleteModalInvoice.id} deleted successfully.`);
      setDeleteModalInvoice(null);
    } catch (err: any) {
      notify(`Failed to delete invoice: ${err.message || "Unknown error"}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDownloadInvoicePdf = (invoice: Invoice) => {
    const isParts =
      invoice.type === "Parts" ||
      invoice.service?.toLowerCase().includes("part") ||
      invoice.workOrder === "POS";
    const taxRate = typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0;
    const taxAmount = (invoice.amount * taxRate) / 100;
    const grandTotal = invoice.amount + taxAmount - (invoice.discount || 0);
    const items =
      invoice.items && invoice.items.length > 0
        ? invoice.items.map((item) => ({
            description: item.name,
            qty: item.quantity,
            unitPrice: item.unitPrice,
            total: item.quantity * item.unitPrice,
          }))
        : [
            {
              description: invoice.service || "Automotive Service & Repair",
              qty: 1,
              unitPrice: invoice.amount,
              total: invoice.amount,
            },
          ];

    downloadA4DocumentPdf(
      {
        type: isParts ? "pos-invoice" : "invoice",
        documentNumber: invoice.id,
        date: invoice.date || new Date().toLocaleDateString("en-GB"),
        validUntilOrDueDate: invoice.dueDate || undefined,
        validUntilLabel: "Due Date",
        workOrderNumber: invoice.workOrder || undefined,
        status: invoice.status,
        currency: currencyCode,
        customer: {
          name: invoice.customer || "Walk-in Customer",
          phone: invoice.phone,
          email: invoice.email,
        },
        vehicle: {
          name: invoice.vehicle,
          year: invoice.year,
          plate: invoice.plate,
        },
        advisor: invoice.advisor,
        scopeOrComplaint: [invoice.service, invoice.detail].filter(Boolean).join(" · "),
        items,
        subtotal: invoice.amount,
        discount: invoice.discount || 0,
        taxRate,
        taxAmount,
        total: grandTotal,
        terms: resolveDocumentTermsText("invoice", docSettings),
        docSettings,
      },
      notify
    );
  };

  return (
    <main className="invoice-management">
      <header className="invoice-page-heading no-print">
        <div className="invoice-page-title">
          <span><FileText size={25} /></span>
          <div><h1>Invoices</h1><p>Manage customer invoices, payments, and billing records.</p></div>
        </div>
      </header>
      <section className="invoice-metrics no-print" aria-label="Invoice summary">
        <article><span className="invoice-metric-icon blue"><FileText size={20} /></span><div><strong>{counts.total}</strong><small>Total Invoices</small></div><Activity size={23} className="invoice-spark blue-text" /></article>
        <article><span className="invoice-metric-icon green"><CircleCheck size={20} /></span><div><strong>{counts.paid}</strong><small>Paid</small></div><Activity size={23} className="invoice-spark green-text" /></article>
        <article><span className="invoice-metric-icon orange"><Clock3 size={20} /></span><div><strong>{counts.pending}</strong><small>Pending</small></div><Activity size={23} className="invoice-spark orange-text" /></article>
        <article><span className="invoice-metric-icon red"><AlertCircle size={20} /></span><div><strong>{counts.overdue}</strong><small>Overdue</small></div><Activity size={23} className="invoice-spark red-text" /></article>
      </section>

      {/* Invoice Type Tabs (Service, Parts) */}
      <div className="invoice-type-tabs no-print" role="tablist" aria-label="Filter invoice types">
        <button
          type="button"
          role="tab"
          aria-selected={invoiceTypeTab === 'Service'}
          className={`invoice-type-tab-btn ${invoiceTypeTab === 'Service' ? 'active' : ''}`}
          onClick={() => { setInvoiceTypeTab('Service'); setPage(1); }}
        >
          <Wrench size={16} />
          <span>Service Invoices</span>
          <span className="count-pill">{counts.service}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={invoiceTypeTab === 'Parts'}
          className={`invoice-type-tab-btn ${invoiceTypeTab === 'Parts' ? 'active' : ''}`}
          onClick={() => { setInvoiceTypeTab('Parts'); setPage(1); }}
        >
          <Package size={16} />
          <span>Parts Invoices (POS)</span>
          <span className="count-pill">{counts.parts}</span>
        </button>
      </div>

      <div className="invoice-management-layout no-print">
        <section className="invoice-list-card">
          <div className="invoice-filters">
            <label className="invoice-search"><Search size={16} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by invoice number, customer name, vehicle..." aria-label="Search invoices" /></label>
            <CustomDropdown
              value={statusFilter}
              onChange={(val) => { setStatusFilter(val); setPage(1); }}
              ariaLabel="Filter by invoice status"
              options={[
                { value: "All Status", label: "All Status" },
                { value: "Paid", label: "Paid", badge: "Completed", badgeColor: "green" },
                { value: "Pending", label: "Pending", badge: "Awaiting", badgeColor: "orange" },
                { value: "Partial", label: "Partial", badge: "Partially Paid", badgeColor: "blue" },
                { value: "Overdue", label: "Overdue", badge: "Action Required", badgeColor: "red" },
              ]}
            />
            <DateRangeFilter value={dateFilter} onChange={(df) => { setDateFilter(df); setPage(1); }} />
            <CustomDropdown
              value={advisorFilter}
              onChange={(val) => { setAdvisorFilter(val); setPage(1); }}
              ariaLabel="Filter by service advisor"
              options={["All Service Advisors", ...availableMechanics]}
            />
          </div>
          <div className="invoice-table-scroll">
            <table className="invoice-management-table">
              <thead>
                <tr>
                  <th style={{ width: "35px" }}>#</th>
                  <th style={{ width: "115px" }}>Invoice No.</th>
                  <th style={{ width: "130px" }}>Customer</th>
                  <th style={{ width: "185px", minWidth: "165px" }}>Vehicle</th>
                  <th style={{ width: "175px", minWidth: "150px" }}>Related To / Service Type</th>
                  <th style={{ width: "105px" }}>Status</th>
                  <th style={{ width: "110px" }}>Created Date</th>
                  <th style={{ width: "115px", textAlign: "right" }}>Total ({currencyCode})</th>
                  <th style={{ width: "86px" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageInvoices.map((invoice, index) => {
                  const isParts = invoice.type === 'Parts' || invoice.service?.toLowerCase().includes('part') || invoice.workOrder === 'POS';
                  return (
                    <tr key={invoice.id} className={selectedInvoice?.id === invoice.id ? "selected" : ""} onClick={() => setSelectedId(invoice.id)}>
                      <td>{(currentPage - 1) * 10 + index + 1}</td>
                      <td><button className="invoice-id-link" onClick={(event) => { event.stopPropagation(); setSelectedId(invoice.id); }}>{invoice.id}</button></td>
                      <td><strong>{invoice.customer}</strong></td>
                      <td>
                        <span className="invoice-vehicle-cell">
                          <CarFront size={22} />
                          <span>
                            <strong>{invoice.vehicle}</strong>
                            <small>{invoice.year} · {invoice.plate}</small>
                          </span>
                        </span>
                      </td>
                      <td style={{ minWidth: "150px", maxWidth: "210px", wordBreak: "break-word", lineHeight: 1.35 }}>
                        <span style={{ fontWeight: 600, color: "#1e293b", display: "block" }}>{invoice.service}</span>
                        <small className="invoice-muted-line">{isParts ? 'Counter Parts Sale' : `Work Order #${invoice.workOrder}`}</small>
                      </td>
                      <td><span className={`invoice-status-badge ${statusClass[invoice.status] || 'pending'}`}>{invoice.status}</span></td>
                      <td>{invoice.date}</td>
                      <td className="invoice-amount" style={{ textAlign: "right" }}>{money(invoice.amount)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                          <button
                            className="quote-row-view"
                            aria-label={`View info for ${invoice.id}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedId(invoice.id);
                              setViewInfoTarget({ type: "invoice", data: invoice });
                            }}
                            title="Preview / View Invoice"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            className="quote-row-view"
                            aria-label={`Download PDF ${invoice.id}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedId(invoice.id);
                              handleDownloadInvoicePdf(invoice);
                            }}
                            title="Download A4 PDF"
                          >
                            <Download size={14} />
                          </button>
                          {isParts && (
                            <button
                              className="quote-row-view"
                              aria-label={`Return items from ${invoice.id}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                if (onCreate) {
                                  onCreate('returns', invoice.id);
                                } else {
                                  notify(`Switch to POS Returns to refund invoice ${invoice.id}`);
                                }
                              }}
                              title="Process Return"
                            >
                              <RotateCcw size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredInvoices.length === 0 && <tr><td colSpan={9} className="invoice-empty">No invoices match the selected filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <footer className="invoice-table-footer"><span>Showing {filteredInvoices.length ? (currentPage - 1) * 10 + 1 : 0} to {Math.min(currentPage * 10, filteredInvoices.length)} of {filteredInvoices.length} invoices</span><div><button aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>{Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => <button key={pageNumber} className={currentPage === pageNumber ? "active" : ""} aria-label={`Page ${pageNumber}`} aria-current={currentPage === pageNumber ? "page" : undefined} onClick={() => setPage(pageNumber)}>{pageNumber}</button>)}<button aria-label="Next page" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button></div></footer>
        </section>
        {selectedInvoice && (
          <aside className="intake-preview-card invoice-paper-preview-aside" style={{ background: "#ffffff", borderRadius: "12px", border: "1px solid #e2e8f0", padding: "14px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
            {/* Top Preview Status Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "10px",
                padding: "8px 12px",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "7px", color: "#ff631c", fontWeight: 700, fontSize: "12px" }}>
                <FileText size={15} />
                <span>Invoice Document Preview</span>
              </div>
              <span className={`invoice-status-badge ${statusClass[selectedInvoice.status]}`} style={{ margin: 0 }}>
                {selectedInvoice.status}
              </span>
            </div>

            {/* Paper Document matching Quotations & New Intake */}
            <article className="intake-preview-paper" style={{ borderRadius: "8px", border: "1px solid #e2e8f0", boxShadow: "0 1px 4px rgba(0,0,0,0.03)", padding: "14px" }}>
              <header className="intake-paper-header" style={{ alignItems: "center", paddingTop: "2px", paddingBottom: "14px", borderBottom: "2px solid #0f172a" }}>
                <div className="intake-paper-brand" style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                  {docSettings?.showLogoOnPrint !== false && (
                    <img
                      src={
                        (docSettings?.logoUrl && docSettings.logoUrl.startsWith("data:"))
                          ? docSettings.logoUrl
                          : `${import.meta.env.BASE_URL}${docSettings?.logoUrl || "Garage-crm-logo.png"}`
                      }
                      alt="Company Logo"
                      style={{ height: "64px", width: "auto", maxWidth: "130px", objectFit: "contain", display: "block" }}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}Garage-crm-logo.png`;
                      }}
                    />
                  )}
                  <div>
                    <strong style={{ fontFamily: "'LunaObscura', 'HS_LunaObscura', sans-serif", fontSize: "17px", fontWeight: 800, letterSpacing: "0.03em", textTransform: "uppercase", color: "#0f172a", display: "block", lineHeight: 1.2 }}>
                      {docSettings?.garageName || "Garage Workshop"}
                    </strong>
                    <span style={{ fontSize: "11.5px", color: "#475569", fontWeight: 500, display: "block", marginTop: "3px" }}>
                      {[docSettings?.address, docSettings?.city, docSettings?.country].filter(Boolean).join(", ") || docSettings?.facilitySubtitle || "Automotive Care & Diagnostics Center"}
                    </span>
                    {(docSettings?.phone || docSettings?.email || docSettings?.crNumber || docSettings?.taxNumber) && (
                      <small style={{ fontSize: "10px", color: "#64748b", display: "block", marginTop: "2px" }}>
                        {[
                          docSettings?.phone ? `Tel: ${docSettings.phone}` : null,
                          docSettings?.email ? `Email: ${docSettings.email}` : null,
                          docSettings?.crNumber ? `C.R: ${docSettings.crNumber}` : null,
                          docSettings?.taxNumber ? `Tax/VAT: ${docSettings.taxNumber}` : null,
                        ].filter(Boolean).join(" · ")}
                      </small>
                    )}
                  </div>
                </div>
                <div>
                  <strong style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a" }}>TAX INVOICE</strong>
                  <b style={{ fontSize: "12px", color: "#1e293b" }}>{selectedInvoice.id}</b>
                  <span className={`intake-paper-status ${selectedInvoice.status === "Paid" ? "approved" : "pending"}`}>
                    {selectedInvoice.status}
                  </span>
                  <small style={{ fontSize: "9.5px", color: "#64748b" }}>Date: {selectedInvoice.date}</small>
                  {selectedInvoice.workOrder && (
                    <small style={{ fontSize: "9.5px", color: "#64748b" }}>Work Order: #{selectedInvoice.workOrder}</small>
                  )}
                </div>
              </header>

              <div className="intake-paper-details" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", padding: "10px 0", borderBottom: "1px solid #e7ebf1" }}>
                <section style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "10px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "10px", fontWeight: 700, color: "#475569" }}>Billed To Customer</h3>
                  <strong style={{ fontSize: "11px", color: "#0f172a" }}>{selectedInvoice.customer || "Walk-in Customer"}</strong>
                  <span style={{ color: "#64748b" }}>{selectedInvoice.phone || "No Mobile"}</span>
                  {selectedInvoice.email && <span style={{ color: "#64748b" }}>{selectedInvoice.email}</span>}
                </section>
                <section style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "10px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "10px", fontWeight: 700, color: "#475569" }}>Vehicle Details</h3>
                  <strong style={{ fontSize: "11px", color: "#0f172a" }}>{selectedInvoice.vehicle || "Vehicle"}</strong>
                  <span style={{ color: "#64748b" }}>Year: {selectedInvoice.year || "—"}</span>
                  <span style={{ color: "#64748b" }}>Plate No: {selectedInvoice.plate || "—"}</span>
                  {selectedInvoice.advisor && <span style={{ color: "#64748b" }}>Advisor: {selectedInvoice.advisor}</span>}
                </section>
              </div>

              <section className="intake-paper-complaint" style={{ padding: "9px 0", borderBottom: "1px solid #e7ebf1" }}>
                <h3 style={{ margin: "0 0 4px", fontSize: "10px", fontWeight: 700, color: "#475569" }}>Service Scope / Description</h3>
                <p style={{ margin: 0, color: "#1e293b", fontSize: "10px", lineHeight: 1.4 }}>
                  {selectedInvoice.service} {selectedInvoice.detail ? `· ${selectedInvoice.detail}` : ''}
                </p>
              </section>

              <div className="intake-paper-table-wrap" style={{ marginTop: "8px" }}>
                <table className="intake-paper-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "9.5px" }}>
                  <thead>
                    <tr style={{ background: "#f8fafc" }}>
                      <th style={{ padding: "6px 4px", borderBottom: "1px solid #e2e8f0" }}>#</th>
                      <th style={{ padding: "6px 4px", borderBottom: "1px solid #e2e8f0" }}>Description</th>
                      <th style={{ padding: "6px 4px", textAlign: "center", borderBottom: "1px solid #e2e8f0" }}>Qty</th>
                      <th style={{ padding: "6px 4px", textAlign: "right", borderBottom: "1px solid #e2e8f0" }}>Unit Price ({currencyCode})</th>
                      <th style={{ padding: "6px 4px", textAlign: "right", borderBottom: "1px solid #e2e8f0" }}>Total ({currencyCode})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedInvoice.items && selectedInvoice.items.length > 0 ? (
                      selectedInvoice.items.map((item, index) => (
                        <tr key={`${selectedInvoice.id}-${item.name}-${index}`}>
                          <td style={{ padding: "5px 4px", borderBottom: "1px solid #f1f5f9" }}>{index + 1}</td>
                          <td style={{ padding: "5px 4px", borderBottom: "1px solid #f1f5f9", fontWeight: 600, color: "#1e293b" }}>{item.name}</td>
                          <td style={{ padding: "5px 4px", textAlign: "center", borderBottom: "1px solid #f1f5f9" }}>{item.quantity}</td>
                          <td style={{ padding: "5px 4px", textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>{money(item.unitPrice).replace(/^[A-Za-z]+\s*/, '')}</td>
                          <td style={{ padding: "5px 4px", textAlign: "right", borderBottom: "1px solid #f1f5f9", fontWeight: 600 }}>{money(item.quantity * item.unitPrice).replace(/^[A-Za-z]+\s*/, '')}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} style={{ padding: "8px 4px", textAlign: "center", color: "#64748b" }}>
                          No specific line items entered.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Clean Total Summary Line */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 2px",
                  borderTop: "1px solid #cbd5e1",
                  borderBottom: "1px solid #cbd5e1",
                  margin: "12px 0 10px",
                }}
              >
                <strong style={{ color: "#0f172a", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.02em" }}>
                  Total Invoiced ({currencyCode})
                </strong>
                <strong style={{ color: "#0f172a", fontSize: "15px", fontWeight: 800 }}>
                  {money(selectedInvoice.amount)}
                </strong>
              </div>

              {/* Notes */}
              <section className="intake-paper-notes" style={{ padding: "6px 0", borderBottom: "1px solid #f1f5f9" }}>
                <h3 style={{ margin: "0 0 4px", fontSize: "9.5px", fontWeight: 700, color: "#475569" }}>Invoice Notes</h3>
                <p style={{ margin: 0, fontSize: "9px", color: "#64748b", lineHeight: 1.4 }}>• Payment status: {selectedInvoice.status}. Payment terms: Due in 7 days.</p>
                <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "#64748b", lineHeight: 1.45, whiteSpace: "pre-line" }}>• {docSettings?.invoiceFooterNotes || "Warranty valid for 30 days or 1,000 km from service date."}</p>
                {selectedInvoice.advisor && <p style={{ margin: "2px 0 0", fontSize: "9px", color: "#64748b", lineHeight: 1.4 }}>• Service Advisor: {selectedInvoice.advisor}</p>}
              </section>

              {/* Signature Line */}
              {docSettings?.showSignatureLine !== false && (
                <div className="intake-paper-signature" style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "end", gap: "6px 10px", marginTop: "10px", fontSize: "9.5px" }}>
                  <strong style={{ color: "#475569" }}>Authorized Signature:</strong>
                  <span style={{ gridColumn: "1 / -1", height: "32px", border: "1px dashed #cbd5e1", borderRadius: "4px" }} />
                  <small style={{ gridColumn: "2", color: "#94a3b8" }}>Date: __________________</small>
                </div>
              )}
            </article>

            {/* Action buttons matching professional UI */}
            <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
              {selectedInvoice.status !== "Paid" && selectedInvoice.status !== "Returned" && (
                <button
                  className="mark-paid"
                  onClick={() => markPaid()}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "9px 12px",
                    background: "#08a85d",
                    color: "#ffffff",
                    borderRadius: "8px",
                    border: 0,
                    fontWeight: 700,
                    fontSize: "12px",
                    cursor: "pointer",
                    boxShadow: "0 2px 6px rgba(8, 168, 93, 0.25)"
                  }}
                >
                  <Check size={15} />
                  <span>Mark Paid</span>
                </button>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <button
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "9px 12px",
                    background: "#ff631c",
                    color: "#ffffff",
                    borderRadius: "8px",
                    border: 0,
                    fontWeight: 700,
                    fontSize: "12px",
                    cursor: "pointer",
                    boxShadow: "0 2px 6px rgba(255, 99, 28, 0.25)"
                  }}
                  onClick={() => window.print()}
                  title="Print A4 Invoice"
                >
                  <Printer size={15} />
                  <span>Print A4</span>
                </button>

                <button
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "9px 12px",
                    background: "#0f172a",
                    color: "#ffffff",
                    borderRadius: "8px",
                    border: 0,
                    fontWeight: 700,
                    fontSize: "12px",
                    cursor: "pointer",
                    boxShadow: "0 2px 6px rgba(15, 23, 42, 0.2)"
                  }}
                  onClick={() => handleDownloadInvoicePdf(selectedInvoice)}
                  title="Download A4 PDF"
                >
                  <Download size={15} />
                  <span>Download PDF</span>
                </button>
              </div>

              <button
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "8px 12px",
                  background: "#f1f5f9",
                  color: "#334155",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontWeight: 600,
                  fontSize: "11.5px",
                  cursor: "pointer"
                }}
                onClick={() => {
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(`${window.location.origin}/#invoice-${selectedInvoice.id}`);
                  }
                  notify(`Invoice link for ${selectedInvoice.id} copied.`);
                }}
                title="Share Invoice"
              >
                <Share2 size={14} />
                <span>Share Link</span>
              </button>

              <button
                type="button"
                className="crm-view-info-card-btn"
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "8px 12px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "8px",
                  fontWeight: 600,
                  fontSize: "11px",
                  color: "#475569",
                  cursor: "pointer"
                }}
                onClick={() => setViewInfoTarget({ type: "invoice", data: selectedInvoice })}
              >
                <Eye size={14} />
                <span>View Full Info &amp; History</span>
              </button>

              {(selectedInvoice.type === 'Parts' || selectedInvoice.service?.toLowerCase().includes('part') || selectedInvoice.workOrder === 'POS') && (
                <button
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "8px 12px",
                    borderColor: "#fed7aa",
                    background: "#fff7ed",
                    color: "#c2410c",
                    fontWeight: 600,
                    fontSize: "11px",
                    borderRadius: "8px",
                    border: "1px solid #fed7aa",
                    cursor: "pointer"
                  }}
                  onClick={() => {
                    if (onCreate) {
                      onCreate('returns', selectedInvoice.id);
                    } else {
                      notify(`Switch to POS Returns to refund invoice ${selectedInvoice.id}`);
                    }
                  }}
                  title="Process Return & Refund"
                >
                  <RotateCcw size={14} />
                  <span>Process Return / Refund</span>
                </button>
              )}

              <button
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "8px 12px",
                  borderColor: "#fecaca",
                  background: "#fff1f2",
                  color: "#e11d48",
                  borderRadius: "8px",
                  border: "1px solid #fecaca",
                  fontWeight: 600,
                  fontSize: "11px",
                  cursor: "pointer"
                }}
                onClick={() => setDeleteModalInvoice(selectedInvoice)}
                title="Delete Invoice"
              >
                <Trash2 size={13} />
                <span>Delete Invoice</span>
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Off-screen / Print-only Clean Minimalist A4 Tax Invoice */}
      {selectedInvoice && (
        <div className="printable-tax-invoice-wrapper" id="printable-tax-invoice">
          <div className="printable-tax-invoice clean-a4-doc" style={getDocumentAccentCssVars(docSettings) as any}>
            <div className="clean-a4-header">
              <div className="clean-a4-logo">
                {docSettings?.showLogoOnPrint !== false && (
                  <img
                    src={
                      (docSettings?.logoUrl && docSettings.logoUrl.startsWith("data:"))
                        ? docSettings.logoUrl
                        : `${import.meta.env.BASE_URL}${docSettings?.logoUrl || "Garage-crm-logo.png"}`
                    }
                    alt={docSettings?.garageName || "Company Logo"}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}Garage-crm-logo.png`;
                    }}
                  />
                )}
              </div>
              <div className="clean-a4-company">
                <div>
                  <strong>{docSettings?.garageName || "Garage Workshop"}</strong>
                  {[docSettings?.address, docSettings?.city, docSettings?.country].filter(Boolean).length > 0
                    ? `, ${Array.from(new Set([docSettings?.address, docSettings?.city, docSettings?.country].filter(Boolean))).join(", ")}`
                    : ""}
                </div>
                {docSettings?.facilitySubtitle && <div>{docSettings.facilitySubtitle}</div>}
                {(docSettings?.crNumber || docSettings?.taxNumber) && (
                  <div>
                    {[
                      docSettings?.crNumber ? `Co. Reg. No.: ${docSettings.crNumber}` : null,
                      docSettings?.taxNumber ? `Tax / VAT No.: ${docSettings.taxNumber}` : null,
                    ].filter(Boolean).join("   ")}
                  </div>
                )}
                {(docSettings?.email || docSettings?.phone) && (
                  <div>
                    {[
                      docSettings?.email ? `Email: ${docSettings.email}` : null,
                      docSettings?.phone ? `Phone: ${docSettings.phone}` : null,
                    ].filter(Boolean).join("   ")}
                  </div>
                )}
              </div>
            </div>

            <CleanA4HeaderBoxes
              leftTitle="INVOICE TO:"
              customerName={selectedInvoice.customer || "Walk-in Customer"}
              customerPhone={selectedInvoice.phone}
              customerEmail={selectedInvoice.email}
              vehicleDetails={[
                `${selectedInvoice.vehicle}${selectedInvoice.year ? ` (${selectedInvoice.year})` : ""}`,
                `Plate: ${selectedInvoice.plate || "TBD"}`,
              ]}
              advisorOrTech={selectedInvoice.advisor ? `Service Advisor: ${selectedInvoice.advisor}` : undefined}
              scopeLabel="Service Scope"
              scopeValue={[selectedInvoice.service, selectedInvoice.detail].filter(Boolean).join(" · ")}
              refColumns={[
                { header: "INVOICE NO.", value: selectedInvoice.id },
                { header: selectedInvoice.workOrder ? "WORK ORDER / REF." : "DUE DATE", value: selectedInvoice.workOrder ? `#${selectedInvoice.workOrder}` : (selectedInvoice.dueDate || "Due on Receipt") },
                { header: "STATUS", value: selectedInvoice.status },
                { header: "INVOICE DATE", value: selectedInvoice.date || new Date().toLocaleDateString("en-GB") },
              ]}
            />

            <table className="clean-a4-items-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th style={{ textAlign: "center", width: "70px" }}>Quantity</th>
                  <th style={{ textAlign: "right", width: "110px" }}>Price</th>
                  <th style={{ textAlign: "right", width: "65px" }}>VAT</th>
                  <th style={{ textAlign: "right", width: "120px" }}>Amount ({currencyCode})</th>
                </tr>
              </thead>
              <tbody>
                {selectedInvoice.items && selectedInvoice.items.length > 0 ? (
                  selectedInvoice.items.map((item, idx) => (
                    <tr key={idx}>
                      <td><div className="item-title">{item.name}</div></td>
                      <td style={{ textAlign: "center" }}>{item.quantity}</td>
                      <td style={{ textAlign: "right" }}>{money(item.unitPrice).replace(/^[A-Za-z]+\s*/, "")}</td>
                      <td style={{ textAlign: "right" }}>{typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0}%</td>
                      <td style={{ textAlign: "right", fontWeight: 600 }}>{money(item.quantity * item.unitPrice).replace(/^[A-Za-z]+\s*/, "")}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td><div className="item-title">{selectedInvoice.service || "Automotive Service & Repair"}</div></td>
                    <td style={{ textAlign: "center" }}>1</td>
                    <td style={{ textAlign: "right" }}>{money(selectedInvoice.amount).replace(/^[A-Za-z]+\s*/, "")}</td>
                    <td style={{ textAlign: "right" }}>{typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0}%</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{money(selectedInvoice.amount).replace(/^[A-Za-z]+\s*/, "")}</td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="clean-a4-totals-wrap">
              <div className="clean-a4-totals">
                <div>
                  <span>Subtotal without VAT</span>
                  <span>{money(selectedInvoice.amount).replace(/^[A-Za-z]+\s*/, "")}</span>
                </div>
                {selectedInvoice.discount > 0 && (
                  <div>
                    <span>Discount</span>
                    <span>-{money(selectedInvoice.discount).replace(/^[A-Za-z]+\s*/, "")}</span>
                  </div>
                )}
                <div>
                  <span>VAT {typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0}%</span>
                  <span>{money((selectedInvoice.amount * (typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0)) / 100).replace(/^[A-Za-z]+\s*/, "")}</span>
                </div>
                <div className="clean-total-line">
                  <span>Total {currencyCode}</span>
                  <span>{money(selectedInvoice.amount + ((selectedInvoice.amount * (typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0)) / 100) - (selectedInvoice.discount || 0)).replace(/^[A-Za-z]+\s*/, "")}</span>
                </div>
              </div>
            </div>

            {resolveDocumentTermsText("invoice", docSettings) && (
              <div className="clean-a4-terms">
                <h4>Terms &amp; Conditions</h4>
                <p>{resolveDocumentTermsText("invoice", docSettings)}</p>
              </div>
            )}

            {docSettings?.showSignatureLine !== false && (
              <div className="clean-a4-signatures">
                <div><div className="sig-line" /><span>Authorized Signature</span></div>
                <div><div className="sig-line" /><span>Customer Signature</span></div>
              </div>
            )}

            <CleanA4Footer
              docSettings={docSettings}
              documentTitle="Invoice"
              documentNumber={selectedInvoice.id}
            />
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={!!deleteModalInvoice}
        itemType="Invoice"
        itemId={deleteModalInvoice?.id || ""}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalInvoice(null)}
        isDeleting={isDeleting}
      />

      <ViewInfoModal
        isOpen={!!viewInfoTarget}
        onClose={() => setViewInfoTarget(null)}
        target={viewInfoTarget}
        notify={notify}
      />
    </main>
  );
}

export default Invoices;
