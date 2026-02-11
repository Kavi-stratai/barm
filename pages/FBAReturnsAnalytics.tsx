
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, Legend
} from 'recharts';
import { 
  TrendingUp, TrendingDown, Package, ChevronDown, Search, RefreshCw, 
  Loader2, Sparkles, Activity, ShieldCheck, AlertCircle, 
  Truck, CreditCard, RotateCcw, Boxes, MessageCircle, Info
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface FBAStats {
  totalUnits: number;
  totalOrders: number;
  avgUnitsPerReturn: number;
  topProduct: { name: string; qty: number };
  dispositionBreakdown: { name: string; value: number }[];
  reasonBreakdown: { name: string; value: number }[];
  fcBreakdown: { name: string; value: number }[];
  sellableRecoveryRate: number;
  nonSellableCount: number;
  highRiskProducts: { name: string; qty: number; nonSellablePct: number }[];
  commentKeywords: { word: string; count: number }[];
  trendData: any[];
}

const COLORS = ['#10B981', '#F43F5E', '#D946EF', '#8B5CF6', '#3B82F6', '#F59E0B', '#64748B'];

const FBAReturnsAnalytics: React.FC = () => {
  const [selectedProduct, setSelectedProduct] = useState<string>('All Products');
  const [products, setProducts] = useState<string[]>([]);
  const [dateRangeMode, setDateRangeMode] = useState<string>('30');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<FBAStats | null>(null);
  const [prevStats, setPrevStats] = useState<FBAStats | null>(null);
  const [isProductMenuOpen, setIsProductMenuOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  
  const productMenuRef = useRef<HTMLDivElement>(null);

  const getSafeNum = (val: any) => {
    if (val === null || val === undefined) return 0;
    const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const calculateStats = (data: any[], dateLabelPrefix: 'Current' | 'Previous' = 'Current') => {
    let units = 0;
    const orders = new Set();
    const disps: Record<string, number> = {};
    const reasons: Record<string, number> = {};
    const fcs: Record<string, number> = {};
    const prodStats: Record<string, { total: number; nonSellable: number }> = {};
    const keywords: Record<string, number> = {};
    const daily: Record<string, number> = {};

    let sellableCount = 0;

    data.forEach(item => {
      const q = getSafeNum(item.quantity);
      const name = item['product-name'] || 'Unknown Product';
      const disp = item['detailed-disposition'] || 'Unknown';
      const reason = item.reason || 'Not Specified';
      const fc = item['fulfillment-center-id'] || 'N/A';
      const comments = item['customer-comments'] || '';

      units += q;
      if (item['order-id']) orders.add(item['order-id']);

      disps[disp] = (disps[disp] || 0) + q;
      reasons[reason] = (reasons[reason] || 0) + q;
      fcs[fc] = (fcs[fc] || 0) + q;

      if (disp === 'SELLABLE') sellableCount += q;

      if (!prodStats[name]) prodStats[name] = { total: 0, nonSellable: 0 };
      prodStats[name].total += q;
      if (disp !== 'SELLABLE') prodStats[name].nonSellable += q;

      // Basic keyword extractor
      comments.toLowerCase().split(/\s+/).forEach((w: string) => {
        if (w.length > 4 && !['return', 'amazon', 'product', 'item'].includes(w)) {
          keywords[w] = (keywords[w] || 0) + 1;
        }
      });

      const rawDate = item['return-date'];
      let dKey = 'Unknown';
      if (rawDate) {
        try { dKey = new Date(rawDate).toISOString().split('T')[0]; } catch(e) {}
      }
      daily[dKey] = (daily[dKey] || 0) + q;
    });

    const trendData = Object.entries(daily)
      .map(([date, val]) => ({ date, [`${dateLabelPrefix} Returns`]: val }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const sortedProds = Object.entries(prodStats).sort((a, b) => b[1].total - a[1].total);

    return {
      totalUnits: units,
      totalOrders: orders.size,
      avgUnitsPerReturn: orders.size > 0 ? units / orders.size : 0,
      topProduct: sortedProds.length > 0 ? { name: sortedProds[0][0], qty: sortedProds[0][1].total } : { name: 'N/A', qty: 0 },
      dispositionBreakdown: Object.entries(disps).map(([name, value]) => ({ name, value })),
      reasonBreakdown: Object.entries(reasons).map(([name, value]) => ({ name, value })).sort((a,b) => b.value - a.value),
      fcBreakdown: Object.entries(fcs).map(([name, value]) => ({ name, value })).sort((a,b) => b.value - a.value).slice(0, 5),
      sellableRecoveryRate: units > 0 ? (sellableCount / units) * 100 : 0,
      nonSellableCount: units - sellableCount,
      highRiskProducts: sortedProds
        .filter(p => p[1].total > 2)
        .map(([name, s]) => ({ name, qty: s.total, nonSellablePct: (s.nonSellable / s.total) * 100 }))
        .sort((a, b) => b.nonSellablePct - a.nonSellablePct)
        .slice(0, 5),
      commentKeywords: Object.entries(keywords).map(([word, count]) => ({ word, count })).sort((a,b) => b.count - a.count).slice(0, 10),
      trendData
    };
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (products.length === 0) {
        const { data: pData } = await (supabase as any).from('FBA Return').select('product-name').limit(1000);
        if (pData) {
          const unique = Array.from(new Set(pData.map((p: any) => p['product-name']).filter(Boolean))) as string[];
          setProducts(unique.sort());
        }
      }

      let currentStart: Date;
      let currentEnd: Date = new Date();
      let prevStart: Date;
      let prevEnd: Date;

      if (dateRangeMode === 'custom') {
        if (!customStart || !customEnd) { setLoading(false); return; }
        currentStart = new Date(customStart);
        currentEnd = new Date(customEnd);
        const duration = currentEnd.getTime() - currentStart.getTime();
        prevStart = new Date(currentStart.getTime() - duration - 86400000);
        prevEnd = new Date(currentStart.getTime() - 86400000);
      } else {
        const days = parseInt(dateRangeMode);
        currentStart = new Date();
        currentStart.setDate(currentEnd.getDate() - days);
        prevStart = new Date();
        prevStart.setDate(currentEnd.getDate() - (days * 2));
        prevEnd = new Date(currentStart);
      }

      const q = (start: Date, end: Date) => {
        let builder = (supabase as any).from('FBA Return').select('*')
          .gte('return-date', start.toISOString().split('T')[0])
          .lte('return-date', end.toISOString().split('T')[0]);
        if (selectedProduct !== 'All Products') builder = builder.eq('product-name', selectedProduct);
        return builder;
      };

      const [{ data: curD }, { data: oldD }] = await Promise.all([
        q(currentStart, currentEnd),
        q(prevStart, prevEnd)
      ]);

      const cStats = calculateStats(curD || [], 'Current');
      const pStats = calculateStats(oldD || [], 'Previous');

      // Merge trends
      const maxL = Math.max(cStats.trendData.length, pStats.trendData.length);
      const mergedTrend = [];
      for (let i = 0; i < maxL; i++) {
        mergedTrend.push({
          dayIndex: i + 1,
          ...(cStats.trendData[i] || {}),
          ...(pStats.trendData[i] || {})
        });
      }

      setStats({ ...cStats, trendData: mergedTrend });
      setPrevStats(pStats);
    } catch (err) {
      console.error("FBA BI Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    if (dateRangeMode !== 'custom' || (customStart && customEnd)) fetchData(); 
  }, [selectedProduct, dateRangeMode, customStart, customEnd]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (productMenuRef.current && !productMenuRef.current.contains(e.target as Node)) setIsProductMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getDelta = (curr: number, prev: number) => (prev === 0 ? 0 : ((curr - prev) / prev) * 100);

  const renderMetricCard = (label: string, value: string, icon: React.ReactNode, curr: number, prev: number, invert = true) => {
    const delta = getDelta(curr, prev);
    const isWorsening = invert ? delta > 0 : delta < 0;
    return (
      <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-2px] transition-all">
        <div className="flex justify-between items-start mb-4">
          <div className="p-3 bg-indigo-50 rounded-2xl text-indigo-500 group-hover:bg-indigo-500 group-hover:text-white transition-all">
            {icon}
          </div>
          <div className={`flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-lg ${!isWorsening ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
            {delta >= 0 ? <TrendingUp size={12}/> : <TrendingDown size={12}/>}
            {Math.abs(delta).toFixed(1)}%
          </div>
        </div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
        <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{value}</h3>
        <p className="mt-3 text-[9px] font-black text-slate-300 uppercase tracking-widest">Previous: {prev.toLocaleString()}</p>
      </div>
    );
  };

  if (loading && !stats) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center">
        <Loader2 className="w-12 h-12 text-indigo-500 animate-spin" />
        <p className="mt-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Scanning FBA Inventory Nodes...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-indigo-500 rounded-full" />
            <span className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em]">FBA Logistics Audit</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">FBA Returns</h1>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative" ref={productMenuRef}>
            <button 
              onClick={() => setIsProductMenuOpen(!isProductMenuOpen)}
              className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 flex items-center gap-3 hover:border-indigo-200 transition-all min-w-[240px]"
            >
              <Package size={16} className="text-indigo-500" />
              <span className="truncate max-w-[180px]">{selectedProduct}</span>
              <ChevronDown size={14} className="ml-auto text-slate-400" />
            </button>
            {isProductMenuOpen && (
              <div className="absolute top-full left-0 mt-3 w-80 bg-white border border-slate-100 rounded-[1.5rem] shadow-2xl z-[100] overflow-hidden">
                <div className="p-4 border-b border-slate-50 relative">
                  <Search className="absolute left-7 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                  <input 
                    type="text" placeholder="Search product line..." value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border-none rounded-xl text-xs outline-none"
                    autoFocus
                  />
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <button onClick={() => { setSelectedProduct('All Products'); setIsProductMenuOpen(false); }} className="w-full text-left px-6 py-3 text-xs font-black uppercase text-indigo-500 hover:bg-indigo-50">All Products</button>
                  {products.filter(p => p.toLowerCase().includes(productSearch.toLowerCase())).map(p => (
                    <button key={p} onClick={() => { setSelectedProduct(p); setIsProductMenuOpen(false); }} className="w-full text-left px-6 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 truncate">{p}</button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
             {['7', '30', '90', 'custom'].map(opt => (
               <button key={opt} onClick={() => setDateRangeMode(opt)} className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRangeMode === opt ? 'bg-indigo-500 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>{opt === 'custom' ? 'Custom' : opt+'D'}</button>
             ))}
          </div>

          <button onClick={fetchData} className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-xl hover:bg-indigo-600 transition-all">
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {renderMetricCard('Returned Units', stats?.totalUnits.toLocaleString() || '0', <Boxes size={20}/>, stats?.totalUnits || 0, prevStats?.totalUnits || 0)}
        {renderMetricCard('FBA Return Orders', stats?.totalOrders.toLocaleString() || '0', <RotateCcw size={20}/>, stats?.totalOrders || 0, prevStats?.totalOrders || 0)}
        {renderMetricCard('Units per Return', stats?.avgUnitsPerReturn.toFixed(1) || '0', <Activity size={20}/>, stats?.avgUnitsPerReturn || 0, prevStats?.avgUnitsPerReturn || 0)}
        {renderMetricCard('Recovery Rate', `${stats?.sellableRecoveryRate.toFixed(1)}%`, <ShieldCheck size={20}/>, stats?.sellableRecoveryRate || 0, prevStats?.sellableRecoveryRate || 0, false)}
      </div>

      {/* Trends & Recovery */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">FBA Return Velocity</h3>
            <Sparkles className="text-indigo-500" size={20} />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.trendData}>
                <defs>
                  <linearGradient id="colorFba" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="dayIndex" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }} />
                <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '20px', fontSize: '10px', textTransform: 'uppercase' }} />
                <Area type="monotone" dataKey="Current Returns" stroke="#6366F1" strokeWidth={3} fill="url(#colorFba)" />
                <Area type="monotone" dataKey="Previous Returns" stroke="#CBD5E1" strokeWidth={2} strokeDasharray="5 5" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-8">Detailed Disposition Analysis</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats?.dispositionBreakdown} innerRadius={80} outerRadius={110} paddingAngle={5} dataKey="value" nameKey="name">
                   {stats?.dispositionBreakdown.map((e, i) => (
                     <Cell key={i} fill={e.name === 'SELLABLE' ? '#10B981' : COLORS[i % COLORS.length]} />
                   ))}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Reasons */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8">Defect Origins</h3>
          <div className="space-y-6">
             {stats?.reasonBreakdown.slice(0, 5).map((r, i) => {
               const max = Math.max(...(stats?.reasonBreakdown.map(x => x.value) || [1]));
               const width = (r.value / max) * 100;
               return (
                 <div key={i} className="space-y-2">
                   <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-slate-600">
                     <span className="truncate max-w-[80%]">{r.name}</span>
                     <span>{r.value}</span>
                   </div>
                   <div className="h-2 w-full bg-slate-50 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${width}%` }} />
                   </div>
                 </div>
               );
             })}
          </div>
        </div>

        {/* FC Analysis */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-6">FC Quality Audit</h3>
          <div className="space-y-4">
             {stats?.fcBreakdown.map((f, i) => (
               <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                 <div className="flex items-center gap-3">
                   <Truck className="text-indigo-400" size={16} />
                   <span className="text-xs font-bold text-slate-700">{f.name}</span>
                 </div>
                 <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">{f.value} items</span>
               </div>
             ))}
          </div>
        </div>

        {/* Sentiment keywords */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-6 flex items-center gap-2">
            <MessageCircle size={18} className="text-indigo-500" /> Customer Voice
          </h3>
          <div className="flex flex-wrap gap-2">
             {stats?.commentKeywords.map((k, i) => (
               <span key={i} className="px-3 py-1.5 bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase rounded-full border border-indigo-100">
                 {k.word} <span className="text-indigo-300 ml-1">{k.count}</span>
               </span>
             ))}
             {stats?.commentKeywords.length === 0 && <p className="text-[10px] font-black text-slate-300 uppercase italic">Insufficient commentary data</p>}
          </div>
        </div>
      </div>

      {/* Loss & Recovery Insights */}
      <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white">
        <div className="flex items-center gap-3 mb-10">
          <AlertCircle className="text-rose-400" size={24} />
          <h3 className="text-2xl font-display font-black tracking-tighter uppercase">Inventory Loss & Risk Index</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
           <div className="space-y-6">
              <div className="p-6 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Non-Sellable Burden</p>
                <div className="flex items-baseline gap-2">
                   <h4 className="text-4xl font-black tracking-tighter text-rose-400">{stats?.nonSellableCount}</h4>
                   <span className="text-[10px] font-black text-slate-500 uppercase">Units Lost</span>
                </div>
              </div>
              <div className="p-6 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Recovery Target</p>
                <h4 className="text-4xl font-black tracking-tighter text-emerald-400">{stats?.sellableRecoveryRate.toFixed(1)}%</h4>
                <p className="text-[9px] text-slate-500 font-bold uppercase mt-2">Inventory salvage efficiency</p>
              </div>
           </div>

           <div className="lg:col-span-2 space-y-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                <ShieldCheck className="text-indigo-400" size={14} /> Critical Risk Exposure (High Loss SKUs)
              </p>
              <div className="space-y-3">
                 {stats?.highRiskProducts.map((p, i) => (
                   <div key={i} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/10">
                      <div className="flex flex-col gap-1 overflow-hidden">
                        <span className="text-xs font-bold truncate max-w-[200px] text-slate-200">{p.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-black text-rose-500 uppercase">{p.qty} returns</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`text-lg font-black tracking-tighter ${p.nonSellablePct > 50 ? 'text-rose-500' : 'text-amber-500'}`}>
                          {p.nonSellablePct.toFixed(0)}%
                        </span>
                        <p className="text-[8px] font-black text-slate-500 uppercase">Unrecoverable</p>
                      </div>
                   </div>
                 ))}
                 {stats?.highRiskProducts.length === 0 && <p className="text-xs text-slate-500 italic">No high-risk assets detected in this period.</p>}
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default FBAReturnsAnalytics;
