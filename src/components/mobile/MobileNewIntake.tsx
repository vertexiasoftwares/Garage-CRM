import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ArrowRight,
  Check,
  Loader2,
  Menu,
  Plus,
  Trash2,
  Wrench,
  Box,
  UserCheck,
} from 'lucide-react';
import { workOrdersApi, quotationsApi, mechanicsApi, partsApi, customersApi, vehiclesApi } from '../../lib/api';
import { commitWorkOrderId, commitQuotationId } from '../../lib/sequence';

interface MobileNewIntakeProps {
  onBack: () => void;
  onSuccess: (quotationOrJob: any) => void;
  advisorName?: string;
  onOpenDrawer?: () => void;
}

const STEPS = ['Intake Info', 'Customer', 'Vehicle', 'Complaints', 'Quotation'];

export const MobileNewIntake: React.FC<MobileNewIntakeProps> = ({
  onBack,
  onSuccess,
  advisorName = 'Sheikh Ahmed',
  onOpenDrawer,
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // STEP 1: Work Order / Intake Info State
  const [workOrderNo, setWorkOrderNo] = useState('Auto Generate');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [serviceAdvisor, setServiceAdvisor] = useState(advisorName);
  const [jobSource, setJobSource] = useState('Walk-in');
  const [priority, setPriority] = useState<'Normal' | 'Priority'>('Normal');
  const [expectedDate, setExpectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [intakeNotes, setIntakeNotes] = useState('');

  // STEP 2: Customer State
  const [customerType, setCustomerType] = useState<'Individual' | 'Corporate'>('Individual');
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerIdNumber, setCustomerIdNumber] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  // STEP 3: Vehicle State
  const [carPlate, setCarPlate] = useState('');
  const [carMake, setCarMake] = useState('Toyota');
  const [carModel, setCarModel] = useState('Land Cruiser');
  const [carYear, setCarYear] = useState('2024');
  const [carColor, setCarColor] = useState('White');
  const [chassisNumber, setChassisNumber] = useState('');
  const [engineNumber, setEngineNumber] = useState('');
  const [mileage, setMileage] = useState('');
  const [fuelType, setFuelType] = useState('Petrol');
  const [transmission, setTransmission] = useState('Automatic');
  const [vehicleType, setVehicleType] = useState('SUV');

  // STEP 4: Complaints State (Expanded textareas)
  const [complaints, setComplaints] = useState('');
  const [diagnosisNotes, setDiagnosisNotes] = useState('');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([
    'AC Not Cooling',
    'Brake Inspection',
  ]);

  // STEP 5: Quotation (Parts & Labour with Mechanics)
  const [parts, setParts] = useState<
    Array<{ id: number; desc: string; qty: number; unit: number; total: number }>
  >([
    { id: 1, desc: 'Brake Pads (Front OEM)', qty: 1, unit: 400.0, total: 400.0 },
    { id: 2, desc: 'AC Compressor Assembly', qty: 1, unit: 1400.0, total: 1400.0 },
    { id: 3, desc: 'OEM AC Cabin Filter', qty: 1, unit: 100.0, total: 100.0 },
  ]);

  const [labour, setLabour] = useState<
    Array<{ id: number; desc: string; mechanic: string; hours: number; total: number }>
  >([
    { id: 1, desc: 'AC System Service & Gas Refill', mechanic: 'Mohammad', hours: 2.0, total: 300.0 },
  ]);

  // Available mechanics & inventory parts
  const [availableMechanics, setAvailableMechanics] = useState<string[]>([
    'Sheikh Ahmed',
    'Mohammad',
    'Ammar SH',
    'Taha',
    'Rashid Khan',
    'Ali Hassan',
  ]);
  const [inventoryParts, setInventoryParts] = useState<any[]>([]);

  // Part Input Form
  const [partInputName, setPartInputName] = useState('');
  const [partInputQty, setPartInputQty] = useState('1');
  const [partInputPrice, setPartInputPrice] = useState('');

  // Labour Input Form
  const [labourInputService, setLabourInputService] = useState('');
  const [labourInputMechanic, setLabourInputMechanic] = useState('Mohammad');
  const [labourInputAmount, setLabourInputAmount] = useState('');

  // Auto fetch next number & mechanics & parts
  useEffect(() => {
    workOrdersApi
      .getNextNumber()
      .then((num) => {
        if (num) setWorkOrderNo(num);
        else setWorkOrderNo('WO-00014');
      })
      .catch(() => {
        setWorkOrderNo('WO-00014');
      });

    // Fetch live mechanics
    mechanicsApi
      .getAll({ limit: 100 })
      .then((res) => {
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
          const names = res.data.map((m: any) => m.name).filter(Boolean);
          if (names.length > 0) {
            setAvailableMechanics(names);
            setLabourInputMechanic(names[0]);
          }
        }
      })
      .catch(() => {});

    // Fetch live parts inventory
    partsApi
      .getAll({ limit: 100 })
      .then((res) => {
        if (res?.data && Array.isArray(res.data)) {
          setInventoryParts(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const totalParts = parts.reduce((sum, p) => sum + p.total, 0);
  const totalLabour = labour.reduce((sum, l) => sum + l.total, 0);
  const grandTotal = totalParts + totalLabour;

  // Add Part handler
  const handleAddPart = () => {
    if (!partInputName.trim()) {
      alert('Please enter or select a part description');
      return;
    }
    const price = parseFloat(partInputPrice) || 0;
    const qty = parseInt(partInputQty) || 1;
    setParts((prev) => [
      ...prev,
      {
        id: Date.now(),
        desc: partInputName.trim(),
        qty,
        unit: price,
        total: price * qty,
      },
    ]);
    setPartInputName('');
    setPartInputPrice('');
    setPartInputQty('1');
  };

  const handleRemovePart = (id: number) => {
    setParts((prev) => prev.filter((p) => p.id !== id));
  };

  // Add Labour handler
  const handleAddLabour = () => {
    if (!labourInputService.trim()) {
      alert('Please enter the service or labour description');
      return;
    }
    const amount = parseFloat(labourInputAmount) || 0;
    setLabour((prev) => [
      ...prev,
      {
        id: Date.now(),
        desc: labourInputService.trim(),
        mechanic: labourInputMechanic || 'Workshop Staff',
        hours: 1,
        total: amount,
      },
    ]);
    setLabourInputService('');
    setLabourInputAmount('');
  };

  const handleRemoveLabour = (id: number) => {
    setLabour((prev) => prev.filter((l) => l.id !== id));
  };

  const toggleSymptom = (sym: string) => {
    if (selectedSymptoms.includes(sym)) {
      setSelectedSymptoms(selectedSymptoms.filter((s) => s !== sym));
    } else {
      setSelectedSymptoms([...selectedSymptoms, sym]);
    }
  };

  const handleNext = async () => {
    if (currentStep < 5) {
      setCurrentStep(currentStep + 1);
    } else {
      // Final Submit: Full CRM Sync (Customer, Vehicle, Quotation, Work Order)
      try {
        setSubmitting(true);
        const finalWoNumber = workOrderNo.includes('Auto')
          ? `WO-${Date.now().toString().slice(-5)}`
          : workOrderNo;
        const quotationNumber = `QT-${finalWoNumber.replace('WO-', '')}`;
        const serviceName =
          labour.length > 0
            ? labour[0].desc
            : parts.length > 0
            ? parts[0].desc
            : 'General Vehicle Diagnostics & Repair';

        // 1. Save or sync customer
        const custPayload = {
          name: customerName || 'Walk-in Customer',
          phone: customerMobile || customerPhone || '+974 5512 3456',
          email: customerEmail || '',
          address: customerAddress || 'Doha, Qatar',
          idNumber: customerIdNumber || '',
          type: customerType || 'Individual',
        };
        customersApi.create(custPayload).catch(() => {});

        // 2. Save or sync vehicle
        const vehPayload = {
          carName: `${carMake} ${carModel}`.trim() || 'Vehicle',
          make: carMake || 'Toyota',
          model: carModel || 'Land Cruiser',
          year: carYear || '2024',
          plateNumber: carPlate || 'QA-12345',
          color: carColor || 'White',
          chassisNumber: chassisNumber || '',
          engineNumber: engineNumber || '',
          mileage: mileage || '',
          fuelType: fuelType || 'Petrol',
          transmission: transmission || 'Automatic',
          type: vehicleType || 'SUV',
          status: 'In Service',
        };
        vehiclesApi.create(vehPayload).catch(() => {});

        // 3. Format quotation items
        const quotationItems = [
          ...parts.map((p) => ({
            name: p.desc,
            quantity: Number(p.qty) || 1,
            unitPrice: Number(p.unit) || 0,
          })),
          ...labour.map((l) => ({
            name: `${l.desc} (${l.mechanic || 'Staff'})`,
            quantity: 1,
            unitPrice: Number(l.total) || 0,
          })),
        ];
        if (quotationItems.length === 0) {
          quotationItems.push({ name: 'General Diagnostic Inspection', quantity: 1, unitPrice: 0 });
        }

        const quotationPayload = {
          id: quotationNumber,
          quotationId: quotationNumber,
          workOrderId: finalWoNumber,
          workOrder: finalWoNumber,
          customer: customerName || 'Walk-in Customer',
          customerName: customerName || 'Walk-in Customer',
          phone: customerMobile || customerPhone || '+974 5512 3456',
          email: customerEmail || '',
          customerType,
          address: customerAddress || 'Doha, Qatar',
          idNumber: customerIdNumber,
          vehicle: `${carMake} ${carModel}`.trim() || 'Vehicle',
          plate: carPlate || 'QA-12345',
          plateNumber: carPlate || 'QA-12345',
          make: carMake,
          model: carModel,
          year: carYear || '2024',
          color: carColor,
          chassisNumber,
          engineNumber,
          mileage,
          fuelType,
          transmission,
          vehicleType,
          advisor: serviceAdvisor,
          priority,
          source: jobSource,
          date: date || new Date().toISOString().split('T')[0],
          expectedDate,
          service: serviceName,
          detail: complaints || selectedSymptoms.join(', '),
          complaints: complaints || selectedSymptoms.join(', '),
          diagnosisNotes,
          intakeNotes,
          items: quotationItems,
          parts,
          labour,
          amount: grandTotal,
          totalAmount: grandTotal,
          status: 'Awaiting Approval',
          createdAt: new Date().toISOString(),
        };

        // 4. Format corresponding Work Order
        const workOrderPayload = {
          id: finalWoNumber,
          workOrderId: finalWoNumber,
          customer: customerName || 'Walk-in Customer',
          customerPhone: customerMobile || customerPhone || '+974 5512 3456',
          vehicle: `${carMake} ${carModel}`.trim() || 'Vehicle',
          plate: carPlate || 'QA-12345',
          year: carYear || '2024',
          service: serviceName,
          detail: complaints || selectedSymptoms.join(', '),
          advisor: serviceAdvisor,
          priority: priority === 'Priority' ? 'High' : 'Normal',
          status: 'Awaiting Approval',
          date: date || new Date().toISOString().split('T')[0],
          expectedDate,
          mechanic: labour[0]?.mechanic || 'Mohammad',
          notes: `${complaints || ''} ${diagnosisNotes || ''}`.trim(),
          externalParts: parts.map((p) => ({
            name: p.desc,
            supplier: 'OEM Store',
            originalPrice: Number(p.unit) || 0,
            commission: 0,
          })),
          labourCharges: labour.map((l) => ({
            service: l.desc,
            mechanic: l.mechanic || 'Mohammad',
            amount: Number(l.total) || 0,
            hours: 1,
            rate: Number(l.total) || 0,
          })),
          subtotal: grandTotal,
          total: grandTotal,
          parts,
          labour,
          complaints,
        };

        // Save to backend REST API
        await Promise.allSettled([
          quotationsApi.create(quotationPayload),
          workOrdersApi.create(workOrderPayload),
        ]);

        // Save to localStorage for instant desktop CRM display
        try {
          const LOCAL_QUOTES = 'garage_crm_quotations_v1';
          const existingQuotes = JSON.parse(localStorage.getItem(LOCAL_QUOTES) || '[]');
          const updatedQuotes = [quotationPayload, ...existingQuotes.filter((q: any) => (q.quotationId || q.id) !== quotationNumber)];
          localStorage.setItem(LOCAL_QUOTES, JSON.stringify(updatedQuotes));

          const LOCAL_ORDERS = 'garage_crm_work_orders_v1';
          const existingOrders = JSON.parse(localStorage.getItem(LOCAL_ORDERS) || '[]');
          const updatedOrders = [workOrderPayload, ...existingOrders.filter((o: any) => (o.workOrderId || o.id) !== finalWoNumber)];
          localStorage.setItem(LOCAL_ORDERS, JSON.stringify(updatedOrders));
        } catch (_) {}

        // Commit sequence counters
        commitWorkOrderId(finalWoNumber);
        commitQuotationId(quotationNumber);

        // Fire cross-component CRM sync events
        window.dispatchEvent(new CustomEvent('garage_quotations_updated'));
        window.dispatchEvent(new CustomEvent('garage_workorders_updated'));
        window.dispatchEvent(new Event('storage'));

        onSuccess(quotationPayload);
      } catch (err) {
        console.warn('Intake submission error:', err);
        const fallbackQuotation = {
          quotationId: `QT-${Date.now().toString().slice(-5)}`,
          workOrderId: workOrderNo,
          customerName: customerName || 'Customer',
          customer: customerName || 'Customer',
          vehicle: `${carMake} ${carModel}`,
          parts,
          labour,
          totalAmount: grandTotal,
          status: 'Awaiting Approval',
        };
        onSuccess(fallbackQuotation);
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: '100%',
        backgroundColor: '#f8fafc',
        position: 'relative',
      }}
    >
      {/* Top Header Bar (Fixed) */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 16px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #f1f5f9',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={currentStep > 1 ? () => setCurrentStep(currentStep - 1) : onBack}
            className="mobile-back-btn"
            title="Back"
          >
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

        <span style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>
          New Intake
        </span>

        <span
          style={{
            fontSize: '11.5px',
            fontWeight: 700,
            color: '#ea580c',
            backgroundColor: '#fff7ed',
            padding: '4px 8px',
            borderRadius: '12px',
          }}
        >
          Step {currentStep}/5
        </span>
      </div>

      {/* Modern Stepper Indicator (Fixed) */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 16px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          flexShrink: 0,
        }}
      >
        {STEPS.map((sName, idx) => {
          const stepNum = idx + 1;
          const isCurrent = currentStep === stepNum;
          const isDone = currentStep > stepNum;

          return (
            <div
              key={sName}
              onClick={() => isDone && setCurrentStep(stepNum)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '3px',
                cursor: isDone ? 'pointer' : 'default',
                flex: 1,
              }}
            >
              <div
                style={{
                  width: '26px',
                  height: '26px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontWeight: 800,
                  backgroundColor: isCurrent ? '#ff631c' : isDone ? '#10b981' : '#f1f5f9',
                  color: isCurrent || isDone ? '#ffffff' : '#94a3b8',
                  transition: 'all 0.15s ease',
                }}
              >
                {isDone ? <Check size={14} strokeWidth={3} /> : stepNum}
              </div>
              <span
                style={{
                  fontSize: '9.5px',
                  fontWeight: isCurrent ? 700 : 500,
                  color: isCurrent ? '#ff631c' : '#64748b',
                  whiteSpace: 'nowrap',
                }}
              >
                {sName}
              </span>
            </div>
          );
        })}
      </div>

      {/* Scrollable Step Forms Container */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          boxSizing: 'border-box',
        }}
      >
        <AnimatePresence mode="wait">
          {/* STEP 1: Intake & Work Order Information */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="mobile-card"
              style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', marginBottom: '2px' }}>
                1. Intake & Work Order Details
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Work Order Number</label>
                <input
                  type="text"
                  readOnly
                  value={workOrderNo}
                  className="mobile-input-box"
                  style={{ backgroundColor: '#f1f5f9', color: '#475569', fontWeight: 700 }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">Intake Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Expected Date</label>
                  <input
                    type="date"
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Service Advisor</label>
                <select
                  value={serviceAdvisor}
                  onChange={(e) => setServiceAdvisor(e.target.value)}
                  className="mobile-input-box"
                  style={{ appearance: 'auto' }}
                >
                  <option value="Sheikh Ahmed">Sheikh Ahmed</option>
                  <option value="Ammar SH">Ammar SH</option>
                  <option value="Taha">Taha</option>
                  <option value="Workshop Manager">Workshop Manager</option>
                </select>
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Job Source</label>
                <select
                  value={jobSource}
                  onChange={(e) => setJobSource(e.target.value)}
                  className="mobile-input-box"
                  style={{ appearance: 'auto' }}
                >
                  <option value="Walk-in">Walk-in</option>
                  <option value="Phone Call">Phone Call</option>
                  <option value="WhatsApp Support">WhatsApp Support</option>
                  <option value="Online Booking">Online Booking</option>
                  <option value="Fleet / Corporate">Fleet / Corporate</option>
                </select>
              </div>

              <div>
                <label className="mobile-input-label">Priority Level</label>
                <div style={{ display: 'flex', gap: '16px', marginTop: '6px' }}>
                  {(['Normal', 'Priority'] as const).map((p) => (
                    <label
                      key={p}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: priority === p ? '#ea580c' : '#64748b',
                      }}
                    >
                      <input
                        type="radio"
                        name="priority"
                        checked={priority === p}
                        onChange={() => setPriority(p)}
                        style={{ accentColor: '#ff631c' }}
                      />
                      <span>{p}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">General Intake Notes</label>
                <textarea
                  rows={2}
                  placeholder="Special instructions, fuel gauge, valet items..."
                  value={intakeNotes}
                  onChange={(e) => setIntakeNotes(e.target.value)}
                  className="mobile-input-box"
                  style={{ resize: 'none' }}
                />
              </div>
            </motion.div>
          )}

          {/* STEP 2: Customer Details */}
          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="mobile-card"
              style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                <span style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>2. Customer Information</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {(['Individual', 'Corporate'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCustomerType(t)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '14px',
                        border: 'none',
                        fontSize: '11px',
                        fontWeight: 700,
                        backgroundColor: customerType === t ? '#ff631c' : '#f1f5f9',
                        color: customerType === t ? '#ffffff' : '#64748b',
                        cursor: 'pointer',
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Customer Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Ali Hassan"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mobile-input-box"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">Mobile / WhatsApp *</label>
                  <input
                    type="tel"
                    placeholder="+974 5512 3456"
                    value={customerMobile}
                    onChange={(e) => setCustomerMobile(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Secondary Phone</label>
                  <input
                    type="tel"
                    placeholder="Optional"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Email Address</label>
                <input
                  type="email"
                  placeholder="customer@domain.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="mobile-input-box"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">QID / National ID</label>
                  <input
                    type="text"
                    placeholder="e.g. 29263401293"
                    value={customerIdNumber}
                    onChange={(e) => setCustomerIdNumber(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">City / Address</label>
                  <input
                    type="text"
                    placeholder="e.g. Doha, Al-Wakrah"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 3: Vehicle Details */}
          {currentStep === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="mobile-card"
              style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', marginBottom: '2px' }}>
                3. Vehicle Specifications
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label">Plate Number *</label>
                <input
                  type="text"
                  placeholder="e.g. 123456 (QA)"
                  value={carPlate}
                  onChange={(e) => setCarPlate(e.target.value)}
                  className="mobile-input-box"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">Vehicle Make *</label>
                  <input
                    type="text"
                    placeholder="Toyota, Lexus, Nissan..."
                    value={carMake}
                    onChange={(e) => setCarMake(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Vehicle Model *</label>
                  <input
                    type="text"
                    placeholder="Land Cruiser, Patrol..."
                    value={carModel}
                    onChange={(e) => setCarModel(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">Year</label>
                  <input
                    type="number"
                    placeholder="2024"
                    value={carYear}
                    onChange={(e) => setCarYear(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Color</label>
                  <input
                    type="text"
                    placeholder="White"
                    value={carColor}
                    onChange={(e) => setCarColor(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Mileage (KM)</label>
                  <input
                    type="number"
                    placeholder="45,000"
                    value={mileage}
                    onChange={(e) => setMileage(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">Chassis / VIN No.</label>
                  <input
                    type="text"
                    placeholder="17-Digit VIN"
                    value={chassisNumber}
                    onChange={(e) => setChassisNumber(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Engine Number</label>
                  <input
                    type="text"
                    placeholder="Engine code"
                    value={engineNumber}
                    onChange={(e) => setEngineNumber(e.target.value)}
                    className="mobile-input-box"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                <div className="mobile-input-group">
                  <label className="mobile-input-label">Fuel Type</label>
                  <select
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value)}
                    className="mobile-input-box"
                    style={{ appearance: 'auto' }}
                  >
                    <option value="Petrol">Petrol</option>
                    <option value="Diesel">Diesel</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Electric">Electric</option>
                  </select>
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Transmission</label>
                  <select
                    value={transmission}
                    onChange={(e) => setTransmission(e.target.value)}
                    className="mobile-input-box"
                    style={{ appearance: 'auto' }}
                  >
                    <option value="Automatic">Automatic</option>
                    <option value="Manual">Manual</option>
                  </select>
                </div>

                <div className="mobile-input-group">
                  <label className="mobile-input-label">Body Type</label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="mobile-input-box"
                    style={{ appearance: 'auto' }}
                  >
                    <option value="SUV">SUV</option>
                    <option value="Sedan">Sedan</option>
                    <option value="Truck">Truck</option>
                    <option value="Coupe">Coupe</option>
                    <option value="Van">Van</option>
                  </select>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 4: Complaints & Symptoms (Taller & Spacious) */}
          {currentStep === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="mobile-card"
              style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', marginBottom: '2px' }}>
                4. Customer Complaints & Symptoms
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label" style={{ fontSize: '13px', fontWeight: 700 }}>
                  Primary Complaints / Reported Issues *
                </label>
                <textarea
                  rows={5}
                  placeholder="Describe customer complaints in full detail (e.g. AC blowing warm air on idle, brake pedal vibration, unusual noise from front suspension, check engine light illuminated)..."
                  value={complaints}
                  onChange={(e) => setComplaints(e.target.value)}
                  className="mobile-input-box"
                  style={{
                    minHeight: '130px',
                    padding: '12px 14px',
                    fontSize: '13.5px',
                    lineHeight: '1.5',
                    resize: 'vertical',
                  }}
                />
              </div>

              <div>
                <label className="mobile-input-label" style={{ fontSize: '12.5px', fontWeight: 700 }}>
                  Quick Common Issues (Tap to add)
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                  {[
                    'AC Not Cooling',
                    'Brake Inspection',
                    'Oil & Filter Service',
                    'Engine Misfire',
                    'Suspension Clunk',
                    'Battery Test',
                    'Transmission Slip',
                    'Wheel Alignment',
                  ].map((sym) => {
                    const sel = selectedSymptoms.includes(sym);
                    return (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => toggleSymptom(sym)}
                        style={{
                          padding: '6px 11px',
                          borderRadius: '16px',
                          border: sel ? '1.5px solid #ea580c' : '1px solid #e2e8f0',
                          backgroundColor: sel ? '#fff7ed' : '#ffffff',
                          color: sel ? '#ea580c' : '#475569',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {sel ? `✓ ${sym}` : `+ ${sym}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mobile-input-group">
                <label className="mobile-input-label" style={{ fontSize: '13px', fontWeight: 700 }}>
                  Advisor Initial Inspection & Diagnosis
                </label>
                <textarea
                  rows={4}
                  placeholder="Service advisor & technician initial diagnostic observations and suggested repair approach..."
                  value={diagnosisNotes}
                  onChange={(e) => setDiagnosisNotes(e.target.value)}
                  className="mobile-input-box"
                  style={{
                    minHeight: '100px',
                    padding: '12px 14px',
                    fontSize: '13.5px',
                    lineHeight: '1.5',
                    resize: 'vertical',
                  }}
                />
              </div>
            </motion.div>
          )}

          {/* STEP 5: Quotation (Full Parts, Labour & Mechanic Assignment) */}
          {currentStep === 5 && (
            <motion.div
              key="step5"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              {/* Card 1: Add Spare Parts */}
              <div className="mobile-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Box size={18} color="#ff631c" />
                  <span style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
                    1. Required Spare Parts ({parts.length})
                  </span>
                </div>

                {/* List of Added Parts */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {parts.map((p, idx) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        backgroundColor: '#f8fafc',
                        borderRadius: '10px',
                        border: '1px solid #f1f5f9',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0, marginRight: '10px' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                          {idx + 1}. {p.desc}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                          Qty: {p.qty} × QAR {p.unit.toFixed(2)}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                          QAR {p.total.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemovePart(p.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            padding: '4px',
                          }}
                          title="Remove part"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Clear Form to Add a Part */}
                <div
                  style={{
                    backgroundColor: '#fff7ed',
                    border: '1px dashed #fed7aa',
                    borderRadius: '12px',
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#ea580c' }}>
                    + Add New Part to Quotation
                  </div>

                  <div className="mobile-input-group" style={{ marginBottom: 0 }}>
                    <label className="mobile-input-label" style={{ fontSize: '11.5px' }}>Part Description / Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Front Brake Pads OEM"
                      value={partInputName}
                      onChange={(e) => setPartInputName(e.target.value)}
                      className="mobile-input-box"
                      style={{ backgroundColor: '#ffffff' }}
                    />
                  </div>

                  {inventoryParts.length > 0 && (
                    <div className="mobile-input-group" style={{ marginBottom: 0 }}>
                      <label className="mobile-input-label" style={{ fontSize: '11.5px' }}>Or Pick from Inventory</label>
                      <select
                        onChange={(e) => {
                          const found = inventoryParts.find((item) => item.name === e.target.value);
                          if (found) {
                            setPartInputName(found.name);
                            setPartInputPrice(found.price?.toString() || '');
                          }
                        }}
                        className="mobile-input-box"
                        style={{ backgroundColor: '#ffffff', appearance: 'auto' }}
                      >
                        <option value="">-- Choose from Warehouse SKUs --</option>
                        {inventoryParts.map((item, idx) => (
                          <option key={idx} value={item.name}>
                            {item.name} ({item.stock || 0} in stock) - QAR {item.price || 0}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '8px' }}>
                    <div className="mobile-input-group" style={{ marginBottom: 0 }}>
                      <label className="mobile-input-label" style={{ fontSize: '11.5px' }}>Qty</label>
                      <input
                        type="number"
                        min="1"
                        value={partInputQty}
                        onChange={(e) => setPartInputQty(e.target.value)}
                        className="mobile-input-box"
                        style={{ backgroundColor: '#ffffff' }}
                      />
                    </div>
                    <div className="mobile-input-group" style={{ marginBottom: 0 }}>
                      <label className="mobile-input-label" style={{ fontSize: '11.5px' }}>Unit Price (QAR)</label>
                      <input
                        type="number"
                        placeholder="0.00"
                        value={partInputPrice}
                        onChange={(e) => setPartInputPrice(e.target.value)}
                        className="mobile-input-box"
                        style={{ backgroundColor: '#ffffff' }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddPart}
                    className="mobile-btn-primary"
                    style={{
                      padding: '10px',
                      fontSize: '13px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                    }}
                  >
                    <Plus size={16} />
                    <span>Add Part</span>
                  </button>
                </div>
              </div>

              {/* Card 2: Add Labour & Mechanic Assignment */}
              <div className="mobile-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Wrench size={18} color="#2563eb" />
                  <span style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
                    2. Labour & Mechanic Charges ({labour.length})
                  </span>
                </div>

                {/* List of Added Labour Charges */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {labour.map((l, idx) => (
                    <div
                      key={l.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        backgroundColor: '#f8fafc',
                        borderRadius: '10px',
                        border: '1px solid #f1f5f9',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0, marginRight: '10px' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                          {idx + 1}. {l.desc}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#2563eb', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <UserCheck size={13} />
                          <span>Mechanic: {l.mechanic}</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                          QAR {l.total.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveLabour(l.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            padding: '4px',
                          }}
                          title="Remove labour charge"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Form to Add Labour & Mechanic */}
                <div
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1px dashed #bfdbfe',
                    borderRadius: '12px',
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8' }}>
                    + Add Labour & Assign Mechanic
                  </div>

                  <div className="mobile-input-group" style={{ marginBottom: 0 }}>
                    <label className="mobile-input-label" style={{ fontSize: '11.5px' }}>Service / Operation Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Brake Pads Replacement & Bleeding"
                      value={labourInputService}
                      onChange={(e) => setLabourInputService(e.target.value)}
                      className="mobile-input-box"
                      style={{ backgroundColor: '#ffffff' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '8px' }}>
                    <div className="mobile-input-group" style={{ marginBottom: 0 }}>
                      <label className="mobile-input-label" style={{ fontSize: '11.5px' }}>Assign Mechanic</label>
                      <select
                        value={labourInputMechanic}
                        onChange={(e) => setLabourInputMechanic(e.target.value)}
                        className="mobile-input-box"
                        style={{ backgroundColor: '#ffffff', appearance: 'auto' }}
                      >
                        {availableMechanics.map((m, idx) => (
                          <option key={idx} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="mobile-input-group" style={{ marginBottom: 0 }}>
                      <label className="mobile-input-label" style={{ fontSize: '11.5px' }}>Charge (QAR)</label>
                      <input
                        type="number"
                        placeholder="0.00"
                        value={labourInputAmount}
                        onChange={(e) => setLabourInputAmount(e.target.value)}
                        className="mobile-input-box"
                        style={{ backgroundColor: '#ffffff' }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddLabour}
                    style={{
                      padding: '10px',
                      fontSize: '13px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '10px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={16} />
                    <span>Add Labour Charge</span>
                  </button>
                </div>
              </div>

              {/* Quotation Grand Totals Card */}
              <div
                className="mobile-card"
                style={{
                  padding: '16px',
                  backgroundColor: '#fff7ed',
                  border: '1.5px solid #fed7aa',
                  borderRadius: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#475569' }}>
                  <span>Spare Parts Subtotal:</span>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>QAR {totalParts.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#475569' }}>
                  <span>Labour & Services Subtotal:</span>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>QAR {totalLabour.toFixed(2)}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: '8px',
                    borderTop: '1px solid #fed7aa',
                    marginTop: '4px',
                  }}
                >
                  <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                    Quotation Grand Total:
                  </span>
                  <span style={{ fontSize: '20px', fontWeight: 900, color: '#ea580c' }}>
                    QAR {grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Sticky Bottom Action Bar (Fixed, never bounces or moves) */}
      <div
        style={{
          position: 'sticky',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: '#ffffff',
          padding: '12px 16px',
          borderTop: '1px solid #e2e8f0',
          boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.05)',
          zIndex: 50,
          flexShrink: 0,
        }}
      >
        <button
          onClick={handleNext}
          disabled={submitting}
          className="mobile-btn-primary"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '14px',
            fontSize: '15px',
            fontWeight: 800,
            borderRadius: '12px',
          }}
        >
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span>Generating Quotation...</span>
            </>
          ) : (
            <>
              <span>{currentStep === 5 ? 'Create Quotation (Pending Approval)' : 'Next Step'}</span>
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default MobileNewIntake;
