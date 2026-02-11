
import React from 'react';
import { 
  LayoutDashboard, 
  Upload, 
  X,
  BarChart3,
  ChevronRight,
  ShieldCheck,
  ClipboardList,
  Target
} from 'lucide-react';
import { Page } from '../types';

interface SidebarProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  onCloseMobile?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentPage, onNavigate, onCloseMobile }) => {
  const menuItems = [
    { id: Page.OVERVIEW, label: 'Dashboard', icon: LayoutDashboard },
    { id: Page.STOCK_PURCHASE, label: 'Stock Purchase sheet', icon: ClipboardList },
    { id: Page.BRAND_ADS_MASTER, label: 'Brand AD Master Sheet', icon: Target },
    { id: Page.UPLOAD, label: 'Data Ingestion', icon: Upload },
  ];

  return (
    <div className="h-full w-full bg-white border-r border-slate-100 flex flex-col flex-shrink-0 relative">
      {/* Brand Header */}
      <div className="h-20 flex items-center justify-between px-6 shrink-0 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full brand-gradient opacity-100"></div>
        <div className="flex items-center relative z-10">
          <div className="bg-white/10 p-2 rounded-xl backdrop-blur-md shadow-glass">
            <BarChart3 className="text-white h-6 w-6" />
          </div>
          <div className="ml-3">
            <h1 className="font-display font-extrabold text-lg tracking-tight text-white">B-ARM</h1>
            <p className="text-[10px] text-white/80 font-bold uppercase tracking-[0.2em] leading-none mt-1">Command Center</p>
          </div>
        </div>
        <button 
          onClick={onCloseMobile}
          className="md:hidden text-white/80 hover:text-white hover:bg-white/10 p-2 rounded-xl transition-colors relative z-10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-1.5 custom-scrollbar">
        <p className="px-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-4">Operations Hub</p>
        {menuItems.map((item) => {
          const isActive = currentPage === item.id;
          const Icon = item.icon;
          
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-300 group relative
                ${isActive 
                  ? 'sidebar-item-active text-brand-primary border border-fuchsia-100/50 shadow-sm' 
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`}
            >
              <Icon 
                className={`mr-3 h-5 w-5 transition-all duration-300 ${
                  isActive ? 'text-brand-primary scale-110' : 'text-slate-400 group-hover:text-slate-600'
                }`} 
              />
              <span className={`truncate ${isActive ? 'translate-x-0.5' : ''} transition-transform duration-300`}>
                {item.label}
              </span>
              {isActive && (
                 <ChevronRight className="ml-auto w-3.5 h-3.5 text-brand-primary animate-in fade-in slide-in-from-left-2" />
              )}
            </button>
          );
        })}
      </nav>

      {/* User / Footer */}
      <div className="p-4 bg-slate-50/50 border-t border-slate-100 shrink-0">
        <div className="flex items-center p-3 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-shadow group cursor-pointer">
          <div className="h-10 w-10 rounded-xl brand-gradient flex items-center justify-center text-xs font-black text-white shrink-0 shadow-lg shadow-fuchsia-100 group-hover:scale-105 transition-transform">
            BA
          </div>
          <div className="ml-3 overflow-hidden flex-1">
            <p className="text-sm font-bold text-slate-900 truncate">Admin Console</p>
            <div className="flex items-center text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">
               <ShieldCheck className="w-3 h-3 mr-1 text-emerald-500" /> Authorized
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
