import { useEffect, useMemo, useState } from "react";
import { workOrdersApi, invoicesApi, mechanicsApi } from "../lib/api";
import { getNextInvoiceId, commitInvoiceId } from "../lib/sequence";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { CustomDropdown } from "./CustomDropdown";
import { DateRangeFilter, type DateFilterValue, matchesDateFilter } from "./DateRangeFilter";
import {
  Activity,
  ArrowLeft,
  CarFront,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Clock3,
  Download,
  FileText,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  Wrench,
  UserRound,
} from "lucide-react";
import { downloadA4DocumentPdf, getDocumentAccentCssVars, readStoredDocSettings, resolveDocumentTermsText } from "../utils/documentPdf";
import CleanA4Footer from "./CleanA4Footer";
import CleanA4HeaderBoxes from "./CleanA4HeaderBoxes";

type WorkOrderStatus =
  | "In Progress"
  | "Awaiting Parts"
  | "Ready for Delivery"
  | "Completed"
  | "Invoiced"
  | "Cancelled";

type WorkOrder = {
  id: string;
  workOrderId?: string;
  date?: string;
  customer: string;
  customerPhone?: string;
  vehicle: string;
  plate: string;
  year?: string;
  service: string;
  detail?: string;
  mechanic: string;
  advisor?: string;
  status: WorkOrderStatus;
  total: number;
  externalParts?: any[];
  labourCharges?: any[];
  additionalCharges?: any[];
  notes?: string;
  completionDate?: string;
  vehicleReady?: string;
  createdAt?: string;
};

const statusClass: Record<string, string> = {
  "In Progress": "in-progress",
  "Awaiting Parts": "awaiting",
  "Ready for Delivery": "ready",
  "Completed": "approved",
  "Invoiced": "paid",
  "Cancelled": "rejected",
};

