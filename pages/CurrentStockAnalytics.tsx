import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Boxes, Package, Truck, ShoppingCart, Search, RefreshCw, 
  Loader2, Info, ArrowUpRight, Layers, Cpu, Wrench, Layout
} from 'lucide-react';

const CurrentStockAnalytics: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      // Query 'Current Stock' node from Supabase
      const { data: result, error: fetchErr } = await (supabase as any).from('Current Stock').select('*');
      if (fetchErr) throw fetchErr;
      setData(result || []);
    } catch (err: any) {
      console.warn("Current Stock node not found in database. Displaying zero-state ledger.");
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredData = data.filter(item => 
    Object.values(item).some(val => String(val).toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const getSafeNum = (val: any) => {
    const n = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(n) ? 0 : n;
  };

  // Aggregating based on primary 'Current stock' (Column B in user provided image)
  const totalStock = data.reduce((acc, curr) => acc + getSafeNum(curr['Current stock']), 0);
  const totalInTransit = data.reduce((acc, curr) => acc + getSafeNum(curr['Stock intransit']), 0);
  const totalPlaced = data.reduce((acc, curr) => acc + getSafeNum(curr['Order placed']), 0);

  return (
    <div className="p-4 sm:p-10 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-brand-primary rounded-full" />
            <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Live Warehouse Telemetry</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">Current Stock BI</h1>
        </div>

        <div className="flex items-center gap-4">
           <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
              <input 
                type="text" placeholder="Query stock nodes..." 
                className="pl-11 pr-5 py-3 text-xs font-bold border border-slate-100 rounded-2xl bg-white focus:border-brand-primary outline-none transition-all w-64 shadow-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
           </div>
           <button onClick={fetchData} className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-xl hover:bg-brand-primary transition-all">
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
           </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft group hover:translate-y-[-1px] transition-all">
          <div className="flex justify-between items-start mb-6">
             <div className="p-3 bg-fuchsia-50 text-brand-primary rounded-2xl shadow-sm"><Boxes size={24}/></div>
             <span className="text-[9px] font-black text-emerald-500 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-100 uppercase tracking-widest">Protocol Active</span>
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">On-Hand Total</p>
          <h3 className="text-4xl font-display font-black text-slate-900 tracking-tighter">{totalStock.toLocaleString()} <span className="text-sm font-bold text-slate-300 uppercase">Units</span></h3>
        </div>
        
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft group hover:translate-y-[-1px] transition-all">
          <div className="flex justify-between items-start mb-6">
             <div className="p-3 bg-blue-50 text-blue-500 rounded-2xl shadow-sm"><Truck size={24}/></div>
             <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">In Pipeline</span>
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Stock In-Transit</p>
          <h3 className="text-4xl font-display font-black text-slate-900 tracking-tighter">{totalInTransit.toLocaleString()} <span className="text-sm font-bold text-slate-300 uppercase">Units</span></h3>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft group hover:translate-y-[-1px] transition-all">
          <div className="flex justify-between items-start mb-6">
             <div className="p-3 bg-amber-50 text-amber-500 rounded-2xl shadow-sm"><ShoppingCart size={24}/></div>
             <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Awaiting Receiving</span>
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Open Purchase Orders</p>
          <h3 className="text-4xl font-display font-black text-slate-900 tracking-tighter">{totalPlaced.toLocaleString()} <span className="text-sm font-bold text-slate-300 uppercase">Units</span></h3>
        </div>
      </div>

      {/* Main Stock Table */}
      <div className="bg-white rounded-[2.5rem] shadow-soft border border-slate-100/60 overflow-hidden flex flex-col">
        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-white sticky top-0 z-20">
           <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight flex items-center gap-3">
              <Layout size={20} className="text-brand-primary" /> Multi-Point Stock Ledger
           </h3>
           <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-100">
              <Cpu className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[10px] font-black text-slate-400 uppercase">Schema: Excel_Import_V1</span>
           </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black uppercase text-slate-400 tracking-[0.2em] border-b border-slate-100">
                <th className="px-8 py-5">Product (A)</th>
                <th className="px-8 py-5 text-center">Current Stock (B)</th>
                <th className="px-8 py-5 text-center">In Transit (C)</th>
                <th className="px-8 py-5 text-center">Order Placed (D)</th>
                <th className="px-8 py-5">Components & Tools (G)</th>
                <th className="px-8 py-5 text-center">Current Stock (H)</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-50 ${loading ? 'opacity-40' : ''}`}>
              {filteredData.length > 0 ? filteredData.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-8 py-5">
                    <span className="text-xs font-black text-slate-900 uppercase font-mono bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">{row['Product'] || '---'}</span>
                  </td>
                  <td className="px-8 py-5 text-center">
                    <span className="text-sm font-black text-slate-800">{row['Current stock'] || 0}</span>
                  </td>
                  <td className="px-8 py-5 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                       <span className="text-xs font-bold text-blue-500">{row['Stock intransit'] || 0}</span>
                       {getSafeNum(row['Stock intransit']) > 0 && <ArrowUpRight size={12} className="text-blue-400 animate-pulse" />}
                    </div>
                  </td>
                  <td className="px-8 py-5 text-center">
                    <span className="text-xs font-bold text-slate-600">{row['Order placed'] || 0}</span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2">
                       <Wrench size={12} className="text-slate-300" />
                       <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight italic">{row['Components and Tools'] || 'None'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-5 text-center">
                    <span className="text-xs font-black text-brand-primary bg-fuchsia-50 px-2 py-1 rounded-lg border border-fuchsia-100">
                      {row['Current stock_2'] || row['Current stock'] || 0}
                    </span>
                  </td>
                </tr>
              )) : !loading && (
                <tr>
                  <td colSpan={6} className="py-32 text-center">
                     <div className="flex flex-col items-center gap-4 opacity-30">
                        <Info size={48} className="text-slate-400" />
                        <div>
                           <p className="text-lg font-black text-slate-900 uppercase tracking-tight">Ledger Synchronized: No Data</p>
                           <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Please use the Ingestion Engine to upload a 'Current Stock' CSV.</p>
                        </div>
                     </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CurrentStockAnalytics;