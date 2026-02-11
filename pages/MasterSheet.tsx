
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Database, Search, RefreshCw, Loader2, Plus, 
  Filter, ChevronDown, Check, X,
  LayoutGrid, Cpu, History, Upload,
  Package, Monitor, Send, CheckCircle2, AlertTriangle, Sparkles,
  MoreVertical, Trash2, ShieldAlert, ArrowUpDown, ArrowUp, ArrowDown
} from 'lucide-react';
import { MasterSheetRow, Page } from '../types';

const PLATFORMS = [
  'Amazon',
  '1MG',
  'Barm website',
  'Blinkit',
  'Canada-Barm-Amazon',
  'Flipkart',
  'JioMart',
  'Meesho',
  'Other',
  'SBI-Amazon',
  'Shopsy',
  'US-Barm-Amazon'
];

const WEBHOOK_URL = 'https://n8n.srv1104513.hstgr.cloud/webhook/b-arm';

interface MasterSheetProps {
  onNavigate?: (page: Page) => void;
}

type SortConfig = {
  key: keyof MasterSheetRow;
  direction: 'asc' | 'desc' | null;
};

const MasterSheet: React.FC<MasterSheetProps> = ({ onNavigate }) => {
  const [data, setData] = useState<MasterSheetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  // Dashboard Filters
  const [filterProduct, setFilterProduct] = useState('');
  const [filterSKU, setFilterSKU] = useState('');
  const [filterPlatform, setFilterPlatform] = useState('All Platforms');
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'Product', direction: null });

  // Row Actions State
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<MasterSheetRow | null>(null);
  const [deletionStatus, setDeletionStatus] = useState<'idle' | 'loading' | 'success'>('idle');

  // Ingestion Modal State
  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [ingestionStatus, setIngestionStatus] = useState<'idle' | 'loading' | 'success'>('idle');
  const [newEntry, setNewEntry] = useState<MasterSheetRow>({ Product: '', SKUID: '', Platforms: '' });
  const [isPlatformMenuOpen, setIsPlatformMenuOpen] = useState(false);
  
  const platformMenuRef = useRef<HTMLDivElement>(null);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  const fetchData = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      let allData: any[] = [];
      let page = 0;
      const PAGE_SIZE = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data: result, error } = await supabase
          .from('Master Sheet')
          .select('*')
          .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

        if (error) throw error;
        
        if (result && result.length > 0) {
          allData = [...allData, ...result];
          if (result.length < PAGE_SIZE) {
            hasMore = false;
          } else {
            page++;
          }
        } else {
          hasMore = false;
        }
        if (page > 50) break; 
      }

      const formatted = allData.map(r => ({
        ...r,
        SKUID: (r as any)['SKU ID'] || r.SKUID || '', 
        Platforms: r.Platforms || ''
      }));
      setData(formatted);
    } catch (err: any) {
      const errorMessage = err?.message || err?.details || String(err);
      console.error("Master Node Fail Details:", err);
      setFetchError(`Database Sync Error: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSort = (key: keyof MasterSheetRow) => {
    let direction: 'asc' | 'desc' | null = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    } else if (sortConfig.key === key && sortConfig.direction === 'desc') {
      direction = null;
    }
    setSortConfig({ key, direction });
  };

  const processedData = useMemo(() => {
    let filtered = data.filter(item => {
      const matchesProduct = (item.Product || '').toLowerCase().includes(filterProduct.toLowerCase());
      const matchesSKU = (item.SKUID || '').toLowerCase().includes(filterSKU.toLowerCase());
      const matchesPlatform = filterPlatform === 'All Platforms' || item.Platforms === filterPlatform;
      return matchesProduct && matchesSKU && matchesPlatform;
    });

    if (sortConfig.key && sortConfig.direction) {
      filtered = [...filtered].sort((a, b) => {
        const aVal = String(a[sortConfig.key] || '').toLowerCase();
        const bVal = String(b[sortConfig.key] || '').toLowerCase();
        if (aVal === bVal) return 0;
        return sortConfig.direction === 'asc' 
          ? aVal.localeCompare(bVal) 
          : bVal.localeCompare(aVal);
      });
    }

    return filtered;
  }, [data, filterProduct, filterSKU, filterPlatform, sortConfig]);

  // Handle outside click for Dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (platformMenuRef.current && !platformMenuRef.current.contains(event.target as Node)) {
        setIsPlatformMenuOpen(false);
      }
      if (filterMenuRef.current && !filterMenuRef.current.contains(event.target as Node)) {
        setIsFilterMenuOpen(false);
      }
      if (actionMenuRef.current && !actionMenuRef.current.contains(event.target as Node)) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleManualAdd = async () => {
    const trimmedProduct = newEntry.Product.trim();
    const trimmedSKU = newEntry.SKUID.trim();
    
    if (!trimmedProduct || !trimmedSKU || !newEntry.Platforms) {
      alert("All fields (Product, SKUID, and Platform) are mandatory.");
      return;
    }
    
    setIngestionStatus('loading');
    const transmissionId = `SINGLE-MS-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

    try {
      try {
        await fetch(WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transmissionId,
            reportType: "Master Sheet (Single)",
            rowCount: 1,
            timestamp: new Date().toISOString(),
            payload: [{ Product: trimmedProduct, SKUID: trimmedSKU, Platforms: newEntry.Platforms }]
          })
        });
      } catch (webhookErr) {
        console.warn("Background webhook broadcast failed (non-critical):", webhookErr);
      }

      const { error } = await supabase.from('Master Sheet').insert([
        {
          Product: trimmedProduct,
          'SKU ID': trimmedSKU,
          Platforms: newEntry.Platforms
        }
      ]);
      
      if (error) throw error;
      setIngestionStatus('success');
      setTimeout(() => {
        setIsAddingEntry(false);
        setIngestionStatus('idle');
        setNewEntry({ Product: '', SKUID: '', Platforms: '' });
        fetchData();
      }, 3000);

    } catch (err: any) {
      console.error("Manual Ingestion Fail:", err);
      const errorMsg = err?.message || "Database transmission fault.";
      alert(`Manual Ingestion Failed: ${errorMsg}`);
      setIngestionStatus('idle');
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmation) return;
    
    setDeletionStatus('loading');
    const transmissionId = `DELETE-MS-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    
    const deletionPayload = {
      transmissionId,
      reportType: "Master Sheet Deletion Request",
      rowCount: 1,
      timestamp: new Date().toISOString(),
      payload: [{
        Product: deleteConfirmation.Product,
        SKUID: deleteConfirmation.SKUID,
        Platforms: deleteConfirmation.Platforms
      }]
    };

    try {
      try {
        await fetch(WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(deletionPayload)
        });
      } catch (webhookErr) {
        console.warn("Deletion broadcast failed, purging local node anyway.", webhookErr);
      }

      if (deleteConfirmation.id) {
        setData(prev => prev.filter(item => item.id !== deleteConfirmation.id));
      } else {
        setData(prev => prev.filter(item => 
          item.Product !== deleteConfirmation.Product || 
          item.SKUID !== deleteConfirmation.SKUID
        ));
      }
      
      setDeletionStatus('success');
      setTimeout(() => {
        setDeleteConfirmation(null);
        setDeletionStatus('idle');
      }, 3000);

    } catch (err: any) {
      console.error("Critical Deletion Flow Error:", err);
      alert("Transmission Fault: The purge request could not be dispatched to the automation node.");
      setDeletionStatus('idle');
    }
  };

  const selectPlatform = (p: string) => {
    setNewEntry(prev => ({ ...prev, Platforms: p }));
    setIsPlatformMenuOpen(false);
  };

  const isFiltered = filterProduct || filterSKU || filterPlatform !== 'All Platforms';

  const SortHeader = ({ label, sortKey }: { label: string, sortKey: keyof MasterSheetRow }) => {
    const isActive = sortConfig.key === sortKey;
    return (
      <th 
        className="px-8 py-5 cursor-pointer hover:bg-slate-100 transition-colors group select-none"
        onClick={() => handleSort(sortKey)}
      >
        <div className="flex items-center gap-2">
          <span className={isActive ? 'text-slate-900 font-bold' : ''}>{label}</span>
          <div className="flex flex-col opacity-30 group-hover:opacity-100">
            {isActive && sortConfig.direction === 'asc' ? (
              <ArrowUp size={12} className="text-brand-primary" />
            ) : isActive && sortConfig.direction === 'desc' ? (
              <ArrowDown size={12} className="text-brand-primary" />
            ) : (
              <ArrowUpDown size={12} className="text-slate-300" />
            )}
          </div>
        </div>
      </th>
    );
  };

  return (
    <div className="p-4 sm:p-10 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-brand-primary rounded-full" />
            <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Master Asset Registry</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase leading-none">Master Sheet</h1>
          <p className="text-slate-400 text-xs font-bold mt-2 flex items-center gap-2">
             <LayoutGrid size={14} className="text-brand-primary" />
             Core mapping node for multi-platform telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
           <div className="flex items-center bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
             <button 
               onClick={() => {
                 setIsAddingEntry(true);
                 setIngestionStatus('idle');
               }}
               className="px-5 py-2.5 bg-slate-50 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-slate-100 transition-all"
             >
                <Plus size={14} /> <span>Single</span>
             </button>
             <button 
               onClick={() => onNavigate && onNavigate(Page.UPLOAD)}
               className="px-5 py-2.5 brand-gradient text-white rounded-xl text-[10px] font-black shadow-lg uppercase tracking-widest flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all ml-1"
             >
                <Upload size={14} /> <span>Bulk Ingestion</span>
             </button>
           </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft">
        <div className="relative group">
          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-1">Filter Product</label>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-300" />
            <input 
              type="text" placeholder="Product name..." 
              className="w-full pl-10 pr-4 py-3 text-[11px] font-bold border border-slate-50 rounded-xl bg-slate-50/50 focus:bg-white focus:border-brand-primary outline-none transition-all"
              value={filterProduct}
              onChange={(e) => setFilterProduct(e.target.value)}
            />
          </div>
        </div>
        <div className="relative group">
          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-1">Filter SKU ID</label>
          <div className="relative">
            <Package className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-300" />
            <input 
              type="text" placeholder="SKU ID code..." 
              className="w-full pl-10 pr-4 py-3 text-[11px] font-bold border border-slate-50 rounded-xl bg-slate-50/50 focus:bg-white focus:border-brand-primary outline-none transition-all"
              value={filterSKU}
              onChange={(e) => setFilterSKU(e.target.value)}
            />
          </div>
        </div>
        <div className="relative group" ref={filterMenuRef}>
          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-1">Filter Platform</label>
          <button 
            onClick={() => setIsFilterMenuOpen(!isFilterMenuOpen)}
            className="w-full px-4 py-3 bg-slate-50/50 border border-slate-100 rounded-xl text-[11px] font-bold text-slate-700 flex items-center gap-3 hover:border-brand-primary/20 transition-all text-left"
          >
            <Monitor size={14} className="text-slate-300" />
            <span className="flex-1 truncate">{filterPlatform}</span>
            <ChevronDown size={14} className={`text-slate-400 transition-transform ${isFilterMenuOpen ? 'rotate-180' : ''}`} />
          </button>
          {isFilterMenuOpen && (
            <div className="absolute top-full left-0 mt-2 w-full bg-white border border-slate-100 rounded-2xl shadow-xl z-50 overflow-hidden p-2 animate-in slide-in-from-top-2">
              <div className="max-h-60 overflow-y-auto custom-scrollbar">
                <button 
                  onClick={() => { setFilterPlatform('All Platforms'); setIsFilterMenuOpen(false); }}
                  className={`w-full text-left px-4 py-2.5 rounded-lg text-[10px] font-black uppercase transition-colors mb-1 ${filterPlatform === 'All Platforms' ? 'bg-fuchsia-50 text-brand-primary' : 'hover:bg-slate-50 text-slate-500'}`}
                >
                  All Platforms
                </button>
                {PLATFORMS.map(p => (
                  <button 
                    key={p} 
                    onClick={() => { setFilterPlatform(p); setIsFilterMenuOpen(false); }}
                    className={`w-full text-left px-4 py-2.5 rounded-lg text-[10px] font-bold transition-colors ${filterPlatform === p ? 'bg-fuchsia-50 text-brand-primary' : 'hover:bg-slate-50 text-slate-600'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal & Logic (Add/Delete) - Same as existing but ensuring processedData is used below */}
      {/* Registry Table */}
      <div className="bg-white rounded-[2.5rem] shadow-soft border border-slate-100/60 overflow-hidden flex flex-col min-h-[500px]">
        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-white sticky top-0 z-20">
           <div className="flex items-center gap-4">
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight flex items-center gap-3">
                 <Database size={20} className="text-brand-primary" /> Multi-Platform Asset Grid
              </h3>
              <div className="px-3 py-1 bg-slate-50 rounded-full border border-slate-100 flex items-center gap-2 shadow-inner">
                 <span className="text-[10px] font-black text-brand-primary uppercase tabular-nums">
                    {processedData.length} <span className="text-slate-400 lowercase font-bold">of</span> {data.length}
                 </span>
                 <div className="w-1 h-1 bg-slate-300 rounded-full" />
                 <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Registry Nodes</span>
              </div>
           </div>
           <button onClick={fetchData} className="p-2.5 bg-white border border-slate-100 rounded-xl text-slate-400 hover:text-brand-primary transition-all active:scale-95">
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
           </button>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black uppercase text-slate-400 tracking-[0.2em] border-b border-slate-100">
                <SortHeader label="Product name" sortKey="Product" />
                <SortHeader label="SKU iD" sortKey="SKUID" />
                <SortHeader label="Platforms" sortKey="Platforms" />
                <th className="px-8 py-5 w-20 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-50 ${loading ? 'opacity-40' : ''}`}>
              {processedData.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors group relative">
                  <td className="px-8 py-5">
                    <div className="flex items-start gap-3">
                       <div className="p-2 bg-slate-50 rounded-lg group-hover:bg-white transition-colors shrink-0 mt-0.5">
                          <Package size={14} className="text-slate-400" />
                       </div>
                       <span className="text-xs font-black text-slate-900 uppercase leading-relaxed break-words max-w-xl">{row.Product || '---'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className="text-[11px] font-mono font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-lg border border-slate-100 uppercase tracking-tighter">
                      {row.SKUID || '---'}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <span className="px-2.5 py-1 bg-white border border-slate-100 text-[9px] font-black text-slate-500 uppercase rounded-xl shadow-sm flex items-center gap-1.5 w-fit">
                      <Monitor size={8} className="text-brand-primary" />
                      {row.Platforms || 'Unregistered'}
                    </span>
                  </td>
                  <td className="px-8 py-5 text-center relative overflow-visible">
                    <button 
                      onClick={() => setActiveMenuId(activeMenuId === row.id ? null : (row.id || 'temp-' + idx))}
                      className="p-2 hover:bg-slate-200/50 rounded-xl text-slate-400 transition-colors"
                    >
                       <MoreVertical size={16} />
                    </button>
                    {activeMenuId === row.id && (
                      <div ref={actionMenuRef} className="absolute right-full top-1/2 -translate-y-1/2 mr-2 z-[100] w-48 bg-white border border-slate-100 rounded-2xl shadow-xl p-2 animate-in slide-in-from-right-2">
                         <button 
                          onClick={() => { setDeleteConfirmation(row); setActiveMenuId(null); }}
                          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                         >
                            <Trash2 size={14} />
                            <span>Purge Node</span>
                         </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && processedData.length === 0 && (
            <div className="py-32 text-center opacity-30">
               <p className="text-lg font-black text-slate-900 uppercase tracking-tight">Ledger Nullified</p>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal logic same as before... */}
      {deleteConfirmation && (
        <div 
          className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => setDeleteConfirmation(null)}
        >
           <div 
            className="bg-white rounded-[2.5rem] w-full max-w-md p-10 shadow-2xl border border-slate-100 animate-in zoom-in-95 cursor-default"
            onClick={(e) => e.stopPropagation()}
           >
              <div className="flex flex-col items-center text-center">
                 <div className="w-20 h-20 bg-rose-50 rounded-3xl flex items-center justify-center mb-6">
                    <AlertTriangle className="text-rose-500 w-10 h-10" />
                 </div>
                 <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tighter mb-2">Request Node Purge?</h3>
                 <p className="text-slate-500 text-sm font-bold leading-relaxed mb-8">
                    Confirm deletion of <span className="text-slate-800 underline font-mono">{deleteConfirmation.SKUID}</span>.
                 </p>
                 <div className="flex gap-4 w-full">
                    <button onClick={() => setDeleteConfirmation(null)} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-all">Cancel</button>
                    <button onClick={handleDelete} className="flex-1 py-4 bg-rose-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl hover:bg-rose-700 transition-all flex items-center justify-center gap-2">
                       {deletionStatus === 'loading' ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                       Confirm Purge
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Manual Entry Modal same as before... */}
      {isAddingEntry && (
        <div 
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => ingestionStatus !== 'loading' && setIsAddingEntry(false)}
        >
          <div className="bg-white rounded-[2.5rem] w-full max-w-xl p-10 shadow-2xl border border-slate-100 animate-in zoom-in-95 relative cursor-default">
             <div className="flex justify-between items-start mb-8">
                <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tighter">Manual Node Ingestion</h3>
                <button onClick={() => setIsAddingEntry(false)} className="p-2 hover:bg-slate-50 rounded-xl text-slate-300 transition-colors"><X size={24}/></button>
             </div>
             <div className="space-y-6">
                <div>
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Product Name *</label>
                   <input 
                     type="text" className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 outline-none"
                     placeholder="Product name..." value={newEntry.Product}
                     onChange={(e) => setNewEntry(prev => ({...prev, Product: e.target.value}))}
                   />
                </div>
                <div>
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">SKUID Identifier *</label>
                   <input 
                     type="text" className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 outline-none"
                     placeholder="SKU code..." value={newEntry.SKUID}
                     onChange={(e) => setNewEntry(prev => ({...prev, SKUID: e.target.value}))}
                   />
                </div>
                <div className="relative" ref={platformMenuRef}>
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Active Platform *</label>
                   <button onClick={() => setIsPlatformMenuOpen(!isPlatformMenuOpen)} className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-left flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-600">{newEntry.Platforms || 'Select source node...'}</span>
                      <ChevronDown size={16} />
                   </button>
                   {isPlatformMenuOpen && (
                     <div className="absolute bottom-full left-0 w-full mb-2 bg-white border border-slate-100 rounded-2xl shadow-xl z-50 p-2">
                        <div className="max-h-60 overflow-y-auto">
                          {PLATFORMS.map(p => <button key={p} onClick={() => selectPlatform(p)} className="w-full text-left px-4 py-3 rounded-xl text-xs font-bold hover:bg-slate-50">{p}</button>)}
                        </div>
                     </div>
                   )}
                </div>
             </div>
             <div className="mt-10 flex gap-4">
                <button onClick={() => setIsAddingEntry(false)} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-all">Abort</button>
                <button onClick={handleManualAdd} className="flex-[2] py-4 brand-gradient text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl flex items-center justify-center gap-2">
                   {ingestionStatus === 'loading' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Authorize Ingestion
                </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterSheet;
