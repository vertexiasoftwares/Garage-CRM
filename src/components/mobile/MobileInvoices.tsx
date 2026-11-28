import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  RefreshCw,
  Clock,
  ChevronRight,
  Plus,
  Receipt,
  Menu,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { invoicesApi } from '../../lib/api';
import { SkeletonList } from './MobileSkeleton';

interface MobileInvoicesProps {
  onSelectInvoice: (invoice: any) => void;
  onNewIntake: () => void;
  onOpenDrawer?: () => void;
  currency?: string;
}

export const MobileInvoices: React.FC<MobileInvoicesProps> = ({
  onSelectInvoice,
  onNewIntake,
  onOpenDrawer,
  currency = 'QAR',
}) => {
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'All' | 'Pending' | 'Paid'>('All');

  const loadInvoices = async () => {
    try {
      setLoading(true);

      // 1. Fetch from backend API
      const res = await invoicesApi.getAll({ limit: 100 }).catch(() => null);
      let list: any[] = res?.data || [];

      // 2. Merge with POS invoices & local storage
      try {
        const localPos = JSON.parse(localStorage.getItem('garage-pos-invoices') || '[]');
        if (Array.isArray(localPos) && localPos.length > 0) {
          const map = new Map<string, any>();
          list.forEach((inv) => {
            const id = inv.invoiceId || inv.id;
            if (id) map.set(id, inv);
          });
          localPos.forEach((pos: any) => {
            const id = pos.id || pos.invoiceId;
            if (id && !map.has(id)) {
              map.set(id, {
                id,
                invoiceId: id,
                customer: pos.customer?.name || 'Walk-in Customer',
                phone: pos.customer?.phone || '',
                vehicle: pos.customer?.vehicle || 'Over The Counter',
                service: 'POS Sale',
                amount: pos.total || pos.amount || 0,
                status: pos.status || 'Paid',
                date: pos.date || new Date().toISOString().split('T')[0],
                items: pos.items || [],
              });
            }
          });
          list = Array.from(map.values());
        }
      } catch (_) {}

      // Fallback samples if database and storage are empty
      if (list.length === 0) {
        list = [
          {
            id: 'inv-145',
            invoiceId: 'INV-00145',
            workOrder: 'WO-00013',
            customer: 'Ali Hassan',
            phone: '+974 5512 3456',
            vehicle: 'Toyota Land Cruiser',
            plate: 'QA-12345',
            service: 'AC Overhaul & Brake Service',
            amount: 1900.0,
            status: 'Paid',
            date: '14/04/2025',
            dueDate: '14/04/2025',
          },
          {
            id: 'inv-144',
            invoiceId: 'INV-00144',
            workOrder: 'WO-00012',
            customer: 'Sheikh Ahmed',
            phone: '+974 6622 3344',
            vehicle: 'Honda Civic',
            plate: 'QA-77889',
            service: 'Brake Replacement & Oil Change',
            amount: 850.0,
            status: 'Pending',
            date: '13/04/2025',
            dueDate: '20/04/2025',
          },
          {
            id: 'inv-143',
            invoiceId: 'INV-00143',
            workOrder: 'WO-00011',
            customer: 'Taha Jameel',
            phone: '+974 7733 4455',
            vehicle: 'BMW 320i',
            plate: 'QA-44556',
            service: 'Major Maintenance Service',
            amount: 2450.0,
            status: 'Paid',
            date: '12/04/2025',
            dueDate: '12/04/2025',
          },
        ];
      }

      setInvoices(list);
    } catch (err) {
      console.warn('Failed to load invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();

    const handleUpdate = () => loadInvoices();
    window.addEventListener('garage_invoices_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('garage_invoices_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const filteredInvoices = invoices.filter((inv) => {
    const s = (inv.status || '').toLowerCase();
    const isPaid = s.includes('paid');
    const isPending = !isPaid;

    const matchesTab =
      activeTab === 'All' ? true : activeTab === 'Paid' ? isPaid : isPending;

    const searchLow = search.toLowerCase();
    const matchesSearch =
      !search ||
      (inv.invoiceId || inv.id || '').toLowerCase().includes(searchLow) ||
      (inv.customer || inv.customerName || '').toLowerCase().includes(searchLow) ||
      (inv.vehicle || '').toLowerCase().includes(searchLow) ||
      (inv.workOrder || '').toLowerCase().includes(searchLow);

    return matchesTab && matchesSearch;
  });

  const paidCount = invoices.filter((i) => (i.status || '').toLowerCase().includes('paid')).length;
  const pendingCount = invoices.filter((i) => !(i.status || '').toLowerCase().includes('paid')).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', backgroundColor: '#f8fafc' }}>
      {/* Top Header Bar */}
      <div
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

        <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
          Invoices
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button onClick={loadInvoices} className="mobile-back-btn" title="Refresh">
            <RefreshCw size={16} />
          </button>
          <button onClick={onNewIntake} className="mobile-back-btn" style={{ color: '#ff631c' }} title="New Intake">
            <Plus size={19} />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div style={{ padding: '14px 16px 8px' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <div style={{ position: 'absolute', left: '14px', color: '#94a3b8', pointerEvents: 'none' }}>
            <Search size={17} />
          </div>
          <input
            type="text"
            placeholder="Search invoice #, customer, car, WO..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%',
              height: '42px',
              paddingLeft: '40px',
              paddingRight: '14px',
              borderRadius: '10px',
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
      <div style={{ display: 'flex', gap: '6px', padding: '4px 16px 12px', overflowX: 'auto' }}>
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
          All ({invoices.length})
        </button>

        <button
          onClick={() => setActiveTab('Pending')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            border: activeTab === 'Pending' ? '1px solid #fed7aa' : '1px solid #e2e8f0',
            backgroundColor: activeTab === 'Pending' ? '#fff7ed' : '#ffffff',
            color: activeTab === 'Pending' ? '#ea580c' : '#64748b',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          Pending ({pendingCount})
        </button>

        <button
          onClick={() => setActiveTab('Paid')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            border: activeTab === 'Paid' ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
            backgroundColor: activeTab === 'Paid' ? '#ecfdf5' : '#ffffff',
            color: activeTab === 'Paid' ? '#059669' : '#64748b',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          Paid ({paidCount})
        </button>
      </div>

      {/* Invoices List */}
      <div style={{ padding: '0 16px 20px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
        {loading ? (
          <SkeletonList count={4} />
        ) : filteredInvoices.length === 0 ? (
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
            <Receipt size={36} color="#cbd5e1" />
            <div style={{ fontSize: '14px', fontWeight: 600 }}>No invoices found</div>
            <button onClick={onNewIntake} className="mobile-btn-primary" style={{ width: 'auto', padding: '10px 20px' }}>
              Create Work Order / Intake
            </button>
          </div>
        ) : (
          filteredInvoices.map((inv) => {
            const invId = inv.invoiceId || inv.id;
            const isPaid = (inv.status || '').toLowerCase().includes('paid');
            const amt = Number(inv.amount || inv.total || 0);

            return (
              <motion.div
                key={invId}
                whileTap={{ scale: 0.98 }}
                onClick={() => onSelectInvoice(inv)}
                className="mobile-card"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '14px 16px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                      {invId}
                    </span>
                    <span className={`mobile-badge ${isPaid ? 'green' : 'orange'}`}>
                      {isPaid ? 'Paid' : 'Pending'}
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', color: '#1e293b', fontWeight: 600 }}>
                    {inv.customer || inv.customerName || 'Customer'}
                    <span style={{ color: '#94a3b8', fontWeight: 400, marginLeft: '6px' }}>•</span>
                    <span style={{ color: '#475569', fontWeight: 500, marginLeft: '6px' }}>
                      {inv.vehicle || 'Vehicle'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#94a3b8' }}>
                    <Clock size={11} />
                    <span>{inv.date || 'Today'}</span>
                    {inv.workOrder && (
                      <>
                        <span>•</span>
                        <span style={{ color: '#2563eb', fontWeight: 600 }}>{inv.workOrder}</span>
                      </>
                    )}
                    <span>•</span>
                    <span style={{ color: '#ea580c', fontWeight: 700 }}>
                      {currency} {amt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#cbd5e1' }}>
                  {isPaid ? (
                    <CheckCircle size={16} color="#10b981" />
                  ) : (
                    <AlertCircle size={16} color="#f59e0b" />
                  )}
                  <ChevronRight size={18} />
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
};
export default MobileInvoices;

