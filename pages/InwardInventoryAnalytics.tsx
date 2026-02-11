import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { 
  ClipboardCheck, Search, RefreshCw, Loader2, Info, 
  ArrowUpRight, Layers, Cpu, Globe, ShoppingBag, Truck,
  CheckCircle2, AlertTriangle, User, History
} from 'lucide-react';

const InwardInventoryAnalytics: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      // In a real system, this would map to a specific inward_inventory table.
      // For now, we query the 'Inward Inventory Sheet' node.
      const { data: result, error: fetchErr } = await (supabase as any).from('Inward Inventory Sheet').select('*');
      if (fetchErr) throw fetchErr;
      setData(result || []);
    } catch (err: any) {
      console.warn("Inward Inventory node not found in database. Initializing zero-state grid.");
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

  // KPIs
  const totalPurchaseUSD = data.reduce((acc, curr) => acc + getSafeNum(curr['Payment Amount in USD']), 0);
  const totalQuantityOrdered = data.reduce((acc, curr) => acc + getSafeNum(curr['Quantity']), 0);
  const totalQuantityReceived = data.reduce((acc, curr) => acc + getSafeNum(curr['Quantity actually received']), 0);
  const qcPassRate = data.length > 0 
    ? (data.reduce((acc, curr) => acc + getSafeNum(curr['QC Passed quantity']), 0) / 
       Math.max(1, data.reduce((acc, curr) => acc + getSafeNum(curr['Quantity actually received']), 0))) * 100 
    : 0;

  return (
    <div className="p-4 sm:p-10 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1800px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-indigo-500 rounded-full" />
            <span className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em]">Procurement & Logistics Core</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">Inward Inventory BI</h1>
        </div>

        <div className="flex items-center gap-4">
           <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
              <input 
                type="text" placeholder="Query procurement nodes..." 
                className="pl-11 pr-5 py-3 text-xs font-bold border border-slate-100 rounded-2xl bg-white focus:border-indigo-500 outline-none transition-all w-64 shadow-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
           </div>
           <button onClick={fetchData} className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-xl hover:bg-indigo-600 transition-all">
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
           </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Procurement</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">${totalPurchaseUSD.toLocaleString()} <span className="text-xs text-slate-300 font-bold uppercase ml-1">USD</span></h3>
          <div className="mt-4 flex items-center gap-2">
             <Globe className="text-indigo-400" size={14} />
             <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Global Sourcing Feed</span>
          </div>
        </div>
        
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Units Inbound</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{totalQuantityOrdered.toLocaleString()}</h3>
          <div className="mt-4 flex items-center gap-2">
             <ShoppingBag className="text-emerald-400" size={14} />
             <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Across {data.length} Shipments</span>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Fulfillment Efficiency</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">
            {totalQuantityOrdered > 0 ? ((totalQuantityReceived / totalQuantityOrdered) * 100).toFixed(1) : 0}%
          </h3>
          <div className="mt-4 flex items-center gap-2">
             <Truck className="text-amber-400" size={14} />
             <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Delivery Variance</span>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">QC Pass Index</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{qcPassRate.toFixed(1)}%</h3>
          <div className="mt-4 flex items-center gap-2">
             <CheckCircle2 className="text-brand-primary" size={14} />
             <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Quality Assurance Nominal</span>
          </div>
        </div>
      </div>

      {/* Main Dense Table */}
      <div className="bg-white rounded-[2.5rem] shadow-soft border border-slate-100/60 overflow-hidden flex flex-col">
        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-white sticky top-0 z-20">
           <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight flex items-center gap-3">
              <ClipboardCheck size={20} className="text-indigo-500" /> Inward Logistics Ledger
           </h3>
           <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-100">
              <Cpu className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[10px] font-black text-slate-400 uppercase">Protocol: Sourcing_V1_Full</span>
           </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[3000px]">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black uppercase text-slate-400 tracking-[0.2em] border-b border-slate-100">
                <th className="px-6 py-5 sticky left-0 bg-white z-10 border-r border-slate-100">S.No</th>
                <th className="px-6 py-5 sticky left-14 bg-white z-10 border-r border-slate-100">Product Name</th>
                <th className="px-6 py-5">Order Date</th>
                <th className="px-6 py-5">Purchase Mgr</th>
                <th className="px-6 py-5">Supplier</th>
                <th className="px-6 py-5 text-center">Qty Ordered</th>
                <th className="px-6 py-5 text-center">Qty Received</th>
                <th className="px-6 py-5 text-center">QC Pass</th>
                <th className="px-6 py-5 text-center">QC Fail</th>
                <th className="px-6 py-5">Payment Amt ($)</th>
                <th className="px-6 py-5">Current Status</th>
                <th className="px-6 py-5">Tracking ID</th>
                <th className="px-6 py-5">Expected Date</th>
                <th className="px-6 py-5">QC Handle</th>
                <th className="px-6 py-5">Defect Reason</th>
                <th className="px-6 py-5">Issue Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-50 ${loading ? 'opacity-40' : ''}`}>
              {filteredData.length > 0 ? filteredData.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4 sticky left-0 bg-white group-hover:bg-slate-50/50 z-10 border-r border-slate-100 text-[11px] font-bold text-slate-400">#{row['S.No'] || idx + 1}</td>
                  <td className="px-6 py-4 sticky left-14 bg-white group-hover:bg-slate-50/50 z-10 border-r border-slate-100 min-w-[250px]">
                    <span className="text-xs font-black text-slate-800 uppercase truncate block max-w-[200px]">{row['Product Name'] || '---'}</span>
                  </td>
                  <td className="px-6 py-4"><span className="text-xs font-bold text-slate-500">{row['Order placed date'] || '---'}</span></td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                       <User size={12} className="text-indigo-300" />
                       <span className="text-[11px] font-bold text-slate-600 truncate max-w-[120px]">{row['Person who handled the purchase'] || '---'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4"><span className="text-xs font-bold text-slate-600">{row['Supplier Name'] || '---'}</span></td>
                  <td className="px-6 py-4 text-center font-black text-slate-800 text-xs">{row['Quantity'] || 0}</td>
                  <td className="px-6 py-4 text-center">
                    <span className={`text-xs font-black ${getSafeNum(row['Quantity actually received']) < getSafeNum(row['Quantity']) ? 'text-rose-500' : 'text-emerald-600'}`}>
                      {row['Quantity actually received'] || 0}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center"><span className="text-xs font-black text-emerald-600">{row['QC Passed quantity'] || 0}</span></td>
                  <td className="px-6 py-4 text-center">
                    <span className={`text-xs font-black ${getSafeNum(row['QC Failed quantity']) > 0 ? 'text-rose-500' : 'text-slate-300'}`}>
                      {row['QC Failed quantity'] || 0}
                    </span>
                  </td>
                  <td className="px-6 py-4"><span className="text-xs font-black text-slate-900">${row['Payment Amount in USD'] || 0}</span></td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-600 text-[9px] font-black uppercase border border-indigo-100">
                      {row['Current status'] || 'Pending'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-mono text-[10px] text-slate-400 tracking-tighter">{row['Current Tracking Id'] || '---'}</td>
                  <td className="px-6 py-4 text-xs font-bold text-slate-500">{row['Stock expected date'] || '---'}</td>
                  <td className="px-6 py-4"><span className="text-[10px] font-black text-slate-400 uppercase">{row['QC Done by'] || '---'}</span></td>
                  <td className="px-6 py-4 text-[10px] font-bold text-rose-400 italic max-w-[200px] truncate">{row['Defective reasons'] || '---'}</td>
                  <td className="px-6 py-4 text-[10px] font-bold text-slate-600 max-w-[200px] truncate">{row['Action taken by the supplier to rectify the issue'] || '---'}</td>
                </tr>
              )) : !loading && (
                <tr>
                  <td colSpan={16} className="py-32 text-center">
                     <div className="flex flex-col items-center gap-4 opacity-30">
                        <History size={48} className="text-slate-400" />
                        <div>
                           <p className="text-lg font-black text-slate-900 uppercase tracking-tight">Ledger Synchronized: No Data</p>
                           <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Please use the Ingestion Engine to upload an 'Inward Inventory Sheet' CSV.</p>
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

export default InwardInventoryAnalytics;