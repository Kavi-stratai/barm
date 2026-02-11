
import React, { useState } from 'react';
import Overview from './pages/Overview';
import UploadPage from './pages/Upload';
import OrdersAnalytics from './pages/OrdersAnalytics';
import ReturnsAnalytics from './pages/ReturnsAnalytics';
import FBAReturnsAnalytics from './pages/FBAReturnsAnalytics';
import PricingAnalytics from './pages/PricingAnalytics';
import FBAInventoryAnalytics from './pages/FBAInventoryAnalytics';
import MerchantInventoryAnalytics from './pages/MerchantInventoryAnalytics';
import AdSpendAnalytics from './pages/AdSpendAnalytics';
import SearchTermAnalytics from './pages/SearchTermAnalytics';
import StockPurchaseSheet from './pages/StockPurchaseSheet';
import CurrentStockAnalytics from './pages/CurrentStockAnalytics';
import InwardInventoryAnalytics from './pages/InwardInventoryAnalytics';
import MasterSheet from './pages/MasterSheet';
import BrandAdsMaster from './pages/BrandAdsMaster';
import ChatWidget from './components/ChatWidget';
import DashboardSelector from './components/DashboardSelector';
import Sidebar from './components/Sidebar';
import { Page } from './types';
import { BarChart3, Download, RefreshCw, ShieldAlert, Sparkles, Menu, X } from 'lucide-react';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>(Page.OVERVIEW);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleExport = () => {
    setIsExporting(true);
    setTimeout(() => {
      setIsExporting(false);
      alert("Intelligence node report generated and dispatched to local downloads.");
    }, 1500);
  };

  const renderContent = () => {
    const containerClasses = "p-4 sm:p-6 lg:p-10 max-w-[1600px] mx-auto w-full";
    
    switch (currentPage) {
      case Page.OVERVIEW:
        return <div className={containerClasses}><Overview key={refreshKey} /></div>;
      case Page.ORDERS:
        return <OrdersAnalytics key={refreshKey} />;
      case Page.RETURNS:
        return <ReturnsAnalytics key={refreshKey} />;
      case Page.RETURNS_FBA:
        return <FBAReturnsAnalytics key={refreshKey} />;
      case Page.PRICE:
        return <PricingAnalytics key={refreshKey} />;
      case Page.INVENTORY_FBA:
        return <FBAInventoryAnalytics key={refreshKey} />;
      case Page.INVENTORY_MERCHANT:
        return <MerchantInventoryAnalytics key={refreshKey} />;
      case Page.CURRENT_STOCK:
        return <CurrentStockAnalytics key={refreshKey} />;
      case Page.INWARD_INVENTORY:
        return <InwardInventoryAnalytics key={refreshKey} />;
      case Page.AD_SPEND:
        return <AdSpendAnalytics key={refreshKey} />;
      case Page.SEARCH_TERMS:
        return <SearchTermAnalytics key={refreshKey} />;
      case Page.UPLOAD:
        return <UploadPage />;
      case Page.STOCK_PURCHASE:
        return <StockPurchaseSheet key={refreshKey} />;
      case Page.MASTER_SHEET:
        return <MasterSheet key={refreshKey} onNavigate={setCurrentPage} />;
      case Page.BRAND_ADS_MASTER:
        return <BrandAdsMaster key={refreshKey} onNavigate={setCurrentPage} />;
      default:
        return <div className={containerClasses}><Overview key={refreshKey} /></div>;
    }
  };

  const showGlobalExport = currentPage !== Page.UPLOAD && currentPage !== Page.STOCK_PURCHASE;

  return (
    <div className="flex h-screen bg-surface overflow-hidden font-sans relative">
      <div className={`fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-sm md:hidden transition-opacity duration-300 ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsSidebarOpen(false)} />
      
      <aside className={`fixed inset-y-0 left-0 z-[70] w-72 transform md:relative md:translate-x-0 transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <Sidebar 
          currentPage={currentPage} 
          onNavigate={(page) => {
            setCurrentPage(page);
            setIsSidebarOpen(false);
          }} 
          onCloseMobile={() => setIsSidebarOpen(false)} 
        />
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden relative">
        <div className="absolute top-0 right-0 w-[50vw] h-[50vh] bg-fuchsia-50/30 blur-[120px] rounded-full pointer-events-none -z-10 animate-pulse-slow" />
        <div className="absolute bottom-0 left-0 w-[30vw] h-[30vh] bg-rose-50/20 blur-[100px] rounded-full pointer-events-none -z-10 animate-pulse-slow" />

        <header className="h-20 bg-white/80 backdrop-blur-xl border-b border-slate-100 flex items-center justify-between px-6 sm:px-10 shrink-0 z-50">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 md:hidden hover:bg-slate-50 rounded-xl transition-colors text-slate-500"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center">
              <div className="p-2.5 rounded-xl mr-4 brand-gradient shadow-lg shadow-fuchsia-100/50 hidden md:flex">
                <BarChart3 className="text-white h-5 w-5" />
              </div>
              <div className="hidden xs:block">
                <h1 className="font-display font-black text-xl tracking-tight text-slate-900 leading-none uppercase">B-ARM</h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Command Center</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <DashboardSelector currentPage={currentPage} onNavigate={setCurrentPage} />
            
            {showGlobalExport && (
              <button 
                onClick={handleExport}
                disabled={isExporting}
                className="px-6 py-3.5 brand-gradient text-white rounded-2xl text-[10px] font-black shadow-lg uppercase tracking-widest flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
              >
                {isExporting ? <Sparkles size={14} className="animate-spin" /> : <Download size={14} />}
                <span className="hidden sm:inline">Export</span>
              </button>
            )}

            <button 
              onClick={handleRefresh}
              className="p-3.5 bg-slate-900 text-white rounded-2xl hover:bg-slate-800 shadow-xl transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <RefreshCw size={18} className={isExporting ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>
        
        <main className="flex-1 overflow-auto w-full relative">
          <div className="w-full h-full relative">
            {renderContent()}
          </div>
        </main>

        <div className="hidden xl:flex fixed bottom-6 left-80 z-50 pointer-events-none">
           <div className="glass-panel px-5 py-3 rounded-[1.5rem] shadow-soft flex items-center gap-4 pointer-events-auto">
              <div className="flex items-center gap-2">
                 <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                 <span className="text-[10px] font-black uppercase text-slate-600 tracking-widest">Node: {currentPage.replace('_', ' ')}</span>
              </div>
              <div className="w-px h-4 bg-slate-200" />
              <div className="flex items-center gap-2">
                 <ShieldAlert className="w-4 h-4 text-brand-primary" />
                 <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Protocol V2.5.0</span>
              </div>
           </div>
        </div>
      </div>

      <ChatWidget />
    </div>
  );
};

export default App;
