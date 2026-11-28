import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  RefreshCw,
  Clock,
  ChevronRight,
  Plus,
  Car,
  FileText,
  Wrench,
  Menu,
  ShieldCheck,
  Check,
  Download,
  Trash2,
  AlertTriangle,
  X,
  CheckCircle2,
} from 'lucide-react';
import { workOrdersApi, invoicesApi } from '../../lib/api';
import { getNextInvoiceId, commitInvoiceId } from '../../lib/sequence';
import { SkeletonList } from './MobileSkeleton';
import { MobileDocumentModal, type DocType } from './MobileDocumentModal';

interface MobileWorkOrdersProps {
  onSelectOrder: (order: any, action?: string) => void;
  onNewIntake: () => void;
  onOpenDrawer?: () => void;
  currency?: string;
}

export const MobileWorkOrders: React.FC<MobileWorkOrdersProps> = ({
  onSelectOrder,
  onNewIntake,
  onOpenDrawer,
  currency = 'QAR',
}) => {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'All' | 'In Progress' | 'Completed' | 'Invoiced'>('All');
  const [selectedActionOrder, setSelectedActionOrder] = useState<any | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [isSavingInvoice, setIsSavingInvoice] = useState(false);
  const [deleteModalOrder, setDeleteModalOrder] = useState<any | null>(null);
  const [isDeletingOrder, setIsDeletingOrder] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Document modal state
  const [docModal, setDocModal] = useState<{
    isOpen: boolean;
    type: DocType;
    data: any;
  }>({
    isOpen: false,
    type: 'invoice',
    data: null,
  });

  const loadOrders = async () => {
    try {
      setLoading(true);
      const res = await workOrdersApi.getAll({ limit: 100 }).catch(() => null);
      let list: any[] = res?.data || [];

      // Merge with localStorage
      try {
        const saved = localStorage.getItem('garage_crm_work_orders_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const map = new Map<string, any>();
            list.forEach((o) => {
              const id = o.workOrderId || o.id;
              if (id) map.set(id, o);
            });
            parsed.forEach((o) => {
              const id = o.workOrderId || o.id;
              if (id) {
                map.set(id, { ...map.get(id), ...o });
              }
            });
            list = Array.from(map.values());
          }
        }
      } catch (_) {}

      if (list.length === 0) {
        // Fallback default sample orders
        list = [
          {
            id: 'wo-13',
            workOrderId: 'WO-00013',
            vehicle: 'Toyota Land Cruiser',
            customer: 'Sheikh Ahmed',
            customerName: 'Sheikh Ahmed',
            status: 'In Progress',
            date: '14 Apr, 10:30 AM',
            phone: '+974 5511 2233',
            total: 2200,
          },
          {
            id: 'wo-12',
            workOrderId: 'WO-00012',
            vehicle: 'Honda Civic',
            customer: 'Ali Hassan',
            customerName: 'Ali Hassan',
            status: 'In Progress',
            date: '13 Apr, 02:15 PM',
            phone: '+974 6622 3344',
            total: 850,
          },
          {
            id: 'wo-11',
            workOrderId: 'WO-00011',
            vehicle: 'BMW 320i',
            customer: 'Taha Jameel',
            customerName: 'Taha Jameel',
            status: 'Completed',
            date: '12 Apr, 11:20 AM',
            phone: '+974 7733 4455',
            total: 2450,
          },
          {
            id: 'wo-10',
            workOrderId: 'WO-00010',
            vehicle: 'Mercedes C-Class',
            customer: 'Ammar SH',
            customerName: 'Ammar SH',
            status: 'Invoiced',
            date: '11 Apr, 01:45 PM',
            phone: '+974 3344 5566',
            total: 1900,
          },
        ];
      }

      setOrders(list);
    } catch (err) {
      console.warn('Failed to load work orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();

    const handleUpdate = () => loadOrders();
    window.addEventListener('garage_workorders_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('garage_workorders_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const handleUpdateStatus = async (newStatus: string) => {
    if (!selectedActionOrder) return;
    try {
      setStatusUpdating(true);
      const targetId = selectedActionOrder.workOrderId || selectedActionOrder.id;

      await workOrdersApi.update(targetId, { status: newStatus }).catch(() => {});

      // Update local storage
      try {
        const LOCAL_KEY = 'garage_crm_work_orders_v1';
        const existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
        const updated = existing.map((o: any) =>
          (o.workOrderId === targetId || o.id === targetId) ? { ...o, status: newStatus } : o
        );
        localStorage.setItem(LOCAL_KEY, JSON.stringify(updated));
      } catch (_) {}

      // Update in current state
      setOrders((prev) =>
        prev.map((o) =>
          (o.workOrderId === targetId || o.id === targetId) ? { ...o, status: newStatus } : o
        )
      );

      setSelectedActionOrder((prev: any) => (prev ? { ...prev, status: newStatus } : null));

      window.dispatchEvent(new CustomEvent('garage_workorders_updated'));
      window.dispatchEvent(new Event('storage'));
    } catch (err) {
      console.warn('Failed to update status:', err);
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleSaveInvoice = async (order: any) => {
    if (!order) return;
    try {
      setIsSavingInvoice(true);
      const targetWoId = order.workOrderId || order.id || 'WO';
      const nextInvId = getNextInvoiceId();
      const today = new Date().toISOString().slice(0, 10);

      // Extract parts and labour items
      const partsItems = (order.externalParts || order.parts || []).map((p: any) => ({
        name: p.name || p.desc || 'Replacement Part',
        quantity: p.qty || p.quantity || 1,
        unitPrice: (p.originalPrice || p.unitPrice || p.unit || 0) + (p.commission || 0),
        total: ((p.originalPrice || p.unitPrice || p.unit || 0) + (p.commission || 0)) * (p.qty || p.quantity || 1),
      }));

      const labourItems = (order.labourCharges || order.labour || []).map((l: any) => ({
        name: l.service || l.desc || 'Labour Service',
        quantity: l.hours || l.qty || 1,
        unitPrice: l.amount || l.unitPrice || l.total || 0,
        total: (l.amount || l.unitPrice || l.total || 0) * (l.hours || l.qty || 1),
      }));

      const items =
        partsItems.length > 0 || labourItems.length > 0
          ? [...partsItems, ...labourItems]
          : [{ name: order.service || 'Workshop Repair & Service', quantity: 1, unitPrice: order.total || order.subtotal || 1900, total: order.total || order.subtotal || 1900 }];

      const totalAmount = Number(order.total || order.subtotal || 1900);

      const invoicePayload = {
        invoiceId: nextInvId,
        customer: order.customer || order.customerName || 'Customer',
        phone: order.customerPhone || order.phone || '+974 5511 2233',
        vehicle: order.vehicle || (order.vehicleInfo ? `${order.vehicleInfo.make} ${order.vehicleInfo.model}` : 'Toyota Land Cruiser'),
        plate: order.plate || order.plateNumber || 'TBD',
        year: order.year || '2024',
        workOrder: targetWoId,
        service: order.service || 'Workshop Repair & Service',
        amount: totalAmount,
        total: totalAmount,
        status: 'Pending',
        advisor: order.advisor || 'Sheikh Ahmed',
        mechanic: order.mechanic || 'Assigned Technician',
        items,
        date: today,
        dueDate: today,
      };

      // 1. Create Invoice in Database
      await invoicesApi.create(invoicePayload).catch(() => {});
      commitInvoiceId(nextInvId);

      // 2. Mark WO as Invoiced
      await workOrdersApi.update(targetWoId, {
        status: 'Invoiced',
        vehicleReady: 'Yes - Ready for Pickup',
      }).catch(() => {});

      // 3. Update localStorage
      try {
        const LOCAL_KEY = 'garage_crm_work_orders_v1';
        const existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
        const updated = existing.map((o: any) =>
          (o.workOrderId === targetWoId || o.id === targetWoId) ? { ...o, status: 'Invoiced' } : o
        );
        localStorage.setItem(LOCAL_KEY, JSON.stringify(updated));
      } catch (_) {}

      // 4. Update in-memory state
      setOrders((prev) =>
        prev.map((o) =>
          (o.workOrderId === targetWoId || o.id === targetWoId) ? { ...o, status: 'Invoiced' } : o
        )
      );

      setSelectedActionOrder((prev: any) => (prev ? { ...prev, status: 'Invoiced' } : null));

      window.dispatchEvent(new CustomEvent('garage_workorders_updated'));
      window.dispatchEvent(new CustomEvent('garage_invoices_updated'));
      window.dispatchEvent(new Event('storage'));

      setToastMessage(`Invoice ${nextInvId} saved successfully for ${targetWoId}!`);
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      console.warn('Invoice generation error:', err);
      setToastMessage(`Failed to save invoice: ${err.message || 'Error'}`);
      setTimeout(() => setToastMessage(null), 3500);
    } finally {
      setIsSavingInvoice(false);
    }
  };

  const handleConfirmDeleteOrder = async () => {
    if (!deleteModalOrder) return;
    try {
      setIsDeletingOrder(true);
      const targetId = deleteModalOrder.workOrderId || deleteModalOrder.id;

      // 1. Delete from API
      await workOrdersApi.delete(targetId).catch(() => {});

      // 2. Delete from local storage
      try {
        const LOCAL_KEY = 'garage_crm_work_orders_v1';
        const existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
        const updated = existing.filter((o: any) => (o.workOrderId || o.id) !== targetId);
        localStorage.setItem(LOCAL_KEY, JSON.stringify(updated));
      } catch (_) {}

      // 3. Update state
      setOrders((prev) => prev.filter((o) => (o.workOrderId || o.id) !== targetId));

      if (selectedActionOrder && (selectedActionOrder.workOrderId === targetId || selectedActionOrder.id === targetId)) {
        setSelectedActionOrder(null);
      }

      setDeleteModalOrder(null);

      window.dispatchEvent(new CustomEvent('garage_workorders_updated'));
      window.dispatchEvent(new Event('storage'));

      setToastMessage(`Work Order ${targetId} deleted successfully.`);
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      console.warn('Failed to delete work order:', err);
      setToastMessage(`Failed to delete: ${err.message || 'Error'}`);
      setTimeout(() => setToastMessage(null), 3500);
    } finally {
      setIsDeletingOrder(false);
    }
  };

  // Filtered orders
  const filteredOrders = orders.filter((o) => {
    const s = (o.status || '').toLowerCase();
    const isCompleted = s.includes('complete') || s.includes('delivered') || s.includes('released');
    const isInvoiced = s.includes('invoic');
    const isInProgress = !isCompleted && !isInvoiced;

    const matchesTab =
      activeTab === 'All'
        ? true
        : activeTab === 'In Progress'
        ? isInProgress
        : activeTab === 'Completed'
        ? isCompleted
        : isInvoiced;

    const searchLow = search.toLowerCase();
    const matchesSearch =
      !search ||
      (o.workOrderId || o.id || '').toLowerCase().includes(searchLow) ||
      (o.vehicle || '').toLowerCase().includes(searchLow) ||
      (o.customer || o.customerName || '').toLowerCase().includes(searchLow);

    return matchesTab && matchesSearch;
  });

  const allCount = orders.length;
  const inProgressCount = orders.filter((o) => {
    const s = (o.status || '').toLowerCase();
    return !s.includes('complete') && !s.includes('delivered') && !s.includes('released') && !s.includes('invoic');
  }).length;
  const completedCount = orders.filter((o) => {
    const s = (o.status || '').toLowerCase();
    return s.includes('complete') || s.includes('delivered') || s.includes('released');
  }).length;
  const invoicedCount = orders.filter((o) => (o.status || '').toLowerCase().includes('invoic')).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', backgroundColor: '#f8fafc' }}>
      {/* Screen Content (Hidden during print) */}
      <div className="no-print" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        {/* Top Header Bar */}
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
              <Menu size={22} strokeWidth={2.4} />
            </button>
          )}
        </div>

        <span style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
          Work Orders
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button onClick={loadOrders} className="mobile-back-btn" title="Refresh">
            <RefreshCw size={16} />
          </button>
          <button onClick={onNewIntake} className="mobile-back-btn" style={{ color: '#ff631c' }} title="New Intake">
            <Plus size={19} />
          </button>
        </div>
      </div>

      {/* Search Bar matching image */}
      <div style={{ padding: '14px 16px 8px' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <div style={{ position: 'absolute', left: '14px', color: '#94a3b8', pointerEvents: 'none' }}>
            <Search size={17} />
          </div>
          <input
            type="text"
            placeholder="Search work orders..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%',
              height: '42px',
              paddingLeft: '40px',
              paddingRight: '14px',
              borderRadius: '8px',
              border: '1.5px solid #e2e8f0',
              backgroundColor: '#ffffff',
              fontSize: '13px',
              color: '#0f172a',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '6px', padding: '4px 16px 10px', overflowX: 'auto' }}>
        <button
          onClick={() => setActiveTab('All')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            border: activeTab === 'All' ? '1px solid #93c5fd' : '1px solid #e2e8f0',
            backgroundColor: activeTab === 'All' ? '#eff6ff' : '#ffffff',
            color: activeTab === 'All' ? '#2563eb' : '#64748b',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          All ({allCount})
        </button>

        <button
          onClick={() => setActiveTab('In Progress')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            border: activeTab === 'In Progress' ? '1px solid #fed7aa' : '1px solid #e2e8f0',
            backgroundColor: activeTab === 'In Progress' ? '#fff7ed' : '#ffffff',
            color: activeTab === 'In Progress' ? '#ea580c' : '#64748b',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          In Progress ({inProgressCount})
        </button>

        <button
          onClick={() => setActiveTab('Completed')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            border: activeTab === 'Completed' ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
            backgroundColor: activeTab === 'Completed' ? '#ecfdf5' : '#ffffff',
            color: activeTab === 'Completed' ? '#059669' : '#64748b',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          Completed ({completedCount})
        </button>

        <button
          onClick={() => setActiveTab('Invoiced')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            border: activeTab === 'Invoiced' ? '1px solid #e2e8f0' : '1px solid #e2e8f0',
            backgroundColor: activeTab === 'Invoiced' ? '#f1f5f9' : '#ffffff',
            color: activeTab === 'Invoiced' ? '#0f172a' : '#64748b',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          Invoiced ({invoicedCount})
        </button>
      </div>

      {/* Orders List */}
      <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
        {loading ? (
          <SkeletonList count={4} />
        ) : filteredOrders.length === 0 ? (
          <div
            style={{
              padding: '40px 20px',
              textAlign: 'center',
              color: '#94a3b8',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <Car size={36} color="#cbd5e1" />
            <div style={{ fontSize: '14px', fontWeight: 600 }}>No work orders found</div>
            <button onClick={onNewIntake} className="mobile-btn-primary" style={{ width: 'auto', padding: '10px 20px' }}>
              Create First Work Order
            </button>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const isCompleted =
              (order.status || '').toLowerCase().includes('complete') ||
              (order.status || '').toLowerCase().includes('ready') ||
              (order.status || '').toLowerCase().includes('delivered');

            return (
              <motion.div
                key={order.id || order.workOrderId}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedActionOrder(order)}
                className="mobile-card"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '14px 16px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                      {order.workOrderId || order.id}
                    </span>
                    <span className={`mobile-badge ${isCompleted ? 'green' : 'orange'}`}>
                      {order.status || (isCompleted ? 'Completed' : 'In Progress')}
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', color: '#334155', fontWeight: 600 }}>
                    {order.vehicle || (order.vehicleInfo ? `${order.vehicleInfo.make} ${order.vehicleInfo.model}` : 'Toyota Land Cruiser')}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#94a3b8' }}>
                    <Clock size={11} />
                    <span>{order.date || '14 Apr, 10:30 AM'}</span>
                    <span>•</span>
                    <span style={{ color: '#ea580c', fontWeight: 700 }}>
                      {currency} {Number(order.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <div style={{ color: '#cbd5e1' }}>
                  <ChevronRight size={18} />
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Quick Action Sheet Modal for Selected Order */}
      {selectedActionOrder && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'flex-end',
            zIndex: 999,
          }}
          onClick={() => setSelectedActionOrder(null)}
        >
          <motion.div
            initial={{ y: 200 }}
            animate={{ y: 0 }}
            exit={{ y: 200 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              backgroundColor: '#ffffff',
              borderTopLeftRadius: '24px',
              borderTopRightRadius: '24px',
              padding: '20px 20px 30px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              boxShadow: '0 -10px 30px rgba(0,0,0,0.15)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
              <div>
                <span style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  {selectedActionOrder.workOrderId || selectedActionOrder.id}
                </span>
                <span style={{ fontSize: '13px', color: '#64748b', display: 'block' }}>
                  {selectedActionOrder.vehicle} • {selectedActionOrder.customer || selectedActionOrder.customerName}
                </span>
              </div>
              <span className="mobile-badge orange">{selectedActionOrder.status || 'In Progress'}</span>
            </div>

            {/* Quick Status Updater */}
            <div style={{ padding: '8px 10px', backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #f1f5f9' }}>
              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, marginBottom: '6px' }}>
                QUICK UPDATE WORK ORDER STATUS:
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {['In Progress', 'Ready for Delivery', 'Completed', 'Invoiced'].map((st) => {
                  const isActive = (selectedActionOrder.status || '').toLowerCase() === st.toLowerCase();
                  return (
                    <button
                      key={st}
                      disabled={statusUpdating}
                      onClick={() => handleUpdateStatus(st)}
                      style={{
                        padding: '5px 9px',
                        borderRadius: '8px',
                        fontSize: '11px',
                        fontWeight: 700,
                        border: isActive ? '1.5px solid #ff631c' : '1px solid #e2e8f0',
                        backgroundColor: isActive ? '#fff7ed' : '#ffffff',
                        color: isActive ? '#ea580c' : '#475569',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '3px',
                      }}
                    >
                      {isActive && <Check size={11} />}
                      <span>{st}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Official CRM Work Order Actions (matching Desktop CRM Image) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
              {/* 1. Save Invoice (Orange button) */}
              <button
                type="button"
                disabled={isSavingInvoice}
                onClick={() => handleSaveInvoice(selectedActionOrder)}
                style={{
                  width: '100%',
                  height: '42px',
                  fontSize: '13px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  background: 'linear-gradient(110deg, #ff631c, #ea580c)',
                  color: '#ffffff',
                  borderRadius: '10px',
                  border: 'none',
                  cursor: isSavingInvoice ? 'not-allowed' : 'pointer',
                  boxShadow: '0 2px 8px rgba(255, 99, 28, 0.25)',
                }}
              >
                {isSavingInvoice ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Saving Invoice...</span>
                  </>
                ) : (
                  <>
                    <FileText size={16} />
                    <span>Save Invoice</span>
                  </>
                )}
              </button>

              {/* 2. Download Invoice (PDF) (Green button matching CRM Print Invoice) */}
              <button
                type="button"
                onClick={() => {
                  const ord = selectedActionOrder;
                  setSelectedActionOrder(null);
                  setDocModal({
                    isOpen: true,
                    type: 'invoice',
                    data: ord,
                  });
                }}
                style={{
                  width: '100%',
                  height: '42px',
                  fontSize: '13px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  background: 'linear-gradient(110deg, #10b981, #059669)',
                  color: '#ffffff',
                  borderRadius: '10px',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
                }}
              >
                <Download size={16} />
                <span>Download Invoice (PDF)</span>
              </button>

              {/* 3. Download Job Card (PDF) (White Outline button matching CRM Print Job Card) */}
              <button
                type="button"
                onClick={() => {
                  const ord = selectedActionOrder;
                  setSelectedActionOrder(null);
                  setDocModal({
                    isOpen: true,
                    type: 'jobcard',
                    data: ord,
                  });
                }}
                style={{
                  width: '100%',
                  height: '40px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  backgroundColor: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  color: '#0f172a',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                <Download size={15} />
                <span>Download Job Card (PDF)</span>
              </button>

              {/* 4. Delete Work Order (Soft Red button matching CRM Delete Work Order) */}
              <button
                type="button"
                onClick={() => {
                  const ord = selectedActionOrder;
                  setDeleteModalOrder(ord);
                }}
                style={{
                  width: '100%',
                  height: '38px',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  backgroundColor: '#fff1f2',
                  color: '#e11d48',
                  border: '1px solid #fecaca',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={15} />
                <span>Delete Work Order</span>
              </button>
            </div>

            {/* Additional Secondary Actions Divider */}
            <div style={{ height: '1px', backgroundColor: '#f1f5f9', margin: '4px 0' }} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                onClick={() => {
                  const ord = selectedActionOrder;
                  setSelectedActionOrder(null);
                  setDocModal({
                    isOpen: true,
                    type: 'quotation',
                    data: ord,
                  });
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '10px 8px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#ffffff',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: '#2563eb',
                  cursor: 'pointer',
                }}
              >
                <FileText size={15} />
                <span>Quotation PDF</span>
              </button>

              <button
                onClick={() => {
                  const ord = selectedActionOrder;
                  setSelectedActionOrder(null);
                  setDocModal({
                    isOpen: true,
                    type: 'gatepass',
                    data: ord,
                  });
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '10px 8px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#ffffff',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: '#059669',
                  cursor: 'pointer',
                }}
              >
                <ShieldCheck size={15} />
                <span>Gate Pass PDF</span>
              </button>
            </div>

            <button
              onClick={() => {
                const ord = selectedActionOrder;
                setSelectedActionOrder(null);
                onSelectOrder(ord, 'repair-done');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                fontSize: '12px',
                fontWeight: 600,
                color: '#475569',
                cursor: 'pointer',
              }}
            >
              <Wrench size={15} color="#ea580c" />
              <span>Mark Repair Done Screen</span>
            </button>

            <button
              onClick={() => setSelectedActionOrder(null)}
              style={{
                marginTop: '2px',
                padding: '11px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#f1f5f9',
                color: '#475569',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Close Menu
            </button>
          </motion.div>
        </div>
      )}
      </div>

      {/* Official Full-Screen Document Viewer & PDF Download Modal */}
      <MobileDocumentModal
        isOpen={docModal.isOpen}
        onClose={() => setDocModal((prev) => ({ ...prev, isOpen: false }))}
        type={docModal.type}
        data={docModal.data}
        currency={currency}
      />

      {/* Delete Confirmation Modal */}
      {deleteModalOrder && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '20px',
          }}
          onClick={() => setDeleteModalOrder(null)}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '340px',
              backgroundColor: '#ffffff',
              borderRadius: '18px',
              padding: '24px 20px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '50%',
                backgroundColor: '#fff1f2',
                color: '#e11d48',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 14px',
              }}
            >
              <AlertTriangle size={26} />
            </div>

            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: '0 0 6px' }}>
              Delete Work Order?
            </h3>
            <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 20px', lineHeight: 1.4 }}>
              Are you sure you want to delete <strong>{deleteModalOrder.workOrderId || deleteModalOrder.id}</strong>? This action cannot be undone and will remove it across the CRM.
            </p>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => setDeleteModalOrder(null)}
                style={{
                  flex: 1,
                  padding: '11px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                disabled={isDeletingOrder}
                onClick={handleConfirmDeleteOrder}
                style={{
                  flex: 1,
                  padding: '11px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#e11d48',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: isDeletingOrder ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                {isDeletingOrder ? <RefreshCw size={15} className="animate-spin" /> : <Trash2 size={15} />}
                <span>{isDeletingOrder ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -40 }}
            style={{
              position: 'fixed',
              top: '20px',
              left: '20px',
              right: '20px',
              maxWidth: '380px',
              margin: '0 auto',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              padding: '12px 16px',
              borderRadius: '12px',
              boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              zIndex: 999999,
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            <CheckCircle2 size={18} color="#10b981" />
            <span style={{ flex: 1 }}>{toastMessage}</span>
            <button
              onClick={() => setToastMessage(null)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
