import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  Search,
  RefreshCw,
  CarFront,
  Users,
  Box,
  UserCheck,
  ShoppingCart,
  Phone,
  AlertCircle,
  Menu,
} from 'lucide-react';
import { vehiclesApi, customersApi, partsApi, mechanicsApi } from '../../lib/api';
import { SkeletonList } from './MobileSkeleton';

interface MobileEntitiesViewProps {
  entityType: 'vehicles' | 'customers' | 'parts' | 'mechanics' | 'pos';
  onBack: () => void;
  onNewIntake?: () => void;
  currency?: string;
  onOpenDrawer?: () => void;
}

export const MobileEntitiesView: React.FC<MobileEntitiesViewProps> = ({
  entityType,
  onBack,
  onNewIntake,
  currency = 'QAR',
  onOpenDrawer,
}) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  const titles: Record<string, { title: string; icon: any }> = {
    vehicles: { title: 'Vehicles Directory', icon: CarFront },
    customers: { title: 'Customers Directory', icon: Users },
    parts: { title: 'Parts Inventory', icon: Box },
    mechanics: { title: 'Mechanics & Staff', icon: UserCheck },
    pos: { title: 'POS Billing & Sales', icon: ShoppingCart },
  };

  const { title, icon: TitleIcon } = titles[entityType] || { title: 'CRM Module', icon: Box };

  const loadData = async () => {
    try {
      setLoading(true);
      if (entityType === 'vehicles') {
        const res = await vehiclesApi.getAll({ limit: 40 });
        setData(res?.data || []);
      } else if (entityType === 'customers') {
        const res = await customersApi.getAll({ limit: 40 });
        setData(res?.data || []);
      } else if (entityType === 'parts') {
        const res = await partsApi.getAll({ limit: 40 });
        setData(res?.data || []);
      } else if (entityType === 'mechanics') {
        const res = await mechanicsApi.getAll({ limit: 40 });
        setData(res?.data || []);
      } else if (entityType === 'pos') {
        // Sample POS catalog
        setData([
          { name: 'Engine Oil 5W-30 Full Synthetic', price: 120, category: 'Lubricants', stock: 45 },
          { name: 'Brake Pad Set (Front)', price: 400, category: 'Brakes', stock: 18 },
          { name: 'Oil Filter Standard OEM', price: 35, category: 'Filters', stock: 60 },
          { name: 'AC Compressor Assembly', price: 1400, category: 'AC System', stock: 6 },
          { name: 'Spark Plug Platinum (4 Pcs)', price: 160, category: 'Ignition', stock: 24 },
          { name: 'Battery 12V 70Ah Maintenance Free', price: 380, category: 'Electrical', stock: 12 },
        ]);
      }
    } catch (err) {
      console.warn(`Failed to fetch ${entityType}:`, err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [entityType]);

  const filteredData = data.filter((item) => {
    const s = search.toLowerCase();
    if (entityType === 'vehicles') {
      return (
        (item.plateNumber || '').toLowerCase().includes(s) ||
        (item.make || '').toLowerCase().includes(s) ||
        (item.model || '').toLowerCase().includes(s)
      );
    }
    if (entityType === 'customers') {
      return (
        (item.name || '').toLowerCase().includes(s) ||
        (item.phone || '').toLowerCase().includes(s) ||
        (item.email || '').toLowerCase().includes(s)
      );
    }
    if (entityType === 'parts') {
      return (
        (item.name || '').toLowerCase().includes(s) ||
        (item.partNumber || '').toLowerCase().includes(s) ||
        (item.category || '').toLowerCase().includes(s)
      );
    }
    if (entityType === 'mechanics') {
      return (
        (item.name || '').toLowerCase().includes(s) ||
        (item.role || '').toLowerCase().includes(s) ||
        (item.phone || '').toLowerCase().includes(s)
      );
    }
    if (entityType === 'pos') {
      return (
        (item.name || '').toLowerCase().includes(s) ||
        (item.category || '').toLowerCase().includes(s)
      );
    }
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', backgroundColor: '#f8fafc' }}>
      {/* Top Header */}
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
          <button onClick={onBack} className="mobile-back-btn" title="Back">
            <ChevronLeft size={20} />
          </button>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <TitleIcon size={18} color="#ea580c" />
          <span style={{ fontSize: '15.5px', fontWeight: 700, color: '#0f172a', letterSpacing: '-0.01em' }}>
            {title}
          </span>
        </div>

        <button onClick={loadData} className="mobile-back-btn" title="Refresh">
          <RefreshCw size={16} />
        </button>
      </div>

      {/* Search Bar */}
      <div style={{ padding: '12px 16px 8px' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <div style={{ position: 'absolute', left: '12px', color: '#94a3b8', pointerEvents: 'none' }}>
            <Search size={16} />
          </div>
          <input
            type="text"
            placeholder={`Search ${title.toLowerCase()}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%',
              height: '42px',
              paddingLeft: '38px',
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

      {/* Content List */}
      <div style={{ padding: '6px 16px 16px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
        {loading ? (
          <SkeletonList count={5} />
        ) : filteredData.length === 0 ? (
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
            <AlertCircle size={36} color="#cbd5e1" />
            <div style={{ fontSize: '14px', fontWeight: 600 }}>No records found</div>
            {onNewIntake && (
              <button onClick={onNewIntake} className="mobile-btn-primary" style={{ width: 'auto', padding: '10px 18px' }}>
                Create New Entry
              </button>
            )}
          </div>
        ) : (
          filteredData.map((item, idx) => (
            <motion.div
              key={item.id || item._id || idx}
              whileTap={{ scale: 0.99 }}
              className="mobile-card"
              style={{ padding: '12px 14px', borderRadius: '10px' }}
            >
              {/* VEHICLE CARD */}
              {entityType === 'vehicles' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                      {item.make} {item.model}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      Plate: <strong style={{ color: '#0f172a' }}>{item.plateNumber}</strong> · Year: {item.year || '2023'}
                    </div>
                  </div>
                  <span className="mobile-badge green">{item.status || 'Active'}</span>
                </div>
              )}

              {/* CUSTOMER CARD */}
              {entityType === 'customers' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Phone size={12} color="#ea580c" />
                      <span>{item.phone || 'No phone'}</span>
                    </div>
                  </div>
                  <span className="mobile-badge blue">{item.type || 'Individual'}</span>
                </div>
              )}

              {/* PARTS CARD */}
              {entityType === 'parts' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                      Stock: <strong style={{ color: (item.stock || 0) <= 5 ? '#ef4444' : '#10b981' }}>{item.stock || 0} units</strong> · SKU: {item.partNumber || item.id}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#ea580c' }}>
                      {currency} {(Number(item.salePrice || item.price) || 0).toFixed(2)}
                    </div>
                  </div>
                </div>
              )}

              {/* MECHANICS CARD */}
              {entityType === 'mechanics' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      Role: <strong style={{ color: '#0f172a' }}>{item.role || 'Mechanic'}</strong> · {item.phone || ''}
                    </div>
                  </div>
                  <span className={`mobile-badge ${item.status === 'Active' ? 'green' : 'orange'}`}>
                    {item.status || 'Active'}
                  </span>
                </div>
              )}

              {/* POS ITEM CARD */}
              {entityType === 'pos' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                      Category: {item.category} · Stock: {item.stock} in stock
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#ea580c' }}>
                      {currency} {item.price.toFixed(2)}
                    </div>
                    <button
                      onClick={() => alert(`Added "${item.name}" to cart!`)}
                      style={{
                        marginTop: '4px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        backgroundColor: '#ff631c',
                        color: '#ffffff',
                        border: 'none',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      + Add
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};
