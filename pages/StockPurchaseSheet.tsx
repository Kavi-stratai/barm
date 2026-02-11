
import React, { useState } from 'react';
import { 
  ShieldCheck, Database, ExternalLink, BarChart3, List, Box
} from 'lucide-react';

/**
 * Stock Purchase Sheet - Multi-Node Integration
 * Features a sub-navigation toggle between Ledger, AM Forecast, and AM Product Forecast.
 */
const StockPurchaseSheet: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'ledger' | 'forecast' | 'product_forecast'>('ledger');

  const urls = {
    ledger: "http://srv1263577.hstgr.cloud:3000/public/question/494501a8-64be-4331-b703-4e821c99d50c",
    forecast: "http://srv1263577.hstgr.cloud:3000/public/question/d953c3b6-f864-4105-ab76-6c6f35c9fe24",
    product_forecast: "http://srv1263577.hstgr.cloud:3000/public/question/f5579de7-01be-442c-a4cf-6a0456f94f69"
  };

  const activeUrl = urls[activeTab];

  const getTitle = () => {
    switch(activeTab) {
      case 'ledger': return "Stock Purchase Ledger";
      case 'forecast': return "AM Forecast";
      case 'product_forecast': return "AM Product Forecast";
      default: return "Stock Operations";
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-white overflow-hidden animate-in fade-in duration-500">
      {/* Ultra-Compact Header */}
      <div className="px-4 pt-3 pb-2 bg-white border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between shrink-0 z-30 gap-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
          <div className="flex flex-col">
            <h1 className="text-sm font-black text-slate-900 uppercase tracking-tight leading-none flex items-center gap-2">
              <Database size={14} className="text-brand-primary" />
              Stock Operations
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <ShieldCheck size={10} className="text-emerald-500" />
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Active Node: SRV1263577</span>
            </div>
          </div>

          {/* Sub Heading Navigation */}
          <div className="flex items-center bg-slate-50 p-1 rounded-xl border border-slate-100">
            <button 
              onClick={() => setActiveTab('ledger')}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                activeTab === 'ledger' 
                ? 'bg-white text-brand-primary shadow-sm ring-1 ring-slate-200' 
                : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <List size={12} />
              Purchase Ledger
            </button>
            <button 
              onClick={() => setActiveTab('forecast')}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                activeTab === 'forecast' 
                ? 'bg-white text-brand-primary shadow-sm ring-1 ring-slate-200' 
                : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <BarChart3 size={12} />
              AM Forecast
            </button>
            <button 
              onClick={() => setActiveTab('product_forecast')}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                activeTab === 'product_forecast' 
                ? 'bg-white text-brand-primary shadow-sm ring-1 ring-slate-200' 
                : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Box size={12} />
              Product Forecast
            </button>
          </div>
        </div>

        <a 
          href={activeUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-slate-900 text-white rounded-lg flex items-center justify-center gap-2 hover:bg-slate-800 transition-all shadow-md text-[9px] font-black uppercase tracking-widest"
        >
          <ExternalLink size={12} />
          <span className="hidden sm:inline">Fullscreen Node</span>
          <span className="sm:hidden">Open</span>
        </a>
      </div>

      {/* The Iframe Container - Absolute Fill */}
      <div className="flex-1 relative bg-white">
        {/* We use a key based on activeUrl to force iframe re-mount when switching tabs */}
        <iframe
          key={activeUrl}
          src={activeUrl}
          className="absolute inset-0 w-full h-full border-none"
          title={getTitle()}
          loading="eager"
          allowTransparency={true}
          style={{ height: '100%', width: '100%' }}
        />
      </div>
    </div>
  );
};

export default StockPurchaseSheet;
