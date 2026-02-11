
import React, { useState, useEffect } from 'react';
import { INVENTORY_DATA } from '../constants';
import { Search, Filter, Loader2, AlertCircle, Package, MoreHorizontal, RefreshCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { InventoryItem } from '../types';

const Inventory: React.FC = () => {
  const [view, setView] = useState<'FBA' | 'Merchant'>('FBA');
  const [searchTerm, setSearchTerm] = useState('');
  const [inventory, setInventory] = useState<InventoryItem[]>(INVENTORY_DATA);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchInventory = async () => {
    setLoading(true); setError(null);
    try {
      const tableName = view === 'FBA' ? 'Amazon FBA inventory sheet' : 'Inventory sheet';
      const { data } = await (supabase as any).from(tableName).select('*').order('id', { ascending: false }).limit(50);
      if (data && data.length > 0) {
        setInventory(data.map((item: any) => ({
          sku: item['MSKU'] || item['seller-sku'] || 'N/A',
          name: item['Title'] || item['item-name'] || 'Asset Node',
          asin: item['ASIN'] || '---',
          total: parseFloat(item['Ending Warehouse Balance']) || item.quantity || 0,
          available: parseFloat(item['Ending Warehouse Balance']) || item.quantity || 0,
          inbound: parseFloat(item['In Transit Between Warehouses']) || 0,
          reserved: 0, daysOfSupply: 30, status: 'Healthy'
        })));
      }
    } catch (e: any) { setError(`Sync failure.`); } finally { setLoading(false); }
  };

  useEffect(() => { fetchInventory(); }, [view]);

  const filteredData = inventory.filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()) || item.sku.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-700 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 px-1">
        <div className="space-y-1">
            <div className="flex items-center gap-2">
               <div className="w-6 sm:w-8 h-1 bg-slate-900 rounded-full" />
               <span className="text-[9px] sm:text-[10px] font-black text-slate-900 uppercase tracking-[0.2em]">Asset Audit</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-slate-900 tracking-tight">Warehouse Ledger</h2>
        </div>
        
        <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-slate-100 shadow-sm">
            <button onClick={() => setView('FBA')} className={`px-4 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all ${view === 'FBA' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}>FBA Node</button>
            <button onClick={() => setView('Merchant')} className={`px-4 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all ${view === 'Merchant' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}>Merchant Stock</button>
        </div>
      </div>

      <div className="bg-white rounded-[2rem] shadow-soft border border-slate-100/60 overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-50 flex flex-col sm:flex-row gap-4 bg-white sticky top-0 z-20">
            <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
                <input 
                    type="text" placeholder="Search assets..." value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-11 pr-5 py-3 text-xs font-medium border border-slate-100 rounded-xl focus:border-brand-primary outline-none"
                />
            </div>
            <button onClick={fetchInventory} className="px-4 py-3 border border-slate-100 rounded-xl text-[9px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-2">
                <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Sync
            </button>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                    <tr className="bg-slate-50/50 text-[9px] font-black uppercase text-slate-400 tracking-[0.2em] border-b border-slate-100">
                        <th className="px-6 py-4">Asset Profile</th>
                        <th className="px-6 py-4 text-center">Qty</th>
                        <th className="px-6 py-4 text-center">Runway</th>
                        <th className="px-6 py-4 text-right">Health</th>
                    </tr>
                </thead>
                <tbody className={`divide-y divide-slate-50 ${loading ? 'opacity-40' : ''}`}>
                    {filteredData.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                   <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 font-bold text-[10px]">{item.name.charAt(0)}</div>
                                   <div className="flex flex-col"><span className="text-[12px] font-bold text-slate-800 truncate max-w-[200px]">{item.name}</span><span className="text-[8px] font-black text-slate-400 font-mono uppercase">{item.sku}</span></div>
                                </div>
                            </td>
                            <td className="px-6 py-4 text-center font-black text-slate-700 text-xs">{item.available}</td>
                            <td className="px-6 py-4 text-center"><span className="px-2 py-0.5 rounded-lg border text-[8px] font-black uppercase bg-emerald-50 text-emerald-600 border-emerald-100">{item.daysOfSupply}d</span></td>
                            <td className="px-6 py-4 text-right"><span className="text-[9px] font-black uppercase tracking-widest text-emerald-600">Healthy</span></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
      </div>
    </div>
  );
};

export default Inventory;
