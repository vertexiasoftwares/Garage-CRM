import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  Wrench,
  Plus,
  BarChart3,
  MoreHorizontal,
} from 'lucide-react';
import './MobileApp.css';

// Screens
import { MobileSplash } from './MobileSplash';
import { MobileLogin } from './MobileLogin';
import { MobileDashboard } from './MobileDashboard';
import { MobileNewIntake } from './MobileNewIntake';
import { MobileQuotations } from './MobileQuotations';
import { MobileQuotation } from './MobileQuotation';
import { MobileWorkOrders } from './MobileWorkOrders';
import { MobileRepairDone } from './MobileRepairDone';
import { MobileInvoices } from './MobileInvoices';
import { MobileInvoice } from './MobileInvoice';
import { MobilePayment } from './MobilePayment';
import { MobileCarRelease } from './MobileCarRelease';
import { MobileReportsAndMore } from './MobileReportsAndMore';
import { MobileSideDrawer } from './MobileSideDrawer';
import { MobileEntitiesView } from './MobileEntitiesView';

import { authService, type AuthUser } from '../../services/authService';

interface MobileAppProps {
  onSwitchToDesktop?: () => void;
  initialScreen?: string;
}

export const MobileApp: React.FC<MobileAppProps> = ({
  initialScreen,
}) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => authService.getCurrentUser());
  const [currentScreen, setCurrentScreen] = useState<string>(() => {
    if (initialScreen) return initialScreen;
    return currentUser ? 'dashboard' : 'splash';
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [screenHistory, setScreenHistory] = useState<string[]>([]);
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [selectedPayment, setSelectedPayment] = useState<any>(null);

  // Navigation Helper
  const navigateTo = (screen: string, params?: any) => {
    setScreenHistory((prev) => [...prev, currentScreen]);
    if (params?.job) setSelectedJob(params.job);
    if (params?.invoice) setSelectedInvoice(params.invoice);
    if (params?.payment) setSelectedPayment(params.payment);
    setCurrentScreen(screen);
  };

  const goBack = () => {
    if (screenHistory.length > 0) {
      const prev = screenHistory[screenHistory.length - 1];
      setScreenHistory((history) => history.slice(0, -1));
      setCurrentScreen(prev);
    } else {
      setCurrentScreen('dashboard');
    }
  };

  const handleLoginSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    setCurrentScreen('dashboard');
  };

  const handleLogout = () => {
    authService.setCurrentUser(null);
    setCurrentUser(null);
    setCurrentScreen('login');
  };

  // Determine if Bottom Navigation Bar should be visible
  const showBottomNav = !['splash', 'login'].includes(currentScreen);

  return (
    <div className="mobile-app-wrapper">
      <div className="mobile-phone-frame">
        {/* Scrollable Main Screen Content */}
        <div className="mobile-screen-content" style={{ paddingBottom: showBottomNav ? '78px' : '0' }}>
          <AnimatePresence mode="wait">
            {/* SCREEN 1: SPLASH */}
            {currentScreen === 'splash' && (
              <motion.div
                key="splash"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ height: '100%', minHeight: '100%' }}
              >
                <MobileSplash
                  onContinue={() => {
                    if (currentUser) setCurrentScreen('dashboard');
                    else setCurrentScreen('login');
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 2: LOGIN */}
            {currentScreen === 'login' && (
              <motion.div
                key="login"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                style={{ height: '100%', minHeight: '100%' }}
              >
                <MobileLogin onLoginSuccess={handleLoginSuccess} />
              </motion.div>
            )}

            {/* SCREEN 3: DASHBOARD */}
            {currentScreen === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <MobileDashboard
                  user={currentUser}
                  onNavigate={navigateTo}
                  onOpenDrawer={() => setDrawerOpen(true)}
                />
              </motion.div>
            )}

            {/* SCREEN 4: NEW INTAKE */}
            {currentScreen === 'new-intake' && (
              <motion.div
                key="new-intake"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <MobileNewIntake
                  onBack={goBack}
                  advisorName={currentUser?.fullName}
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onSuccess={(quotationData) => {
                    setSelectedJob(quotationData);
                    navigateTo('quotation', { job: quotationData });
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 5A: QUOTATIONS LIST */}
            {currentScreen === 'quotations' && (
              <motion.div
                key="quotations-list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <MobileQuotations
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onNewIntake={() => navigateTo('new-intake')}
                  onSelectQuotation={(quote) => {
                    setSelectedJob(quote);
                    navigateTo('quotation', { job: quote });
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 5B: QUOTATION DOCUMENT VIEW */}
            {currentScreen === 'quotation' && (
              <motion.div
                key="quotation"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <MobileQuotation
                  onBack={goBack}
                  quotationData={selectedJob}
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onProceedToRepair={() => navigateTo('repair-done', { job: selectedJob })}
                  onNavigateToWorkOrder={(wo) => {
                    setSelectedJob(wo);
                    navigateTo('work-orders', { job: wo });
                  }}
                  onNavigateToInvoice={(inv) => {
                    setSelectedInvoice(inv);
                    navigateTo('invoice', { invoice: inv });
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 6: WORK ORDERS */}
            {currentScreen === 'work-orders' && (
              <motion.div
                key="work-orders"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <MobileWorkOrders
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onNewIntake={() => navigateTo('new-intake')}
                  onSelectOrder={(order, action) => {
                    setSelectedJob(order);
                    if (action === 'repair-done') navigateTo('repair-done', { job: order });
                    else if (action === 'invoice') {
                      setSelectedInvoice(order);
                      navigateTo('invoice', { invoice: order });
                    } else if (action === 'car-release') {
                      setSelectedPayment(order);
                      navigateTo('car-release', { release: order });
                    } else navigateTo('quotation', { job: order });
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 7: REPAIR DONE */}
            {currentScreen === 'repair-done' && (
              <motion.div
                key="repair-done"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <MobileRepairDone
                  onBack={goBack}
                  jobData={selectedJob}
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onProceedToInvoice={(data) => {
                    setSelectedInvoice(data);
                    navigateTo('invoice', { invoice: data });
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 8A: INVOICES LIST */}
            {currentScreen === 'invoices' && (
              <motion.div
                key="invoices-list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <MobileInvoices
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onNewIntake={() => navigateTo('new-intake')}
                  onSelectInvoice={(inv) => {
                    setSelectedInvoice(inv);
                    navigateTo('invoice', { invoice: inv });
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 8B: INVOICE DOCUMENT VIEW */}
            {currentScreen === 'invoice' && (
              <motion.div
                key="invoice"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <MobileInvoice
                  onBack={goBack}
                  invoiceData={selectedInvoice || selectedJob}
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onProceedToPayment={(pay) => {
                    setSelectedPayment(pay);
                    navigateTo('payment', { payment: pay });
                  }}
                  onProceedToRelease={(rel) => {
                    setSelectedPayment(rel);
                    navigateTo('car-release', { release: rel });
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 9: PAYMENT */}
            {currentScreen === 'payment' && (
              <motion.div
                key="payment"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <MobilePayment
                  onBack={goBack}
                  paymentDetails={selectedPayment}
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onProceedToRelease={(rel) => {
                    navigateTo('car-release', { release: rel });
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 10: CAR RELEASE */}
            {currentScreen === 'car-release' && (
              <motion.div
                key="car-release"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
              >
                <MobileCarRelease
                  onBack={goBack}
                  releaseData={selectedPayment || selectedJob}
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onFinish={() => {
                    setCurrentScreen('dashboard');
                    setScreenHistory([]);
                  }}
                />
              </motion.div>
            )}

            {/* SCREEN 11: REPORTS & MORE */}
            {(currentScreen === 'reports' || currentScreen === 'more') && (
              <motion.div
                key="reports-more"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <MobileReportsAndMore
                  user={currentUser}
                  onLogout={handleLogout}
                  onOpenDrawer={() => setDrawerOpen(true)}
                  defaultTab={currentScreen === 'more' ? 'more' : 'reports'}
                />
              </motion.div>
            )}

            {/* SCREEN 12: CRM ENTITIES & CATALOG (Vehicles, Customers, Parts, Mechanics, POS Billing) */}
            {['vehicles', 'customers', 'parts', 'mechanics', 'pos'].includes(currentScreen) && (
              <motion.div
                key={currentScreen}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <MobileEntitiesView
                  entityType={currentScreen as any}
                  onBack={goBack}
                  onOpenDrawer={() => setDrawerOpen(true)}
                  onNewIntake={() => navigateTo('new-intake')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Slide-in Side Drawer Navigation Panel (Contains All 12 CRM Tabs) */}
        <MobileSideDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          activeScreen={currentScreen}
          onSelectTab={(tabKey) => {
            setDrawerOpen(false);
            navigateTo(tabKey);
          }}
          user={currentUser}
          onLogout={handleLogout}
        />

        {/* Bottom Navigation Bar */}
        {showBottomNav && (
          <div className="mobile-bottom-nav no-print">
            {/* 1. Home */}
            <button
              onClick={() => setCurrentScreen('dashboard')}
              className={`mobile-nav-item ${currentScreen === 'dashboard' ? 'active' : ''}`}
            >
              <Home size={20} />
              <span>Home</span>
            </button>

            {/* 2. Work Orders */}
            <button
              onClick={() => setCurrentScreen('work-orders')}
              className={`mobile-nav-item ${currentScreen === 'work-orders' ? 'active' : ''}`}
            >
              <Wrench size={20} />
              <span>Work Orders</span>
            </button>

            {/* 3. Elevated Floating Center Plus Button */}
            <button
              onClick={() => navigateTo('new-intake')}
              className="mobile-nav-fab"
              title="New Intake"
            >
              <Plus size={26} strokeWidth={2.8} />
            </button>

            {/* 4. Reports */}
            <button
              onClick={() => setCurrentScreen('reports')}
              className={`mobile-nav-item ${currentScreen === 'reports' ? 'active' : ''}`}
            >
              <BarChart3 size={20} />
              <span>Reports</span>
            </button>

            {/* 5. More */}
            <button
              onClick={() => setCurrentScreen('more')}
              className={`mobile-nav-item ${currentScreen === 'more' ? 'active' : ''}`}
            >
              <MoreHorizontal size={20} />
              <span>More</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileApp;
