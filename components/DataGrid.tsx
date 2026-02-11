
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
// Fixed: Moved imports and local component to the top to ensure they are defined before usage
import { Search, Filter, Loader2, AlertCircle, Download, ChevronLeft, ChevronRight, MoreHorizontal, FileSpreadsheet, RefreshCcw as RefreshCcwIcon } from 'lucide-react';

const RefreshCcw = ({className}: {className?:string}) => <RefreshCcwIcon className={className} />;

interface Column {
  key: string; label: string; type?: 'string' | 'number' | 'date' | 'currency' | 'status';
}

interface DataGridProps {
  tableName: string; title: string; subtitle: string; columns: Column[]; icon: React.ReactNode;
}

const DataGrid: React.FC<DataGridProps> = ({ tableName, title, subtitle, columns, icon }) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const fetchData = async () => {
    setLoading(true); setError(null);
    try {
      const { data: result, error: fetchErr } = await (supabase as any).from(tableName).select('*').limit(100);
      if (fetchErr) throw fetchErr;
      setData(result || []);
    } catch (err: any) {
      setError("Protocol Sync Timeout.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [tableName]);

  const filteredData = data.filter(item => Object.values(item).some(val => String(val).toLowerCase().includes(searchTerm.toLowerCase())));
  const paginatedData = filteredData.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.ceil(filteredData.length / pageSize) || 1;

  const formatValue = (value: any, type?: string) => {
    if (value === null || value === undefined) return '---';
    if (type === 'currency') return `₹${Number(value).toLocaleString()}`;
    if (type === 'date') return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    if (type === 'status') return <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-600 text-[9px] font-black uppercase border border-emerald-100">{String(value)}</span>;
    return String(value);
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-700">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-6 h-1 bg-brand-primary rounded-full" />
            <span className="text-[9px] font-black text-brand-primary uppercase tracking-[0.2em]">Node Access</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 tracking-tight">{title}</h2>
          <p className="text-slate-500 text-xs font-medium">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchData} className="p-2.5 bg-white border border-slate-100 rounded-xl hover:bg-slate-50 shadow-sm transition-all">
            <RefreshCcw className={`w-4 h-4 text-slate-400 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button className="flex-1 sm:flex-none px-5 py-2.5 brand-gradient text-white rounded-xl text-[10px] font-black shadow-lg uppercase tracking-widest flex items-center justify-center gap-2">
            <Download className="w-3.5 h-3.5" /> Export Node
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[2rem] shadow-soft border border-slate-100/60 overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-50 bg-white/50 backdrop-blur-md">
            <input 
              type="text" 
              placeholder="Query node..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-5 py-3 text-xs font-medium border border-slate-100 rounded-xl focus:border-brand-primary outline-none transition-all"
            />
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-slate-50/50 text-[9px] font-black uppercase text-slate-400 tracking-[0.2em] border-b border-slate-100">
                <th className="px-6 py-4 w-16">#</th>
                {columns.map(col => <th key={col.key} className="px-6 py-4">{col.label}</th>)}
                <th className="px-6 py-4 w-12"></th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-50 ${loading ? 'opacity-40' : ''}`}>
              {paginatedData.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-[10px] font-black text-slate-300">{(page-1)*pageSize + idx + 1}</td>
                  {columns.map(col => (
                    <td key={col.key} className="px-6 py-4">
                      <span className="text-[12px] font-bold text-slate-600">{formatValue(row[col.key], col.type)}</span>
                    </td>
                  ))}
                  <td className="px-6 py-4 text-right"><MoreHorizontal className="w-4 h-4 text-slate-300" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && paginatedData.length === 0 && <div className="py-20 text-center text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Node Pool Empty</div>}
        </div>

        <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex flex-row justify-between items-center gap-4">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest shrink-0">Page <span className="text-slate-900">{page}</span> of <span className="text-slate-900">{totalPages}</span></p>
          <div className="flex items-center gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="p-2 bg-white border border-slate-100 rounded-lg disabled:opacity-30"><ChevronLeft className="w-4 h-4 text-slate-600" /></button>
            <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="p-2 bg-white border border-slate-100 rounded-lg disabled:opacity-30"><ChevronRight className="w-4 h-4 text-slate-600" /></button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataGrid;
