
import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, LayoutDashboard, ShoppingCart, RefreshCcw, RotateCcw, Tag, Package, Activity, FileText, BarChart2, ClipboardCheck, Database, ClipboardList, Upload, Target } from 'lucide-react';
import { Page } from '../types';

interface DashboardSelectorProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

const DASHBOARD_OPTIONS = [
  { id: Page.OVERVIEW, label: 'Overall', icon: LayoutDashboard },
  { id: Page.MASTER_SHEET, label: 'Master Sheet', icon: Database },
  { id: Page.BRAND_ADS_MASTER, label: 'Brand AD Master Sheet', icon: Target },
  { id: Page.STOCK_PURCHASE, label: 'Stock Purchase', icon: ClipboardList },
  { id: Page.ORDERS, label: 'Orders', icon: ShoppingCart },
  { id: Page.RETURNS, label: 'Returns', icon: RefreshCcw },
  { id: Page.RETURNS_FBA, label: 'FBA Returns', icon: RotateCcw },
  { id: Page.PRICE, label: 'Price', icon: Tag },
  { id: Page.INVENTORY_FBA, label: 'FBA Inventory', icon: Package },
  { id: Page.INVENTORY_MERCHANT, label: 'Merchant Inventory', icon: Package },
  { id: Page.CURRENT_STOCK, label: 'Current Stock', icon: BarChart2 },
  { id: Page.INWARD_INVENTORY, label: 'Inward Inventory', icon: ClipboardCheck },
  { id: Page.AD_SPEND, label: 'Ad Spend', icon: Activity },
  { id: Page.SEARCH_TERMS, label: 'Search Terms', icon: FileText },
  { id: Page.UPLOAD, label: 'Data Ingestion', icon: Upload },
];

const DashboardSelector: React.FC<DashboardSelectorProps> = ({ currentPage, onNavigate }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = DASHBOARD_OPTIONS.find(opt => opt.id === currentPage) || DASHBOARD_OPTIONS[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = DASHBOARD_OPTIONS.filter(opt => 
    opt.label.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative" ref={containerRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="px-5 py-3 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 flex items-center gap-3 hover:border-brand-primary/20 transition-all min-w-[240px]"
      >
        <span className="p-1.5 brand-gradient rounded-lg text-white">
          <selectedOption.icon size={14} />
        </span>
        <div className="flex flex-col items-start">
           <span className="text-[9px] text-slate-400 uppercase tracking-widest font-black leading-none mb-1">Dashboard</span>
           <span className="truncate max-w-[160px] leading-none">{selectedOption.label}</span>
        </div>
        <ChevronDown size={14} className={`ml-auto text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-3 w-80 bg-white border border-slate-100 rounded-[1.5rem] shadow-2xl z-[100] overflow-hidden animate-in zoom-in-95">
          <div className="p-4 border-b border-slate-50 relative">
            <Search className="absolute left-7 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
            <input 
              type="text" 
              placeholder="Search views..." 
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-none rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-fuchsia-100 transition-all"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>
          <div className="max-h-72 overflow-y-auto p-2">
            {filteredOptions.map(opt => (
              <button 
                key={opt.id} 
                onClick={() => { onNavigate(opt.id); setIsOpen(false); setSearch(''); }} 
                className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-bold rounded-xl transition-all mb-1
                  ${currentPage === opt.id ? 'bg-fuchsia-50 text-brand-primary' : 'text-slate-600 hover:bg-slate-50'}
                `}
              >
                <opt.icon size={16} className={currentPage === opt.id ? 'text-brand-primary' : 'text-slate-400'} />
                {opt.label}
              </button>
            ))}
            {filteredOptions.length === 0 && (
              <div className="p-6 text-center text-[10px] font-black uppercase text-slate-300 tracking-widest">No matching node</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardSelector;
