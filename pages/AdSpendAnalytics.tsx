import React, { useState, useEffect } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  Legend
} from 'recharts';
import { 
  TrendingUp, DollarSign, Target, MousePointer2, 
  Search, RefreshCw, Loader2, Layout, Cpu, History as HistoryIcon
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AdStats {
  totalSpend: number;
  totalSales: number;
  roas: number;
  acos: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  conversionRate: number;
  trendData: any[];
}

const AdSpendAnalytics: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<AdStats | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const getSafeNum = (val: any) => {
    if (val === null || val === undefined) return 0;
    const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const calculateStats = (raw: any[]) => {
    let spend = 0, sales = 0, impressions = 0, clicks = 0, orders = 0;
    const daily: Record<string, { spend: number; sales: number }> = {};

    raw.forEach(item => {
      const s = getSafeNum(item.Spend);
      const rev = getSafeNum(item['7 Day Total Sales (₹)']);
      const imp = getSafeNum(item.Impressions);
      const clk = getSafeNum(item.Clicks);
      const ord = getSafeNum(item['7 Day Total Orders (#)']);
      
      spend += s;
      sales += rev;
      impressions += imp;
      clicks += clk;
      orders += ord;

      const dateKey = item['Date'] ? new Date(item['Date']).toISOString().split('T')[0] : 'Unknown';
      if (!daily[dateKey]) daily[dateKey] = { spend: 0, sales: 0 };
      daily[dateKey].spend += s;
      daily[dateKey].sales += rev;
    });

    const trendData = Object.entries(daily)
      .map(([date, vals]) => ({ date, "Spend": vals.spend, "Sales": vals.sales }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalSpend: spend,
      totalSales: sales,
      roas: spend > 0 ? sales / spend : 0,
      acos: sales > 0 ? (spend / sales) * 100 : 0,
      impressions,
      clicks,
      ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
      cpc: clicks > 0 ? spend / clicks : 0,
      conversionRate: clicks > 0 ? (orders / clicks) * 100 : 0,
      trendData
    };
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: rawData, error } = await (supabase as any).from('Ad spend').select('*').limit(500);
      if (error) throw error;
      setData(rawData || []);
      setStats(calculateStats(rawData || []));
    } catch (err) {
      console.error("Ad Analytics Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const filteredData = data.filter(item => 
    Object.values(item).some(val => String(val).toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (loading && !stats) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center py-20">
        <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
        <p className="mt-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Compiling Advertising Ledger...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-10 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1800px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-brand-primary rounded-full" />
            <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Live Marketing Analytics</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">Ad Spend BI</h1>
        </div>

        <div className="flex items-center gap-4">
           <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
              <input 
                type="text" placeholder="Filter nodes..." 
                className="pl-11 pr-5 py-3 text-xs font-bold border border-slate-100 rounded-2xl bg-white focus:border-brand-primary outline-none transition-all w-64 shadow-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
           </div>
           <button onClick={fetchData} className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-xl hover:bg-fuchsia-600 transition-all">
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
           </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Ad Investment</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">₹{stats?.totalSpend.toLocaleString(undefined, {maximumFractionDigits:0})}</h3>
          <div className="mt-4 flex items-center gap-2">
             <DollarSign className="text-brand-primary" size={14} />
             <span className="text-[9px] font-black uppercase text-slate-400">Currency: INR</span>
          </div>
        </div>
        
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Generated Revenue</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">₹{stats?.totalSales.toLocaleString(undefined, {maximumFractionDigits:0})}</h3>
          <div className="mt-4 flex items-center gap-2">
             <Target className="text-emerald-500" size={14} />
             <span className="text-[9px] font-black uppercase text-slate-400">7-Day Attribution</span>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Current ACOS</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{stats?.acos.toFixed(1)}%</h3>
          <div className="mt-4 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
             <div className="h-full bg-brand-primary" style={{ width: `${Math.min(100, stats?.acos || 0)}%` }} />
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Conversion Node</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{stats?.conversionRate.toFixed(1)}%</h3>
          <div className="mt-4 flex items-center gap-2">
             <MousePointer2 className="text-blue-500" size={14} />
             <span className="text-[9px] font-black uppercase text-slate-400">Clicks to Orders</span>
          </div>
        </div>
      </div>

      {/* Main Dense Table */}
      <div className="bg-white rounded-[2.5rem] shadow-soft border border-slate-100/60 overflow-hidden flex flex-col">
        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-white sticky top-0 z-20">
           <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight flex items-center gap-3">
              <Layout size={20} className="text-brand-primary" /> Global Ad Ledger
           </h3>
           <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-100">
              <Cpu className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[10px] font-black text-slate-400 uppercase">Protocol: Ad_Spend_V2</span>
           </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[4200px]">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black uppercase text-slate-400 tracking-[0.2em] border-b border-slate-100">
                <th className="px-6 py-5 sticky left-0 bg-white z-10 border-r border-slate-100">Date</th>
                <th className="px-6 py-5 sticky left-[120px] bg-white z-10 border-r border-slate-100 min-w-[200px]">Campaign Name</th>
                <th className="px-6 py-5">Portfolio</th>
                <th className="px-6 py-5">Currency</th>
                <th className="px-6 py-5">Ad Group</th>
                <th className="px-6 py-5">Advertised SKU</th>
                <th className="px-6 py-5">Advertised ASIN</th>
                <th className="px-6 py-5 text-center">Impressions</th>
                <th className="px-6 py-5 text-center">Clicks</th>
                <th className="px-6 py-5 text-center">CTR</th>
                <th className="px-6 py-5 text-center">CPC</th>
                <th className="px-6 py-5 text-center">Spend</th>
                <th className="px-6 py-5 text-center">7D Total Sales (₹)</th>
                <th className="px-6 py-5 text-center">ACOS</th>
                <th className="px-6 py-5 text-center">ROAS</th>
                <th className="px-6 py-5 text-center">7D Total Orders (#)</th>
                <th className="px-6 py-5 text-center">7D Total Units (#)</th>
                <th className="px-6 py-5 text-center">7D Conversion Rate</th>
                <th className="px-6 py-5 text-center">7D Adv SKU Units (#)</th>
                <th className="px-6 py-5 text-center">7D Other SKU Units (#)</th>
                <th className="px-6 py-5 text-center">7D Adv SKU Sales (₹)</th>
                <th className="px-6 py-5 text-center">7D Other SKU Sales (₹)</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-50 ${loading ? 'opacity-40' : ''}`}>
              {filteredData.length > 0 ? filteredData.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4 sticky left-0 bg-white group-hover:bg-slate-50/50 z-10 border-r border-slate-100 text-[11px] font-bold text-slate-500">{row['Date'] || '---'}</td>
                  <td className="px-6 py-4 sticky left-[120px] bg-white group-hover:bg-slate-50/50 z-10 border-r border-slate-100 min-w-[200px]">
                    <span className="text-xs font-black text-slate-800 uppercase truncate block max-w-[180px]">{row['Campaign Name'] || '---'}</span>
                  </td>
                  <td className="px-6 py-4 text-xs font-bold text-slate-600 truncate max-w-[150px]">{row['Portfolio name'] || '---'}</td>
                  <td className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase">{row['Currency'] || 'INR'}</td>
                  <td className="px-6 py-4 text-xs font-bold text-slate-600 truncate max-w-[150px]">{row['Ad Group Name'] || '---'}</td>
                  <td className="px-6 py-4 font-mono text-[10px] font-bold text-brand-primary">{row['Advertised SKU'] || '---'}</td>
                  <td className="px-6 py-4 font-mono text-[10px] font-bold text-slate-400">{row['Advertised ASIN'] || '---'}</td>
                  <td className="px-6 py-4 text-center font-bold text-slate-700">{getSafeNum(row['Impressions']).toLocaleString()}</td>
                  <td className="px-6 py-4 text-center font-bold text-slate-700">{getSafeNum(row['Clicks']).toLocaleString()}</td>
                  <td className="px-6 py-4 text-center text-xs font-black text-blue-500">{row['Click-Thru Rate (CTR)'] || '0%'}</td>
                  <td className="px-6 py-4 text-center text-xs font-black text-slate-800">{row['Cost Per Click (CPC)'] || '0'}</td>
                  <td className="px-6 py-4 text-center font-black text-rose-500">₹{getSafeNum(row['Spend']).toFixed(2)}</td>
                  <td className="px-6 py-4 text-center font-black text-emerald-600">₹{getSafeNum(row['7 Day Total Sales (₹)']).toFixed(2)}</td>
                  <td className="px-6 py-4 text-center">
                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${getSafeNum(row['Total Advertising Cost of Sales (ACOS)']) < 25 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                      {row['Total Advertising Cost of Sales (ACOS)'] || '0%'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center font-black text-slate-800">{getSafeNum(row['Total Return on Advertising Spend (ROAS)']).toFixed(2)}x</td>
                  <td className="px-6 py-4 text-center font-bold text-slate-700">{row['7 Day Total Orders (#)'] || 0}</td>
                  <td className="px-6 py-4 text-center font-bold text-slate-700">{row['7 Day Total Units (#)'] || 0}</td>
                  <td className="px-6 py-4 text-center text-xs font-black text-brand-primary">{row['7 Day Conversion Rate'] || '0%'}</td>
                  <td className="px-6 py-4 text-center text-xs font-bold text-slate-500">{row['7 Day Advertised SKU Units (#)'] || 0}</td>
                  <td className="px-6 py-4 text-center text-xs font-bold text-slate-500">{row['7 Day Other SKU Units (#)'] || 0}</td>
                  <td className="px-6 py-4 text-center text-xs font-bold text-slate-600">₹{getSafeNum(row['7 Day Advertised SKU Sales (₹)']).toFixed(0)}</td>
                  <td className="px-6 py-4 text-center text-xs font-bold text-slate-600">₹{getSafeNum(row['7 Day Other SKU Sales (₹)']).toFixed(0)}</td>
                </tr>
              )) : !loading && (
                <tr>
                  <td colSpan={22} className="py-32 text-center">
                     <div className="flex flex-col items-center gap-4 opacity-30">
                        <HistoryIcon size={48} className="text-slate-400" />
                        <div>
                           <p className="text-lg font-black text-slate-900 uppercase tracking-tight">Node Sequence Empty</p>
                           <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Please upload an 'Ad Spend' CSV.</p>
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

export default AdSpendAnalytics;