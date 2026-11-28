import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  RefreshCw,
  Clock,
  ChevronRight,
  Plus,
  FileText,
  Menu,
  CheckCircle,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { quotationsApi } from '../../lib/api';
import { SkeletonList } from './MobileSkeleton';

interface MobileQuotationsProps {
  onSelectQuotation: (quote: any) => void;
  onNewIntake: () => void;
  onOpenDrawer?: () => void;
  currency?: string;
}

export const MobileQuotations: React.FC<MobileQuotationsProps> = ({
  onSelectQuotation,
  onNewIntake,
  onOpenDrawer,
  currency = 'QAR',
}) => {
  const [loading, setLoading] = useState(true);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');

  const loadQuotations = async () => {
    try {
      setLoading(true);

      // 1. Fetch from backend API
      const res = await quotationsApi.getAll({ limit: 100 }).catch(() => null);
      let list: any[] = res?.data || [];

      // 2. Merge with local storage
      try {
        const saved = localStorage.getItem('garage_crm_quotations_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const map = new Map<string, any>();
            list.forEach((q) => {
              const id = q.quotationId || q.id;
              if (id) map.set(id, q);
            });
            parsed.forEach((q) => {
              const id = q.quotationId || q.id;
              if (id) {
                map.set(id, { ...map.get(id), ...q });
              }
            });
            list = Array.from(map.values());
          }
        }
      } catch (_) {}

      // Fallback samples if database and storage are empty
      if (list.length === 0) {
        list = [
          {
            id: 'qt-18',
            quotationId: 'QT-00018',
            workOrderId: 'WO-00018',
            customer: 'Ali Hassan',
            vehicle: 'Toyota Land Cruiser',
            plate: 'QA-12345',
            service: 'AC Overhaul & Brake Service',
            amount: 2200.0,
            status: 'Approved',
            date: '14/04/2025',
            advisor: 'Sheikh Ahmed',
          },
          {
            id: 'qt-17',
            quotationId: 'QT-00017',
            workOrderId: 'WO-00017',
            customer: 'Sheikh Ahmed',
            vehicle: 'Lexus LX 570',
            plate: 'QA-77889',
            service: 'Full Suspension Diagnostic',
            amount: 3450.0,
            status: 'Awaiting Approval',
            date: '14/04/2025',
            advisor: 'Sheikh Ahmed',
          },
          {
            id: 'qt-16',
            quotationId: 'QT-00016',
            workOrderId: 'WO-00016',
            customer: 'Taha Jameel',
            vehicle: 'BMW 320i',
            plate: 'QA-44556',
            service: 'Engine Oil & Filter Service',
            amount: 650.0,
            status: 'Approved',
            date: '13/04/2025',
            advisor: 'Sheikh Ahmed',
          },
          {
            id: 'qt-15',
            quotationId: 'QT-00015',
            workOrderId: 'WO-00015',
            customer: 'Ammar SH',
            vehicle: 'Nissan Patrol',
            plate: 'QA-99112',
            service: 'Transmission Fluid & Filter',
            amount: 1100.0,
            status: 'Rejected',
            date: '12/04/2025',
            advisor: 'Sheikh Ahmed',
          },
        ];
      }

      setQuotes(list);
    } catch (err) {
      console.warn('Failed to load quotations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuotations();

    const handleUpdate = () => loadQuotations();
    window.addEventListener('garage_quotations_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('garage_quotations_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const filteredQuotes = quotes.filter((q) => {
    const s = (q.status || '').toLowerCase();
    const isPending = s.includes('await') || s.includes('pend');
    const isApproved = s.includes('approv');
    const isRejected = s.includes('reject');

    const matchesTab =
      activeTab === 'All'
        ? true
        : activeTab === 'Pending'
        ? isPending
        : activeTab === 'Approved'
        ? isApproved
        : isRejected;

    const searchLow = search.toLowerCase();
    const matchesSearch =
      !search ||
      (q.quotationId || q.id || '').toLowerCase().includes(searchLow) ||
      (q.customer || q.customerName || '').toLowerCase().includes(searchLow) ||
      (q.vehicle || '').toLowerCase().includes(searchLow) ||
      (q.plate || q.plateNumber || '').toLowerCase().includes(searchLow);

    return matchesTab && matchesSearch;
  });

  const pendingCount = quotes.filter((q) => {
    const s = (q.status || '').toLowerCase();
    return s.includes('await') || s.includes('pend');
  }).length;

  const approvedCount = quotes.filter((q) => {
    const s = (q.status || '').toLowerCase();
    return s.includes('approv');
  }).length;

  const rejectedCount = quotes.filter((q) => {
    const s = (q.status || '').toLowerCase();
    return s.includes('reject');
  }).length;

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
          Quotations
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button onClick={loadQuotations} className="mobile-back-btn" title="Refresh">
            <RefreshCw size={16} />
          </button>
          <button onClick={onNewIntake} className="mobile-back-btn" style={{ color: '#ff631c' }} title="New Quotation">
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
            placeholder="Search quotation #, customer, car..."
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
          All ({quotes.length})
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
          onClick={() => setActiveTab('Approved')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            border: activeTab === 'Approved' ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
            backgroundColor: activeTab === 'Approved' ? '#ecfdf5' : '#ffffff',
            color: activeTab === 'Approved' ? '#059669' : '#64748b',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          Approved ({approvedCount})
        </button>

        <button
          onClick={() => setActiveTab('Rejected')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 700,
            border: activeTab === 'Rejected' ? '1px solid #fecaca' : '1px solid #e2e8f0',
            backgroundColor: activeTab === 'Rejected' ? '#fef2f2' : '#ffffff',
            color: activeTab === 'Rejected' ? '#dc2626' : '#64748b',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          Rejected ({rejectedCount})
        </button>
      </div>

      {/* Quotations List */}
      <div style={{ padding: '0 16px 20px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
        {loading ? (
          <SkeletonList count={4} />
        ) : filteredQuotes.length === 0 ? (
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
            <FileText size={36} color="#cbd5e1" />
            <div style={{ fontSize: '14px', fontWeight: 600 }}>No quotations found</div>
            <button onClick={onNewIntake} className="mobile-btn-primary" style={{ width: 'auto', padding: '10px 20px' }}>
              Create New Quotation
            </button>
          </div>
        ) : (
          filteredQuotes.map((quote) => {
            const qId = quote.quotationId || quote.id;
            const s = (quote.status || 'Pending').toLowerCase();
            const isApproved = s.includes('approv');
            const isRejected = s.includes('reject');
            const statusLabel = isApproved ? 'Approved' : isRejected ? 'Rejected' : 'Pending Approval';
            const badgeClass = isApproved ? 'green' : isRejected ? 'red' : 'orange';
            const amt = Number(quote.amount || quote.totalAmount || 0);

            return (
              <motion.div
                key={qId}
                whileTap={{ scale: 0.98 }}
                onClick={() => onSelectQuotation(quote)}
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
                      {qId}
                    </span>
                    <span className={`mobile-badge ${badgeClass}`}>
                      {statusLabel}
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', color: '#1e293b', fontWeight: 600 }}>
                    {quote.customer || quote.customerName || 'Customer'}
                    <span style={{ color: '#94a3b8', fontWeight: 400, marginLeft: '6px' }}>•</span>
                    <span style={{ color: '#475569', fontWeight: 500, marginLeft: '6px' }}>
                      {quote.vehicle || 'Vehicle'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#94a3b8' }}>
                    <Clock size={11} />
                    <span>{quote.date || 'Today'}</span>
                    <span>•</span>
                    <span style={{ color: '#ea580c', fontWeight: 700 }}>
                      {currency} {amt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#cbd5e1' }}>
                  {isApproved ? (
                    <CheckCircle size={16} color="#10b981" />
                  ) : isRejected ? (
                    <XCircle size={16} color="#ef4444" />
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
export default MobileQuotations;

