
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Database, Search, RefreshCw, Loader2, Plus, 
  ChevronDown, X, Cpu, History, Upload,
  Package, Monitor, Send, AlertTriangle, Sparkles,
  MoreVertical, Trash2, ArrowUpDown, ArrowUp, ArrowDown,
  Target, Tag, AlertCircle
} from 'lucide-react';
import { BrandAdsMasterRow, Page } from '../types';

interface BrandAdsMasterProps {
  onNavigate?: (page: Page) => void;
}

type SortConfig = {
  key: keyof BrandAdsMasterRow;
  direction: 'asc' | 'desc' | null;
};

const BrandAdsMaster: React.FC<BrandAdsMasterProps> = ({ onNavigate }) => {
  const [data, setData] = useState<BrandAdsMasterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'Campaign Name', direction: null });

  // Row Actions State
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<BrandAdsMasterRow | null>(null);
  const [deletionStatus, setDeletionStatus] = useState<'idle' | 'loading' | 'success'>('idle');

  // Manual Ingestion Modal State
  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [ingestionStatus, setIngestionStatus] = useState<'idle' | 'loading' | 'success'>('idle');
  const [newEntry, setNewEntry] = useState<BrandAdsMasterRow>({ "Campaign Name": '', "ASIN": '', "SKU ID": '' });
  
  const actionMenuRef = useRef<HTMLDivElement>(null);

  const fetchData = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      // Direct query to the table shown in Supabase Screenshot
      const { data: result, error } = await supabase
        .from('brand_ads_master_sheet')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      if (!result || result.length === 0) {
        console.warn("Table 'brand_ads_master_sheet' returned zero rows. Check RLS policies.");
      }

      setData(result || []);
    } catch (err: any) {
      console.error("Brand Ads Node Fail:", err);
      setFetchError(err.message || "Connection to Cloud Node failed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSort = (key: keyof BrandAdsMasterRow) => {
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
      const camp = String(item['Campaign Name'] || '').toLowerCase();
      const asin = String(item['ASIN'] || '').toLowerCase();
      const sku = String(item['SKU ID'] || '').toLowerCase();
      const s = searchTerm.toLowerCase();
      return camp.includes(s) || asin.includes(s) || sku.includes(s);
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
  }, [data, searchTerm, sortConfig]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(event.target as Node)) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleManualAdd = async () => {
    if (!newEntry['Campaign Name'] || !newEntry['ASIN'] || !newEntry['SKU ID']) {
      alert("All parameters are mandatory for registry.");
      return;
    }
    
    setIngestionStatus('loading');
    try {
      const { error } = await supabase.from('brand_ads_master_sheet').insert([newEntry]);
      if (error) throw error;
      
      setIngestionStatus('success');
      setTimeout(() => {
        setIsAddingEntry(false);
        setIngestionStatus('idle');
        setNewEntry({ "Campaign Name": '', "ASIN": '', "SKU ID": '' });
        fetchData();
      }, 1500);
    } catch (err: any) {
      alert(`Ingestion Fault: ${err.message}`);
      setIngestionStatus('idle');
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmation?.id) return;
    setDeletionStatus('loading');
    try {
      const { error } = await supabase.from('brand_ads_master_sheet').delete().eq('id', deleteConfirmation.id);
      if (error) throw error;
      
      setDeletionStatus('success');
      setTimeout(() => {
        setDeleteConfirmation(null);
        setDeletionStatus('idle');
        fetchData();
      }, 1000);
    } catch (err: any) {
      alert("Purge Failure: Link disrupted.");
      setDeletionStatus('idle');
    }
  };

  const SortHeader = ({ label, sortKey }: { label: string, sortKey: keyof BrandAdsMasterRow }) => {
    const isActive = sortConfig.key === sortKey;
    return (
      <th 
        className="px-8 py-5 cursor-pointer hover:bg-slate-100 transition-colors group select-none"
        onClick={() => handleSort(sortKey)}
      >
        <div className="flex items-center gap-2">
          <span className={isActive ? 'text-slate-900 font-black' : ''}>{label}</span>
          <div className="flex flex-col opacity-30 group-hover:opacity-100">
            {isActive && sortConfig.direction === 'asc' ? <ArrowUp size={12} className="text-brand-primary" /> : isActive && sortConfig.direction === 'desc' ? <ArrowDown size={12} className="text-brand-primary" /> : <ArrowUpDown size={12} className="text-slate-300" />}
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
            <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Ad Mapping Infrastructure</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase leading-none">Brand AD Master Sheet</h1>
          <p className="text-slate-400 text-xs font-bold mt-2 flex items-center gap-2">
             <Target size={14} className="text-brand-primary" />
             Mapping Campaign performance to specific ASIN/SKU telemetry nodes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
           <div className="flex items-center bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
             <button onClick={() => { setIsAddingEntry(true); setIngestionStatus('idle'); }} className="px-5 py-2.5 bg-slate-50 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-slate-100 transition-all">
                <Plus size={14} /> <span>Single Ingest</span>
             </button>
             <button onClick={() => onNavigate && onNavigate(Page.UPLOAD)} className="px-5 py-2.5 brand-gradient text-white rounded-xl text-[10px] font-black shadow-lg uppercase tracking-widest flex items-center gap-2 hover:scale-[1.02] transition-all ml-1">
                <Upload size={14} /> <span>Bulk Node Sync</span>
             </button>
           </div>
        </div>
      </div>

      {/* Fetch Error Display */}
      {fetchError && (
        <div className="bg-rose-50 border border-rose-100 rounded-[2rem] p-6 flex items-start gap-4 animate-in slide-in-from-top-4">
           <AlertCircle className="text-rose-500 shrink-0" size={24} />
           <div>
              <h4 className="text-sm font-black text-rose-800 uppercase tracking-tight">Registry Connectivity Error</h4>
              <p className="text-xs text-rose-600 mt-1 leading-relaxed">{fetchError}</p>
              <button onClick={fetchData} className="mt-4 flex items-center gap-2 text-[10px] font-black text-rose-700 uppercase underline">
                <RefreshCw size={12} /> Force Reconnect
              </button>
           </div>
        </div>
      )}

      {/* Global Filter */}
      <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
            <input 
              type="text" placeholder="Filter Active Registry (Campaign, ASIN or SKU)..." 
              className="w-full pl-11 pr-4 py-4 text-xs font-bold border border-slate-100 rounded-2xl bg-slate-50/50 focus:bg-white focus:border-brand-primary outline-none transition-all shadow-inner"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[2.5rem] shadow-soft border border-slate-100/60 overflow-hidden flex flex-col min-h-[500px] relative">
        {loading && (
          <div className="absolute inset-0 z-50 bg-white/60 backdrop-blur-sm flex flex-col items-center justify-center">
             <Loader2 size={32} className="text-brand-primary animate-spin mb-4" />
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest animate-pulse">Syncing with Supabase Node...</p>
          </div>
        )}

        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-white sticky top-0 z-20">
           <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight flex items-center gap-3">
              <Database size={20} className="text-brand-primary" /> Active Mapping Registry
           </h3>
           <div className="flex items-center gap-3">
             <div className="px-3 py-1 bg-slate-50 rounded-full border border-slate-100 flex items-center gap-2">
                <span className="text-[10px] font-black text-brand-primary uppercase tabular-nums">{data.length} Nodes</span>
             </div>
             <button onClick={fetchData} className="p-2.5 bg-white border border-slate-100 rounded-xl text-slate-400 hover:text-brand-primary transition-all">
                <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
             </button>
           </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar flex-1">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black uppercase text-slate-400 tracking-[0.2em] border-b border-slate-100">
                <SortHeader label="Campaign Name" sortKey="Campaign Name" />
                <SortHeader label="ASIN" sortKey="ASIN" />
                <SortHeader label="SKU ID" sortKey="SKU ID" />
                <th className="px-8 py-5 w-20 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-50 ${loading ? 'opacity-40' : ''}`}>
              {processedData.length > 0 ? processedData.map((row, idx) => (
                <tr key={row.id || idx} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-3">
                       <Target size={14} className="text-brand-primary shrink-0" />
                       <span className="text-xs font-black text-slate-800 uppercase truncate max-w-[350px]">{row['Campaign Name'] || '---'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className="text-[11px] font-mono font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-lg border border-slate-100 uppercase">
                      {row['ASIN'] || '---'}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2">
                       <Tag size={12} className="text-slate-300" />
                       <span className="text-xs font-bold text-slate-600 uppercase">{row['SKU ID'] || '---'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-5 text-center relative">
                    <button 
                      onClick={() => setActiveMenuId(activeMenuId === row.id ? null : (row.id || String(idx)))}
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
              )) : !loading && (
                <tr>
                  <td colSpan={4} className="py-32 text-center opacity-30">
                     <p className="text-lg font-black text-slate-900 uppercase tracking-tight">Ledger Matrix Zero-Point</p>
                     <p className="text-xs font-bold text-slate-500 uppercase mt-2">No ad mapping data detected in 'brand_ads_master_sheet'.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Entry Modal */}
      {isAddingEntry && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-xl p-10 shadow-2xl border border-slate-100 animate-in zoom-in-95">
             <div className="flex justify-between items-start mb-8">
                <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tighter">New Ad Mapping</h3>
                <button onClick={() => setIsAddingEntry(false)} className="p-2 hover:bg-slate-50 rounded-xl text-slate-300 transition-colors"><X size={24}/></button>
             </div>
             <div className="space-y-6">
                <div>
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-1">Campaign Name *</label>
                   <input type="text" className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-fuchsia-100" placeholder="e.g. Video ad for Peakflow" value={newEntry['Campaign Name']} onChange={(e) => setNewEntry(prev => ({...prev, "Campaign Name": e.target.value}))} />
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-1">ASIN *</label>
                    <input type="text" className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-fuchsia-100" placeholder="B0..." value={newEntry['ASIN']} onChange={(e) => setNewEntry(prev => ({...prev, "ASIN": e.target.value}))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-1">SKU ID *</label>
                    <input type="text" className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-fuchsia-100" placeholder="B-FAT-..." value={newEntry['SKU ID']} onChange={(e) => setNewEntry(prev => ({...prev, "SKU ID": e.target.value}))} />
                  </div>
                </div>
             </div>
             <div className="mt-10 flex gap-4">
                <button onClick={() => setIsAddingEntry(false)} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-all">Abort</button>
                <button onClick={handleManualAdd} className="flex-[2] py-4 brand-gradient text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all">
                   {ingestionStatus === 'loading' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Authorize Node
                </button>
             </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmation && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
           <div className="bg-white rounded-[2.5rem] w-full max-w-md p-10 shadow-2xl border border-slate-100 animate-in zoom-in-95">
              <div className="flex flex-col items-center text-center">
                 <div className="w-20 h-20 bg-rose-50 rounded-3xl flex items-center justify-center mb-6">
                    <AlertTriangle className="text-rose-500 w-10 h-10" />
                 </div>
                 <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tighter mb-2">Purge Ad Mapping?</h3>
                 <p className="text-slate-500 text-sm font-bold mb-8">Confirm deletion of mapping for campaign <span className="text-slate-800 underline uppercase">{deleteConfirmation['Campaign Name']}</span>.</p>
                 <div className="flex gap-4 w-full">
                    <button onClick={() => setDeleteConfirmation(null)} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-all">Cancel</button>
                    <button onClick={handleDelete} className="flex-1 py-4 bg-rose-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl flex items-center justify-center gap-2 hover:bg-rose-700 transition-all">
                       {deletionStatus === 'loading' ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Purge
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default BrandAdsMaster;