function WorkOrders(props: {
  notify: (message: string) => void;
  onNavigateToInvoices?: () => void;
  refreshTrigger?: number;
}) {
  const { notify, refreshTrigger } = props;
  const [docSettings, setDocSettings] = useState<any>(() => readStoredDocSettings());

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

  const currencyCode = docSettings?.currency || "USD";
  const money = (value: number) =>
    `${currencyCode} ${(Number(value) || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const [orders, setOrders] = useState<WorkOrder[]>(() => {
    try {
      const saved = localStorage.getItem("garage_crm_work_orders_v1");
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [mechanicFilter, setMechanicFilter] = useState("All Mechanics");
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({ type: 'all' });
  const [page, setPage] = useState(1);

  // Selected Order Edit States
  const [repairStatus, setRepairStatus] = useState<WorkOrderStatus>("In Progress");
  const [assignedMechanic, setAssignedMechanic] = useState("");
  const [availableMechanics, setAvailableMechanics] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("garage_crm_mechanics_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((m: any) => m.name).filter(Boolean);
        }
      }
    } catch {}
    return [];
  });
  const [repairDate, setRepairDate] = useState("");
  const [completionDate, setCompletionDate] = useState("");
  const [vehicleReady, setVehicleReady] = useState("No - In Progress");
  const [technicianNotes, setTechnicianNotes] = useState("");
  const [isSavingInvoice, setIsSavingInvoice] = useState(false);
  const [deleteModalOrder, setDeleteModalOrder] = useState<WorkOrder | null>(null);
  const [isDeletingOrder, setIsDeletingOrder] = useState(false);
  const [sideCardTab, setSideCardTab] = useState<"details" | "gatepass">("details");
  const [printDocType, setPrintDocType] = useState<"invoice" | "gatepass">("invoice");

  const handlePrintInvoice = () => {
    if (!selectedOrder) {
      notify("Please select a work order to print invoice.");
      return;
    }
    setPrintDocType("invoice");
    setTimeout(() => {
      window.print();
    }, 40);
  };

  const handlePrintGatePass = () => {
    if (!selectedOrder) {
      notify("Please select a work order to print gate pass.");
      return;
    }
    setPrintDocType("gatepass");
    setTimeout(() => {
      window.print();
    }, 40);
  };

  const handleDownloadInvoicePdf = () => {
    if (!selectedOrder) {
      notify("Please select a work order to download invoice PDF.");
      return;
    }
    const cleanId = String((selectedOrder.workOrderId || selectedOrder.id || "1").replace(/^WO-?/, "")).padStart(5, "0");
    const partsItems = (selectedOrder.externalParts || []).map((part: any) => {
      const price = (part.originalPrice || 0) + (part.commission || 0);
      return {
        description: part.name || "Part",
        qty: 1,
        unitPrice: price,
        total: price,
      };
    });
    const labourItems = (selectedOrder.labourCharges || []).map((labour: any, idx: number) => {
      const qty = labour.hours || 1;
      const amt = labour.amount || 0;
      return {
        description: labour.service || "Labour",
        subtext: technicianNotes && idx === 0 ? `Notes: ${technicianNotes}` : undefined,
        qty,
        unitPrice: qty > 0 ? amt / qty : amt,
        total: amt,
      };
    });
    const items =
      partsItems.length > 0 || labourItems.length > 0
        ? [...partsItems, ...labourItems]
        : [
            {
              description: selectedOrder.service || "General Service & Repair",
              subtext: technicianNotes ? `Notes: ${technicianNotes}` : undefined,
              qty: 1,
              unitPrice: selectedOrder.total,
              total: selectedOrder.total,
            },
          ];
    const taxRate = typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0;
    const taxAmount = (selectedOrder.total * taxRate) / 100;

    downloadA4DocumentPdf(
      {
        type: "invoice",
        documentNumber: `INV-${cleanId}`,
        date: repairDate || new Date().toLocaleDateString("en-GB"),
        workOrderNumber: selectedOrder.workOrderId || selectedOrder.id,
        status: repairStatus,
        currency: currencyCode,
        customer: {
          name: selectedOrder.customer || "Walk-in Customer",
          phone: selectedOrder.customerPhone,
        },
        vehicle: {
          name: selectedOrder.vehicle,
          plate: selectedOrder.plate,
          year: selectedOrder.year,
        },
        mechanic: assignedMechanic,
        scopeOrComplaint: selectedOrder.service,
        items,
        subtotal: selectedOrder.total,
        taxRate,
        taxAmount,
        total: selectedOrder.total + taxAmount,
        terms: resolveDocumentTermsText("invoice", docSettings),
        docSettings,
      },
      notify
    );
  };

  const handleDownloadGatePassPdf = () => {
    if (!selectedOrder) {
      notify("Please select a work order to download gate pass PDF.");
      return;
    }
    const cleanId = String((selectedOrder.workOrderId || selectedOrder.id || "1").replace(/^WO-?/, "")).padStart(5, "0");
    downloadA4DocumentPdf(
      {
        type: "gatepass",
        documentNumber: `GP-${cleanId}`,
        date: repairDate || new Date().toLocaleDateString("en-GB"),
        workOrderNumber: selectedOrder.workOrderId || selectedOrder.id,
        status: "Authorized for Exit",
        currency: currencyCode,
        customer: {
          name: selectedOrder.customer || "Customer",
          phone: selectedOrder.customerPhone,
        },
        vehicle: {
          name: selectedOrder.vehicle,
          plate: selectedOrder.plate,
          year: selectedOrder.year,
        },
        mechanic: assignedMechanic,
        items: [
          {
            description: "Work Order Service & Repairs Completed",
            subtext: `${selectedOrder.service || "General Service / Repair"} - Quality inspected`,
            qty: 1,
            total: 0,
            statusText: "VERIFIED & PASSED",
          },
          {
            description: "Invoice & Accounting Clearance",
            subtext: `Total Amount: ${money(selectedOrder.total)} · Billing cleared`,
            qty: 1,
            total: 0,
            statusText: "CLEARED",
          },
          {
            description: "Customer Property & Vehicle Condition Check",
            subtext: "Interior / exterior inspected and personal items checked",
            qty: 1,
            total: 0,
            statusText: "CHECKED",
          },
          {
            description: "Vehicle Key & Documents Handover",
            subtext: "Handed over to authorized recipient / vehicle owner",
            qty: 1,
            total: 0,
            statusText: "RELEASED",
          },
        ],
        total: selectedOrder.total,
        terms: resolveDocumentTermsText("gatepass", docSettings),
        docSettings,
      },
      notify
    );
  };

  const fetchOrders = () => {
    workOrdersApi
      .getAll({ limit: 500 })
      .then((res) => {
        const data = (res.data || []) as WorkOrder[];
        const seen = new Set<string>();
        const dedupedData = data.filter((item: any) => {
          const id = (item.workOrderId || item.id || "").toLowerCase().trim();
          if (!id) return true;
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        });
        setOrders(dedupedData);
        try {
          localStorage.setItem("garage_crm_work_orders_v1", JSON.stringify(dedupedData));
        } catch (_) {}
        if (dedupedData.length > 0 && !selectedId) {
          setSelectedId(dedupedData[0].id || dedupedData[0].workOrderId || "");
        }
      })
      .catch((err) => {
        console.warn("Could not fetch work orders:", err);
      });
  };

  useEffect(() => {
    fetchOrders();

    const handleOrdersUpdated = () => fetchOrders();
    window.addEventListener("garage_work_orders_updated", handleOrdersUpdated);
    window.addEventListener("focus", handleOrdersUpdated);

    const loadMechanics = () => {
      try {
        const saved = localStorage.getItem("garage_crm_mechanics_v1");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setAvailableMechanics(parsed.map((m: any) => m.name).filter(Boolean));
          }
        } else {
          setAvailableMechanics([]);
        }
      } catch {}

      if (typeof mechanicsApi !== "undefined" && mechanicsApi?.getAll) {
        mechanicsApi.getAll({ limit: 100 }).then((res) => {
          if (res?.data && Array.isArray(res.data)) {
            setAvailableMechanics(res.data.map((m: any) => m.name).filter(Boolean));
          } else if (res?.data && res.data.length === 0) {
            setAvailableMechanics([]);
          }
        }).catch(() => {});
      }
    };

    loadMechanics();
    window.addEventListener("garage_mechanics_updated", loadMechanics);
    window.addEventListener("storage", loadMechanics);
    window.addEventListener("focus", loadMechanics);
    return () => {
      window.removeEventListener("garage_work_orders_updated", handleOrdersUpdated);
      window.removeEventListener("focus", handleOrdersUpdated);
      window.removeEventListener("garage_mechanics_updated", loadMechanics);
      window.removeEventListener("storage", loadMechanics);
      window.removeEventListener("focus", loadMechanics);
    };
  }, [refreshTrigger]);

  const handleConfirmDeleteOrder = async () => {
    if (!deleteModalOrder) return;
    setIsDeletingOrder(true);
    const idToDelete = deleteModalOrder.workOrderId || deleteModalOrder.id;
    try {
      await workOrdersApi.delete(idToDelete);
      setOrders((current) => current.filter((o) => (o.workOrderId || o.id) !== idToDelete));
      if ((selectedOrder?.workOrderId || selectedOrder?.id) === idToDelete) {
        setSelectedId("");
      }
      notify(`Work order ${idToDelete} deleted successfully.`);
      setDeleteModalOrder(null);
    } catch (err: any) {
      notify(`Failed to delete work order: ${err.message || "Unknown error"}`);
    } finally {
      setIsDeletingOrder(false);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const orderId = order.workOrderId || order.id || "";
      const text = `${orderId} ${order.customer} ${order.vehicle} ${order.plate} ${order.service} ${order.mechanic}`.toLowerCase();
      const matchesSearch = text.includes(search.trim().toLowerCase());
      const matchesStatus =
        statusFilter === "All Status" || order.status === statusFilter;
      const matchesMechanic =
        mechanicFilter === "All Mechanics" || order.mechanic === mechanicFilter;
      const matchesDate = matchesDateFilter(order.date || order.createdAt, dateFilter);
      return matchesSearch && matchesStatus && matchesMechanic && matchesDate;
    });
  }, [orders, search, statusFilter, mechanicFilter, dateFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / 10));
  const currentPage = Math.min(page, pageCount);
  const pageOrders = filteredOrders.slice((currentPage - 1) * 10, currentPage * 10);

  const selectedOrder =
    filteredOrders.find(
      (order) => order.id === selectedId || order.workOrderId === selectedId
    ) ??
    filteredOrders[0] ??
    orders.find(
      (order) => order.id === selectedId || order.workOrderId === selectedId
    );

  // Sync selected order fields to panel state
  useEffect(() => {
    if (!selectedOrder) return;
    setRepairStatus(selectedOrder.status || "In Progress");
    setAssignedMechanic(selectedOrder.mechanic || "");
    setRepairDate(
      selectedOrder.date ||
        new Date().toISOString().slice(0, 10)
    );
    setCompletionDate(selectedOrder.completionDate || "");
    setVehicleReady(
      selectedOrder.vehicleReady ||
        (selectedOrder.status === "Completed" || selectedOrder.status === "Invoiced"
          ? "Yes - Ready for Pickup"
          : "No - In Progress")
    );
    setTechnicianNotes(selectedOrder.notes || selectedOrder.detail || "");
  }, [selectedOrder?.id, selectedOrder?.workOrderId]);

  const counts = {
    total: orders.length,
    inProgress: orders.filter((o) => o.status === "In Progress").length,
    completed: orders.filter(
      (o) => o.status === "Completed" || o.status === "Ready for Delivery"
    ).length,
    invoiced: orders.filter((o) => o.status === "Invoiced").length,
  };

  // Save Invoice
  const handleSaveInvoice = async () => {
    if (!selectedOrder) return;
    setIsSavingInvoice(true);
    const targetId = selectedOrder.id || selectedOrder.workOrderId || "WO";
    const today = new Date().toISOString().slice(0, 10);

    // Prepare invoice items
    const partsItems = (selectedOrder.externalParts || []).map((p: any) => ({
      name: p.name || "Part",
      quantity: 1,
      unitPrice: (p.originalPrice || 0) + (p.commission || 0),
    }));

    const labourItems = (selectedOrder.labourCharges || []).map((l: any) => ({
      name: l.service || "Labour",
      quantity: l.hours || 1,
      unitPrice: l.amount || 0,
    }));

    const items =
      partsItems.length > 0 || labourItems.length > 0
        ? [...partsItems, ...labourItems]
        : [{ name: selectedOrder.service || "Service & Repair", quantity: 1, unitPrice: selectedOrder.total || 0 }];

    try {
      const nextInvoiceId = getNextInvoiceId();
      // 1. Create Invoice in MongoDB Atlas
      await invoicesApi.create({
        invoiceId: nextInvoiceId,
        customer: selectedOrder.customer || "Customer",
        phone: selectedOrder.customerPhone || "",
        vehicle: selectedOrder.vehicle || "Vehicle",
        plate: selectedOrder.plate || "TBD",
        year: selectedOrder.year || "2024",
        workOrder: targetId,
        service: selectedOrder.service || "General Repair",
        amount: selectedOrder.total || 0,
        status: "Pending",
        advisor: selectedOrder.advisor || "",
        items,
        date: today,
        dueDate: today,
      });
      commitInvoiceId(nextInvoiceId);

      // 2. Mark work order status as Invoiced / Completed
      await workOrdersApi.update(targetId, {
        status: "Invoiced",
        mechanic: assignedMechanic,
        completionDate: completionDate || today,
        vehicleReady: "Yes - Ready for Pickup",
        notes: technicianNotes,
      });

      setRepairStatus("Invoiced");
      setOrders((current) =>
        current.map((order) =>
          order.id === targetId || order.workOrderId === targetId
            ? { ...order, status: "Invoiced" }
            : order
        )
      );

      notify(`Invoice saved successfully for ${targetId}!`);
    } catch (err: any) {
      console.warn("Invoice creation error:", err);
      const msg = String(err?.message || "Error");
      if (/bearer|token|authentication|expired|access denied/i.test(msg)) {
        notify("Session expired or authentication required. Please sign in again to save the invoice.");
      } else {
        notify(`Failed to save invoice: ${msg}`);
      }
    } finally {
      setIsSavingInvoice(false);
    }
  };

  return (
    <main className="quote-management">
      <header className="quote-page-heading">
        <div className="quote-page-title">
          <span><Wrench size={25} /></span>
          <div>
            <h1>Work Orders</h1>
            <p>Track active repair jobs, update repair status, and generate customer invoices.</p>
          </div>
        </div>
      </header>

      {/* Metrics Bar */}
      <section className="quote-metrics" aria-label="Work orders summary">
        <article>
          <span className="quote-metric-icon blue"><ClipboardList size={20} /></span>
          <div>
            <strong>{counts.total}</strong>
            <small>Total Work Orders</small>
          </div>
          <Activity size={23} className="quote-spark blue-text" />
        </article>
        <article>
          <span className="quote-metric-icon amber"><Clock3 size={19} /></span>
          <div>
            <strong>{counts.inProgress}</strong>
            <small>In Progress</small>
          </div>
          <Activity size={23} className="quote-spark amber-text" />
        </article>
        <article>
          <span className="quote-metric-icon green"><CircleCheck size={20} /></span>
          <div>
            <strong>{counts.completed}</strong>
            <small>Ready / Completed</small>
          </div>
          <Activity size={23} className="quote-spark green-text" />
        </article>
        <article>
          <span className="quote-metric-icon orange"><FileText size={20} /></span>
          <div>
            <strong>{counts.invoiced}</strong>
            <small>Invoiced</small>
          </div>
          <Activity size={23} className="quote-spark orange-text" />
        </article>
      </section>

      {/* Main Layout: Master-Detail */}
      <div className="quote-management-layout">
        {/* Table List Card */}
        <section className="quote-list-card">
          <div className="quote-filters">
            <label className="quote-search">
              <Search size={16} />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search by work order ID, customer, vehicle, plate, service..."
                aria-label="Search work orders"
              />
            </label>
            <CustomDropdown
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              ariaLabel="Filter by work order status"
              options={[
                { value: "All Status", label: "All Status" },
                { value: "In Progress", label: "In Progress", badge: "Live", badgeColor: "blue" },
                { value: "Ready for Delivery", label: "Ready for Delivery", badge: "Ready", badgeColor: "green" },
                { value: "Completed", label: "Completed", badge: "Done", badgeColor: "green" },
                { value: "Invoiced", label: "Invoiced", badge: "Billed", badgeColor: "purple" },
                { value: "Awaiting Parts", label: "Awaiting Parts", badge: "Waiting", badgeColor: "orange" },
              ]}
            />
            <DateRangeFilter
              value={dateFilter}
              onChange={(df) => {
                setDateFilter(df);
                setPage(1);
              }}
            />
            <CustomDropdown
              value={mechanicFilter}
              onChange={(val) => {
                setMechanicFilter(val);
                setPage(1);
              }}
              ariaLabel="Filter by assigned mechanic"
              options={[
                "All Mechanics",
                ...availableMechanics,
              ]}
            />
          </div>

          <div className="quote-table-scroll">
            <table className="quote-management-table">
              <thead>
                <tr>
                  <th style={{ width: "35px" }}>#</th>
                  <th style={{ width: "115px" }}>Work Order ID</th>
                  <th style={{ width: "135px" }}>Customer</th>
                  <th style={{ width: "185px", minWidth: "160px" }}>Vehicle &amp; Plate</th>
                  <th style={{ width: "165px", minWidth: "140px" }}>Service</th>
                  <th style={{ width: "115px" }}>Mechanic</th>
                  <th style={{ width: "115px" }}>Status</th>
                  <th style={{ width: "110px", textAlign: "right" }}>Total (QAR)</th>
                </tr>
              </thead>
              <tbody>
                {pageOrders.map((order, index) => {
                  const orderId = order.workOrderId || order.id;
                  const isSelected =
                    selectedOrder?.id === order.id ||
                    selectedOrder?.workOrderId === order.workOrderId;
                  return (
                    <tr
                      key={order.id || order.workOrderId || index}
                      className={isSelected ? "selected" : ""}
                      onClick={() => setSelectedId(orderId)}
                    >
                      <td>{(currentPage - 1) * 10 + index + 1}</td>
                      <td>
                        <button className="quote-id-link" type="button">
                          {orderId}
                        </button>
                      </td>
                      <td>
                        <strong>{order.customer}</strong>
                        {order.customerPhone && (
                          <small className="quote-muted-line">
                            {order.customerPhone}
                          </small>
                        )}
                      </td>
                      <td>
                        <div className="quote-vehicle-cell">
                          <CarFront size={16} />
                          <span>
                            <strong>{order.vehicle}</strong>
                            <small>Plate: {order.plate || "TBD"}</small>
                          </span>
                        </div>
                      </td>
                      <td style={{ minWidth: "140px", maxWidth: "200px", wordBreak: "break-word", lineHeight: 1.35 }}>
                        {order.service || "General Service"}
                      </td>
                      <td>{order.mechanic || "Unassigned"}</td>
                      <td>
                        <span
                          className={`quote-status-badge ${
                            statusClass[order.status] || "in-progress"
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td>
                        <strong className="quote-amount">
                          {money(order.total)}
                        </strong>
                      </td>
                    </tr>
                  );
                })}

                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="quote-empty">
                      No approved work orders found matching your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <footer className="quote-table-footer">
            <span>
              Showing {filteredOrders.length === 0 ? 0 : (currentPage - 1) * 10 + 1}{" "}
              to {Math.min(currentPage * 10, filteredOrders.length)} of{" "}
              {filteredOrders.length} work orders
            </span>
            <div>
              <button
                disabled={currentPage === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft size={14} />
              </button>
              <button className="active">{currentPage}</button>
              <button
                disabled={currentPage === pageCount}
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                aria-label="Next page"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </footer>
        </section>

        {/* Right Side: Repair Done & Invoice Action Panel */}
        {selectedOrder ? (
          <aside className="quote-detail-card" style={{ padding: "12px" }}>
            <header>
              <div>
                <Wrench size={16} />
                <strong>Repair Done Panel</strong>
              </div>
              <span
                className={`quote-status-badge ${
                  statusClass[repairStatus] || "in-progress"
                }`}
              >
                {repairStatus}
              </span>
            </header>

            {/* Side Card Tabs: Order Details vs Gate Pass */}
            <div
              className="work-order-side-tabs"
              style={{
                display: "flex",
                gap: "4px",
                margin: "10px 0 8px",
                padding: "3px",
                background: "#f1f5f9",
                borderRadius: "7px",
              }}
            >
              <button
                type="button"
                style={{
                  flex: 1,
                  padding: "6px 8px",
                  borderRadius: "5px",
                  border: 0,
                  background: sideCardTab === "details" ? "#ffffff" : "transparent",
                  color: sideCardTab === "details" ? "#ff631c" : "#64748b",
                  fontSize: "11px",
                  fontWeight: sideCardTab === "details" ? 700 : 500,
                  boxShadow: sideCardTab === "details" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "5px",
                  transition: "all 0.15s ease",
                }}
                onClick={() => setSideCardTab("details")}
              >
                <Wrench size={13} />
                <span>Order Details</span>
              </button>
              <button
                type="button"
                style={{
                  flex: 1,
                  padding: "6px 8px",
                  borderRadius: "5px",
                  border: 0,
                  background: sideCardTab === "gatepass" ? "#ffffff" : "transparent",
                  color: sideCardTab === "gatepass" ? "#ff631c" : "#64748b",
                  fontSize: "11px",
                  fontWeight: sideCardTab === "gatepass" ? 700 : 500,
                  boxShadow: sideCardTab === "gatepass" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "5px",
                  transition: "all 0.15s ease",
                }}
                onClick={() => setSideCardTab("gatepass")}
              >
                <ClipboardList size={13} />
                <span>Gate Pass</span>
              </button>
            </div>

            {sideCardTab === "details" ? (
              <>
                <div className="quote-detail-number" style={{ marginTop: "6px" }}>
                  <div>
                    <small style={{ color: "#718099", fontSize: "10px" }}>
                      Work Order No.
                    </small>
                    <strong style={{ fontSize: "16px", display: "block" }}>
                      {selectedOrder.workOrderId || selectedOrder.id}
                    </strong>
                  </div>
                  <strong style={{ fontSize: "15px", color: "#f15a24" }}>
                    {money(selectedOrder.total)}
                  </strong>
                </div>

                {/* Customer & Vehicle Info */}
                <div className="quote-detail-block">
                  <h3>
                    <UserRound size={14} />
                    Customer &amp; Vehicle
                  </h3>
                  <strong>{selectedOrder.customer}</strong>
                  <span>
                    {selectedOrder.vehicle} · Plate: {selectedOrder.plate || "TBD"}
                  </span>
                  {selectedOrder.customerPhone && (
                    <span style={{ fontSize: "9px", color: "#506982" }}>
                      Phone: {selectedOrder.customerPhone}
                    </span>
                  )}
                </div>

                {/* Repair Controls Form */}
                <div
                  className="quote-detail-block"
                  style={{ gap: "8px", borderTop: "1px solid #edf0f4" }}
                >
                  <h3>
                    <ClipboardList size={14} />
                    Repair Information
                  </h3>

                  <label style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "9px" }}>
                    <span style={{ color: "#52647f", fontWeight: 600 }}>Repair Date</span>
                    <input
                      type="date"
                      style={{
                        height: "30px",
                        padding: "0 8px",
                        border: "1px solid #dfe5ee",
                        borderRadius: "4px",
                        fontSize: "10px",
                        background: "#fff",
                      }}
                      value={repairDate}
                      onChange={(e) => setRepairDate(e.target.value)}
                    />
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "9px" }}>
                    <span style={{ color: "#52647f", fontWeight: 600 }}>Assigned Mechanic</span>
                    <select
                      style={{
                        height: "30px",
                        padding: "0 8px",
                        border: "1px solid #dfe5ee",
                        borderRadius: "4px",
                        fontSize: "10px",
                        background: "#fff",
                      }}
                      value={assignedMechanic}
                      onChange={(e) => setAssignedMechanic(e.target.value)}
                    >
                      <option value="">Select Mechanic</option>
                      {availableMechanics.map((mech) => (
                        <option key={mech} value={mech}>{mech}</option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "9px" }}>
                    <span style={{ color: "#52647f", fontWeight: 600 }}>Repair Status</span>
                    <select
                      style={{
                        height: "30px",
                        padding: "0 8px",
                        border: "1px solid #dfe5ee",
                        borderRadius: "4px",
                        fontSize: "10px",
                        background: "#fff",
                      }}
                      value={repairStatus}
                      onChange={(e) => {
                        const next = e.target.value as WorkOrderStatus;
                        setRepairStatus(next);
                        if (next === "Completed") {
                          setVehicleReady("Yes - Ready for Pickup");
                        }
                      }}
                    >
                      <option>In Progress</option>
                      <option>Ready for Delivery</option>
                      <option>Completed</option>
                      <option>Awaiting Parts</option>
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "9px" }}>
                    <span style={{ color: "#52647f", fontWeight: 600 }}>Vehicle Ready</span>
                    <select
                      style={{
                        height: "30px",
                        padding: "0 8px",
                        border: "1px solid #dfe5ee",
                        borderRadius: "4px",
                        fontSize: "10px",
                        background: "#fff",
                      }}
                      value={vehicleReady}
                      onChange={(e) => setVehicleReady(e.target.value)}
                    >
                      <option>Yes - Ready for Pickup</option>
                      <option>No - In Progress</option>
                      <option>No - Awaiting Parts</option>
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "9px" }}>
                    <span style={{ color: "#52647f", fontWeight: 600 }}>Technician Notes</span>
                    <textarea
                      rows={2}
                      value={technicianNotes}
                      onChange={(e) => setTechnicianNotes(e.target.value)}
                      placeholder="Record work completed on vehicle..."
                      style={{
                        padding: "6px",
                        border: "1px solid #dfe5ee",
                        borderRadius: "4px",
                        fontSize: "10px",
                        color: "#263a57",
                        resize: "vertical",
                      }}
                    />
                  </label>
                </div>

                {/* Repair Confirmation Box */}
                <div
                  className={`intake-repair-confirmation ${
                    repairStatus === "Completed" || repairStatus === "Invoiced"
                      ? "is-complete"
                      : ""
                  }`}
                  style={{ margin: "8px 0", padding: "8px" }}
                >
                  <span className="intake-repair-confirmation-icon" style={{ width: "24px", height: "24px" }}>
                    <Check size={14} />
                  </span>
                  <div>
                    <strong style={{ fontSize: "10px" }}>
                      {repairStatus === "Completed" || repairStatus === "Invoiced"
                        ? "Repair work completed."
                        : "Repair is currently in progress."}
                    </strong>
                    <p style={{ fontSize: "9px" }}>
                      {vehicleReady.startsWith("Yes")
                        ? "Vehicle is confirmed ready for delivery."
                        : "Verify inspection before customer handover."}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    marginTop: "10px",
                    borderTop: "1px solid #edf0f4",
                    paddingTop: "10px",
                  }}
                >
                  <button
                    type="button"
                    className="intake-action-button orange"
                    disabled={isSavingInvoice}
                    style={{
                      minHeight: "34px",
                      fontSize: "11px",
                      fontWeight: 700,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      background: "linear-gradient(110deg, #ff631c, #f04c08)",
                      color: "#fff",
                      borderRadius: "5px",
                      border: 0,
                      cursor: "pointer",
                    }}
                    onClick={handleSaveInvoice}
                  >
                    <FileText size={15} />
                    {isSavingInvoice ? "Saving Invoice..." : "Save Invoice"}
                  </button>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                    <button
                      type="button"
                      className="intake-action-button"
                      style={{
                        minHeight: "34px",
                        fontSize: "11px",
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        background:
                          repairStatus === "Completed" ||
                          repairStatus === "Invoiced" ||
                          selectedOrder.status === "Invoiced"
                            ? "linear-gradient(110deg, #10b981, #059669)"
                            : "#2563eb",
                        color: "#fff",
                        borderRadius: "5px",
                        border: 0,
                        cursor: "pointer",
                      }}
                      onClick={handlePrintInvoice}
                    >
                      <Printer size={14} />
                      Print Invoice
                    </button>

                    <button
                      type="button"
                      className="intake-action-button"
                      style={{
                        minHeight: "34px",
                        fontSize: "11px",
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        background: "#0f172a",
                        color: "#fff",
                        borderRadius: "5px",
                        border: 0,
                        cursor: "pointer",
                      }}
                      onClick={handleDownloadInvoicePdf}
                    >
                      <Download size={14} />
                      Download PDF
                    </button>
                  </div>

                  <button
                    type="button"
                    className="intake-action-button outline"
                    style={{
                      minHeight: "28px",
                      fontSize: "10px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                    }}
                    onClick={() => {
                      setPrintDocType("invoice");
                      setTimeout(() => window.print(), 40);
                    }}
                  >
                    <Printer size={13} />
                    Print Job Card
                  </button>

                  <button
                    type="button"
                    className="intake-action-button"
                    style={{
                      minHeight: "28px",
                      fontSize: "10px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                      background: "#fff1f2",
                      color: "#e11d48",
                      border: "1px solid #fecaca",
                      borderRadius: "5px",
                      cursor: "pointer",
                      fontWeight: 600,
                      marginTop: "4px",
                    }}
                    onClick={() => setDeleteModalOrder(selectedOrder)}
                  >
                    <Trash2 size={13} />
                    Delete Work Order
                  </button>
                </div>
              </>
            ) : (
              <div className="work-order-gatepass-panel">
                <div className="quote-detail-number" style={{ marginTop: "6px" }}>
                  <div>
                    <small style={{ color: "#718099", fontSize: "10px" }}>Gate Pass No.</small>
                    <strong style={{ fontSize: "16px", display: "block", color: "#0f172a" }}>
                      GP-{String((selectedOrder.workOrderId || selectedOrder.id || "1").replace(/^WO-?/, "")).padStart(5, "0")}
                    </strong>
                  </div>
                  <span
                    className="quote-status-badge approved"
                    style={{ background: "#e1f7ea", color: "#078348", fontSize: "9px", padding: "4px 8px" }}
                  >
                    Authorized for Exit
                  </span>
                </div>

                {/* Gate Pass Verification Info */}
                <div className="quote-detail-block" style={{ marginTop: "8px" }}>
                  <h3><UserRound size={14} />Customer &amp; Vehicle Verification</h3>
                  <strong>{selectedOrder.customer}</strong>
                  <span>{selectedOrder.vehicle} · Plate: <strong style={{ color: "#0f172a" }}>{selectedOrder.plate || "TBD"}</strong></span>
                  {selectedOrder.customerPhone && (
                    <span style={{ fontSize: "9px", color: "#506982" }}>Phone: {selectedOrder.customerPhone}</span>
                  )}
                  <span style={{ fontSize: "9px", color: "#506982" }}>Assigned Mechanic: {assignedMechanic}</span>
                </div>

                {/* Security Clearance Checklist */}
                <div className="quote-detail-block" style={{ marginTop: "8px", borderTop: "1px solid #edf0f4", paddingTop: "8px" }}>
                  <h3><ShieldCheck size={14} style={{ color: "#10b981" }} />Gate Clearance Checklist</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "10px", marginTop: "4px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#166534" }}>
                      <Check size={13} style={{ color: "#10b981", flexShrink: 0 }} />
                      <span>Work Order Repairs &amp; Inspection Completed</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#166534" }}>
                      <Check size={13} style={{ color: "#10b981", flexShrink: 0 }} />
                      <span>Quality Road Test &amp; Multi-point Check Passed</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#166534" }}>
                      <Check size={13} style={{ color: "#10b981", flexShrink: 0 }} />
                      <span>Invoice &amp; Accounting Cleared ({money(selectedOrder.total)})</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#166534" }}>
                      <Check size={13} style={{ color: "#10b981", flexShrink: 0 }} />
                      <span>Vehicle Key &amp; Personal Belongings Handover OK</span>
                    </div>
                  </div>
                </div>

                {/* Gate Notice Box */}
                <div
                  style={{
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: "6px",
                    padding: "8px 10px",
                    margin: "10px 0 6px",
                    fontSize: "9px",
                    color: "#15803d",
                    lineHeight: 1.4,
                  }}
                >
                  <strong>Gate Clearance Authorization:</strong>
                  <p style={{ margin: "2px 0 0" }}>
                    This vehicle is approved to exit workshop premises. Handover is authorized for delivery to customer.
                  </p>
                </div>

                {/* Gate Pass Action Buttons */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    marginTop: "10px",
                    borderTop: "1px solid #edf0f4",
                    paddingTop: "10px",
                  }}
                >
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                    <button
                      type="button"
                      className="intake-action-button"
                      style={{
                        minHeight: "36px",
                        fontSize: "11.5px",
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        background: "linear-gradient(110deg, #10b981, #059669)",
                        color: "#fff",
                        borderRadius: "5px",
                        border: 0,
                        cursor: "pointer",
                        boxShadow: "0 2px 6px rgba(16, 185, 129, 0.25)",
                      }}
                      onClick={handlePrintGatePass}
                    >
                      <Printer size={15} />
                      Print Gate Pass
                    </button>

                    <button
                      type="button"
                      className="intake-action-button"
                      style={{
                        minHeight: "36px",
                        fontSize: "11.5px",
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        background: "#0f172a",
                        color: "#fff",
                        borderRadius: "5px",
                        border: 0,
                        cursor: "pointer",
                        boxShadow: "0 2px 6px rgba(15, 23, 42, 0.2)",
                      }}
                      onClick={handleDownloadGatePassPdf}
                    >
                      <Download size={15} />
                      Download PDF
                    </button>
                  </div>

                  <button
                    type="button"
                    className="intake-action-button outline"
                    style={{
                      minHeight: "28px",
                      fontSize: "10px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                      border: "1px solid #cbd5e1",
                      borderRadius: "5px",
                      background: "#fff",
                      color: "#475569",
                      cursor: "pointer",
                    }}
                    onClick={() => setSideCardTab("details")}
                  >
                    <ArrowLeft size={13} />
                    Back to Order Details
                  </button>
                </div>
              </div>
            )}
          </aside>
        ) : (
          <aside className="quote-detail-card" style={{ padding: "20px", textAlign: "center" }}>
            <ClipboardList size={36} style={{ color: "#94a3b8", margin: "0 auto 8px" }} />
            <p style={{ color: "#64748b", fontSize: "11px" }}>
              Select a work order from the list to view repair details and generate invoice.
            </p>
          </aside>
        )}
      </div>

      {/* Off-screen / Print-only Clean Minimalist A4 Gate Pass */}
      {selectedOrder && printDocType === "gatepass" && (
        <div className="printable-tax-invoice-wrapper" id="printable-gate-pass">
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
              leftTitle="RELEASED TO:"
              customerName={selectedOrder.customer}
              customerPhone={selectedOrder.customerPhone}
              vehicleDetails={[
                `${selectedOrder.vehicle}${selectedOrder.year ? ` (${selectedOrder.year})` : ""}`,
                `Plate: ${selectedOrder.plate || "TBD"}`,
              ]}
              advisorOrTech={`Assigned Technician: ${assignedMechanic || "Unassigned"}`}
              refColumns={[
                {
                  header: "GATE PASS NO.",
                  value: `GP-${String((selectedOrder.workOrderId || selectedOrder.id || "1").replace(/^WO-?/, "")).padStart(5, "0")}`,
                },
                {
                  header: "WORK ORDER / REF.",
                  value: `#${selectedOrder.workOrderId || selectedOrder.id}`,
                },
                {
                  header: "STATUS",
                  value: "Authorized for Exit",
                },
                {
                  header: "ISSUE DATE",
                  value: repairDate || new Date().toLocaleDateString("en-GB"),
                },
              ]}
            />

            <table className="clean-a4-items-table">
              <thead>
                <tr>
                  <th>Inspection &amp; Clearance Verification</th>
                  <th style={{ textAlign: "right", width: "160px" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <div className="item-title">Work Order Service &amp; Repairs Completed</div>
                    <div className="item-sub">{selectedOrder.service || "General Service / Repair"} - Quality inspected</div>
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700, color: "#15803d" }}>VERIFIED &amp; PASSED</td>
                </tr>
                <tr>
                  <td>
                    <div className="item-title">Invoice &amp; Accounting Clearance</div>
                    <div className="item-sub">Total Amount: {money(selectedOrder.total)} · Billing cleared</div>
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700, color: "#15803d" }}>CLEARED</td>
                </tr>
                <tr>
                  <td>
                    <div className="item-title">Customer Property &amp; Vehicle Condition Check</div>
                    <div className="item-sub">Interior / exterior inspected and personal items checked</div>
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700, color: "#15803d" }}>CHECKED</td>
                </tr>
                <tr>
                  <td>
                    <div className="item-title">Vehicle Key &amp; Documents Handover</div>
                    <div className="item-sub">Handed over to authorized recipient / vehicle owner</div>
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700, color: "#15803d" }}>RELEASED</td>
                </tr>
              </tbody>
            </table>

            <div className="clean-a4-totals-wrap">
              <div className="clean-a4-totals">
                <div>
                  <span>Clearance Status</span>
                  <span style={{ fontWeight: 700, color: "#15803d" }}>CLEARED</span>
                </div>
                <div>
                  <span>Invoice Total</span>
                  <span>{money(selectedOrder.total)}</span>
                </div>
                <div className="clean-total-line">
                  <span>Gate Exit Approval</span>
                  <span style={{ color: "#15803d" }}>APPROVED</span>
                </div>
              </div>
            </div>

            {resolveDocumentTermsText("gatepass", docSettings) && (
              <div className="clean-a4-terms">
                <h4>Gate Clearance Terms</h4>
                <p>{resolveDocumentTermsText("gatepass", docSettings)}</p>
              </div>
            )}

            {docSettings?.showSignatureLine !== false && (
              <div className="clean-a4-signatures">
                <div><div className="sig-line" /><span>Gate Security / Supervisor</span></div>
                <div><div className="sig-line" /><span>Customer Received</span></div>
              </div>
            )}

            <CleanA4Footer
              docSettings={docSettings}
              documentTitle="Gate Pass"
              documentNumber={`GP-${String((selectedOrder.workOrderId || selectedOrder.id || "1").replace(/^WO-?/, "")).padStart(5, "0")}`}
            />
          </div>
        </div>
      )}

      {/* Off-screen / Print-only Clean Minimalist A4 Tax Invoice */}
      {selectedOrder && printDocType === "invoice" && (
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
                {(docSettings?.crNumber || docSettings?.commercialReg || docSettings?.taxNumber || docSettings?.trn) && (
                  <div>
                    {[
                      (docSettings?.crNumber || docSettings?.commercialReg) ? `Co. Reg. No.: ${docSettings?.crNumber || docSettings?.commercialReg}` : null,
                      (docSettings?.taxNumber || docSettings?.trn) ? `Tax / VAT No.: ${docSettings?.taxNumber || docSettings?.trn}` : null,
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
              customerName={selectedOrder.customer}
              customerPhone={selectedOrder.customerPhone}
              vehicleDetails={[
                `${selectedOrder.vehicle}${selectedOrder.year ? ` (${selectedOrder.year})` : ""}`,
                `Plate: ${selectedOrder.plate || "TBD"}`,
              ]}
              advisorOrTech={assignedMechanic ? `Technician: ${assignedMechanic}` : undefined}
              scopeLabel="Service Scope"
              scopeValue={selectedOrder.service}
              refColumns={[
                {
                  header: "INVOICE NO.",
                  value: `INV-${String((selectedOrder.workOrderId || selectedOrder.id || "1").replace(/^WO-?/, "")).padStart(5, "0")}`,
                },
                {
                  header: "WORK ORDER / REF.",
                  value: `#${selectedOrder.workOrderId || selectedOrder.id}`,
                },
                {
                  header: "STATUS",
                  value: repairStatus,
                },
                {
                  header: "INVOICE DATE",
                  value: repairDate || new Date().toLocaleDateString("en-GB"),
                },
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
                {((selectedOrder.externalParts && selectedOrder.externalParts.length > 0) ||
                (selectedOrder.labourCharges && selectedOrder.labourCharges.length > 0)) ? (
                  <>
                    {(selectedOrder.externalParts || []).map((part: any, idx: number) => {
                      const price = (part.originalPrice || 0) + (part.commission || 0);
                      return (
                        <tr key={`part-${idx}`}>
                          <td><div className="item-title">{part.name || "Part"}</div></td>
                          <td style={{ textAlign: "center" }}>1</td>
                          <td style={{ textAlign: "right" }}>{money(price).replace(/^[A-Za-z]+\s*/, "")}</td>
                          <td style={{ textAlign: "right" }}>{typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0}%</td>
                          <td style={{ textAlign: "right", fontWeight: 600 }}>{money(price).replace(/^[A-Za-z]+\s*/, "")}</td>
                        </tr>
                      );
                    })}
                    {(selectedOrder.labourCharges || []).map((labour: any, idx: number) => {
                      const amount = labour.amount || 0;
                      const hours = labour.hours || 1;
                      const unitRate = hours > 0 ? amount / hours : amount;
                      return (
                        <tr key={`labour-${idx}`}>
                          <td>
                            <div className="item-title">{labour.service || "Labour"}</div>
                            {technicianNotes && idx === 0 && (
                              <div className="item-sub">Notes: {technicianNotes}</div>
                            )}
                          </td>
                          <td style={{ textAlign: "center" }}>{hours}</td>
                          <td style={{ textAlign: "right" }}>{money(unitRate).replace(/^[A-Za-z]+\s*/, "")}</td>
                          <td style={{ textAlign: "right" }}>{typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0}%</td>
                          <td style={{ textAlign: "right", fontWeight: 600 }}>{money(amount).replace(/^[A-Za-z]+\s*/, "")}</td>
                        </tr>
                      );
                    })}
                  </>
                ) : (
                  <tr>
                    <td>
                      <div className="item-title">{selectedOrder.service || "General Service & Repair"}</div>
                      {technicianNotes && <div className="item-sub">Notes: {technicianNotes}</div>}
                    </td>
                    <td style={{ textAlign: "center" }}>1</td>
                    <td style={{ textAlign: "right" }}>{money(selectedOrder.total).replace(/^[A-Za-z]+\s*/, "")}</td>
                    <td style={{ textAlign: "right" }}>{typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0}%</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{money(selectedOrder.total).replace(/^[A-Za-z]+\s*/, "")}</td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="clean-a4-totals-wrap">
              <div className="clean-a4-totals">
                <div>
                  <span>Subtotal without VAT</span>
                  <span>{money(selectedOrder.total).replace(/^[A-Za-z]+\s*/, "")}</span>
                </div>
                <div>
                  <span>VAT {typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0}%</span>
                  <span>{money((selectedOrder.total * (typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0)) / 100).replace(/^[A-Za-z]+\s*/, "")}</span>
                </div>
                <div className="clean-total-line">
                  <span>Total {currencyCode}</span>
                  <span>{money(selectedOrder.total + (selectedOrder.total * (typeof docSettings?.taxRate === "number" ? docSettings.taxRate : 0)) / 100).replace(/^[A-Za-z]+\s*/, "")}</span>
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
              documentNumber={`INV-${String((selectedOrder.workOrderId || selectedOrder.id || "1").replace(/^WO-?/, "")).padStart(5, "0")}`}
            />
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={!!deleteModalOrder}
        itemType="Work Order"
        itemId={deleteModalOrder?.workOrderId || deleteModalOrder?.id || ""}
        onConfirm={handleConfirmDeleteOrder}
        onCancel={() => setDeleteModalOrder(null)}
        isDeleting={isDeletingOrder}
      />
    </main>
  );
}

export default WorkOrders;
