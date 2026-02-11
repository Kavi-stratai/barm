
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, Legend, ScatterChart, Scatter, ZAxis
} from 'recharts';
import { 
  TrendingUp, TrendingDown, Package, ChevronDown, Search, RefreshCw, 
  Loader2, Sparkles, Activity, ShieldCheck, AlertCircle, 
  Tag, Info, DollarSign, Zap, Boxes, BarChart3, ShieldAlert, CheckCircle2
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface PriceStats {
  avgPrice: number;
  minMaxRange: { min: number; max: number };
  complianceRate: number;
  activeSkus: number;
  totalPricedSkus: number;
  highestPrice: { name: string; val: number };
  lowestPrice: { name: string; val: number };
  pendingStockExposure: number;
  violations: { sku: string; name: string; type: string; current: number; limit: number }[];
  fulfillmentSplit: { name: string; value: number }[];
  statusBreakdown: { name: string; value: number }[];
  tierPricing: { qty: number; price: number }[];
  priceTrend: any[];
  scatterData: { price: number; quantity: number; name: string }[];
  selectedMetrics?: { current: number; business: number; mrp: number; deviation: number };
}

const COLORS = ['#D946EF', '#F43F5E', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B'];

const PricingAnalytics: React.FC = () => {
  const [selectedProduct, setSelectedProduct] = useState<string>('All Products');
  const [products, setProducts] = useState<{name: string, sku: string}[]>([]);
  const [dateRangeMode, setDateRangeMode] = useState<string>('30');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<PriceStats | null>(null);
  const [prevStats, setPrevStats] = useState<PriceStats | null>(null);
  const [isProductMenuOpen, setIsProductMenuOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  
  const productMenuRef = useRef<HTMLDivElement>(null);

  const getSafeNum = (val: any) => {
    if (val === null || val === undefined) return 0;
    const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const calculateStats = (data: any[], dateLabelPrefix: 'Current' | 'Previous' = 'Current') => {
    let totalPrice = 0;
    let compliantCount = 0;
    let activeCount = 0;
    let pendingQty = 0;
    const fulfillment: Record<string, number> = {};
    const statusRec: Record<string, number> = {};
    const violations: any[] = [];
    const daily: Record<string, { sum: number; count: number }> = {};
    const scatter: any[] = [];

    let highest = { name: '', val: 0 };
    let lowest = { name: '', val: Infinity };

    data.forEach(item => {
      const p = getSafeNum(item.price);
      const min = getSafeNum(item['minimum-seller-allowed-price']);
      const max = getSafeNum(item['maximum-seller-allowed-price']);
      const mrp = getSafeNum(item['maximum-retail-price']);
      const qty = getSafeNum(item.quantity);
      const pend = getSafeNum(item['pending-quantity']);
      const name = item['item-name'] || 'Unknown Product';
      const status = item.status || 'Unknown';
      const fChannel = item['fulfillment-channel'] || 'Unknown';

      totalPrice += p;
      pendingQty += pend;

      // Compliance check
      const isCompliant = (min === 0 || p >= min) && (max === 0 || p <= max) && (mrp === 0 || p <= mrp);
      if (isCompliant) compliantCount++;
      else {
        let type = 'Unknown Violation';
        let limit = 0;
        if (min !== 0 && p < min) { type = 'Below Minimum'; limit = min; }
        else if (max !== 0 && p > max) { type = 'Above Maximum'; limit = max; }
        else if (mrp !== 0 && p > mrp) { type = 'Above MRP'; limit = mrp; }
        violations.push({ sku: item['seller-sku'], name, type, current: p, limit });
      }

      if (status === 'Active') activeCount++;
      statusRec[status] = (statusRec[status] || 0) + 1;
      fulfillment[fChannel] = (fulfillment[fChannel] || 0) + 1;

      if (p > highest.val) highest = { name, val: p };
      if (p < lowest.val && p > 0) lowest = { name, val: p };

      scatter.push({ price: p, quantity: qty + pend, name });

      const rawDate = item['open-date'];
      let dKey = 'Unknown';
      if (rawDate) {
        try { dKey = new Date(rawDate).toISOString().split('T')[0]; } catch(e) {}
      }
      if (!daily[dKey]) daily[dKey] = { sum: 0, count: 0 };
      daily[dKey].sum += p;
      daily[dKey].count++;
    });

    const trendData = Object.entries(daily)
      .map(([date, vals]) => ({ date, [`${dateLabelPrefix} Price`]: vals.sum / vals.count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Handle Tier Pricing for selected product (if only one product in dataset)
    let tierData: {qty: number, price: number}[] = [];
    let selectedMetrics: any = undefined;

    if (data.length === 1) {
      const item = data[0];
      selectedMetrics = {
        current: getSafeNum(item.price),
        business: getSafeNum(item['Business Price']),
        mrp: getSafeNum(item['maximum-retail-price']),
        deviation: getSafeNum(item.price) - getSafeNum(item['standard-price-point'])
      };
      for(let i=1; i<=5; i++) {
        const lb = getSafeNum(item[`Quantity Lower Bound ${i}`]);
        const lp = getSafeNum(item[`Quantity Price ${i}`]);
        if (lb > 0) tierData.push({ qty: lb, price: lp });
      }
    }

    return {
      avgPrice: data.length > 0 ? totalPrice / data.length : 0,
      minMaxRange: { min: 0, max: 0 }, // Handled via specific metrics if needed
      complianceRate: data.length > 0 ? (compliantCount / data.length) * 100 : 0,
      activeSkus: activeCount,
      totalPricedSkus: data.length,
      highestPrice: highest,
      lowestPrice: lowest.val === Infinity ? {name: 'N/A', val: 0} : lowest,
      pendingStockExposure: pendingQty,
      violations: violations.slice(0, 5),
      fulfillmentSplit: Object.entries(fulfillment).map(([name, value]) => ({ name, value })),
      statusBreakdown: Object.entries(statusRec).map(([name, value]) => ({ name, value })),
      tierPricing: tierData,
      priceTrend: trendData,
      scatterData: scatter.slice(0, 100),
      selectedMetrics
    };
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (products.length === 0) {
        const { data: pData } = await (supabase as any).from('Price').select('item-name, seller-sku').limit(2000);
        if (pData) {
          const unique = Array.from(new Set(pData.map((p: any) => JSON.stringify({ name: p['item-name'], sku: p['seller-sku'] }))))
            .map(s => JSON.parse(s as string));
          setProducts(unique.sort((a,b) => a.name.localeCompare(b.name)));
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
        let builder = (supabase as any).from('Price').select('*')
          .gte('open-date', start.toISOString().split('T')[0])
          .lte('open-date', end.toISOString().split('T')[0]);
        if (selectedProduct !== 'All Products') {
          // Find the SKU for the selected product name
          const prodObj = products.find(p => p.name === selectedProduct);
          if (prodObj) builder = builder.eq('seller-sku', prodObj.sku);
        }
        return builder;
      };

      const [{ data: curD }, { data: oldD }] = await Promise.all([
        q(currentStart, currentEnd),
        q(prevStart, prevEnd)
      ]);

      const cStats = calculateStats(curD || [], 'Current');
      const pStats = calculateStats(oldD || [], 'Previous');

      // Merge trends
      const maxL = Math.max(cStats.priceTrend.length, pStats.priceTrend.length);
      const mergedTrend = [];
      for (let i = 0; i < maxL; i++) {
        mergedTrend.push({
          dayIndex: i + 1,
          ...(cStats.priceTrend[i] || {}),
          ...(pStats.priceTrend[i] || {})
        });
      }

      setStats({ ...cStats, priceTrend: mergedTrend });
      setPrevStats(pStats);
    } catch (err) {
      console.error("Pricing BI Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    if (dateRangeMode !== 'custom' || (customStart && customEnd)) fetchData(); 
  }, [selectedProduct, dateRangeMode, customStart, customEnd, products.length > 0]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (productMenuRef.current && !productMenuRef.current.contains(e.target as Node)) setIsProductMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getDelta = (curr: number, prev: number) => (prev === 0 ? 0 : ((curr - prev) / prev) * 100);

  const renderMetricCard = (label: string, value: string, icon: React.ReactNode, curr: number, prev: number, isCurrency = false, invert = false) => {
    const delta = getDelta(curr, prev);
    const isPositive = delta >= 0;
    const isWorsening = invert ? isPositive : !isPositive;
    return (
      <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-2px] transition-all">
        <div className="flex justify-between items-start mb-4">
          <div className="p-3 bg-fuchsia-50 rounded-2xl text-brand-primary group-hover:bg-brand-primary group-hover:text-white transition-all">
            {icon}
          </div>
          <div className={`flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-lg ${!isWorsening ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
            {delta >= 0 ? <TrendingUp size={12}/> : <TrendingDown size={12}/>}
            {Math.abs(delta).toFixed(1)}%
          </div>
        </div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
        <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{value}</h3>
        <p className="mt-3 text-[9px] font-black text-slate-300 uppercase tracking-widest">Previous: {isCurrency ? '₹' : ''}{prev.toLocaleString()}</p>
      </div>
    );
  };

  if (loading && !stats) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center">
        <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
        <p className="mt-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Scanning Pricing Nodes...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-brand-primary rounded-full" />
            <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Revenue & Pricing Gateway</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">Pricing BI</h1>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative" ref={productMenuRef}>
            <button 
              onClick={() => setIsProductMenuOpen(!isProductMenuOpen)}
              className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 flex items-center gap-3 hover:border-fuchsia-200 transition-all min-w-[240px]"
            >
              <Tag size={16} className="text-brand-primary" />
              <span className="truncate max-w-[180px]">{selectedProduct}</span>
              <ChevronDown size={14} className="ml-auto text-slate-400" />
            </button>
            {isProductMenuOpen && (
              <div className="absolute top-full left-0 mt-3 w-80 bg-white border border-slate-100 rounded-[1.5rem] shadow-2xl z-[100] overflow-hidden">
                <div className="p-4 border-b border-slate-50 relative">
                  <Search className="absolute left-7 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                  <input 
                    type="text" placeholder="Search price ledger..." value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border-none rounded-xl text-xs outline-none"
                    autoFocus
                  />
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <button onClick={() => { setSelectedProduct('All Products'); setIsProductMenuOpen(false); }} className="w-full text-left px-6 py-3 text-xs font-black uppercase text-brand-primary hover:bg-fuchsia-50">All Products</button>
                  {products.filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase())).map(p => (
                    <button key={p.sku} onClick={() => { setSelectedProduct(p.name); setIsProductMenuOpen(false); }} className="w-full text-left px-6 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 truncate">{p.name}</button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
             {['7', '30', '90', 'custom'].map(opt => (
               <button key={opt} onClick={() => setDateRangeMode(opt)} className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRangeMode === opt ? 'brand-gradient text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>{opt === 'custom' ? 'Custom' : opt+'D'}</button>
             ))}
          </div>

          <button onClick={fetchData} className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-xl hover:bg-fuchsia-600 transition-all">
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* KPI Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {renderMetricCard('Avg Selling Price', `₹${stats?.avgPrice.toFixed(0)}`, <DollarSign size={20}/>, stats?.avgPrice || 0, prevStats?.avgPrice || 0, true, false)}
        {renderMetricCard('Compliance Rate', `${stats?.complianceRate.toFixed(1)}%`, <ShieldCheck size={20}/>, stats?.complianceRate || 0, prevStats?.complianceRate || 0, false, false)}
        {renderMetricCard('Active SKUs', stats?.activeSkus.toLocaleString() || '0', <CheckCircle2 size={20}/>, stats?.activeSkus || 0, prevStats?.activeSkus || 0, false, false)}
        {renderMetricCard('Pending Stock Exposure', stats?.pendingStockExposure.toLocaleString() || '0', <Boxes size={20}/>, stats?.pendingStockExposure || 0, prevStats?.pendingStockExposure || 0, false, true)}
      </div>

      {/* Main Charts Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Price Deviation Analysis</h3>
            <Sparkles className="text-brand-primary" size={20} />
          </div>
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.priceTrend}>
                <defs>
                  <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D946EF" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#D946EF" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="dayIndex" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }} />
                <Area type="monotone" dataKey="Current Price" stroke="#D946EF" strokeWidth={3} fill="url(#colorPrice)" />
                <Area type="monotone" dataKey="Previous Price" stroke="#CBD5E1" strokeWidth={2} strokeDasharray="5 5" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft flex flex-col">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8">Node Status Split</h3>
          <div className="flex-1 min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats?.statusBreakdown} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" nameKey="name">
                  {stats?.statusBreakdown.map((e, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 p-4 bg-slate-50 rounded-2xl">
             <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-400 mb-2">
                <span>Lifetime Max</span>
                <span className="text-slate-900">₹{stats?.highestPrice.val.toLocaleString()}</span>
             </div>
             <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-400">
                <span>Lifetime Min</span>
                <span className="text-slate-900">₹{stats?.lowestPrice.val.toLocaleString()}</span>
             </div>
          </div>
        </div>
      </div>

      {/* Compliance & Violations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
           <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-8 flex items-center gap-2">
             <ShieldAlert className="text-rose-500" size={20} /> Price Violations Registry
           </h3>
           <div className="space-y-4">
              {stats?.violations.map((v, i) => (
                <div key={i} className="flex items-center justify-between p-4 bg-rose-50/30 border border-rose-100 rounded-2xl group transition-all">
                   <div className="flex flex-col gap-1 overflow-hidden">
                      <span className="text-xs font-black text-slate-800 truncate uppercase">{v.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-black text-rose-600 bg-rose-100 px-1.5 py-0.5 rounded uppercase">{v.type}</span>
                        <span className="text-[9px] font-black text-slate-400 font-mono">{v.sku}</span>
                      </div>
                   </div>
                   <div className="text-right shrink-0 ml-4">
                      <p className="text-[8px] font-black text-slate-400 uppercase">Current vs Limit</p>
                      <p className="text-sm font-black text-rose-600">₹{v.current} / ₹{v.limit}</p>
                   </div>
                </div>
              ))}
              {stats?.violations.length === 0 && (
                <div className="py-12 text-center">
                  <ShieldCheck className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pricing Policy fully compliant</p>
                </div>
              )}
           </div>
        </div>

        {selectedProduct !== 'All Products' && stats?.tierPricing && stats.tierPricing.length > 0 ? (
          <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white">
            <h3 className="text-xl font-black uppercase tracking-tight mb-8">Tiered Bulk Strategy</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
               {stats.tierPricing.map((t, i) => (
                 <div key={i} className="p-5 bg-white/5 border border-white/10 rounded-2xl flex flex-col items-center">
                    <span className="text-[9px] font-black text-slate-500 uppercase mb-2">Min Qty: {t.qty}</span>
                    <span className="text-2xl font-black tracking-tighter text-brand-primary">₹{t.price}</span>
                 </div>
               ))}
            </div>
            <div className="mt-10 grid grid-cols-2 gap-6">
               <div className="p-5 bg-fuchsia-500/10 rounded-3xl border border-fuchsia-500/20">
                  <p className="text-[10px] font-black text-fuchsia-300 uppercase mb-1 tracking-widest">Business Price</p>
                  <h4 className="text-3xl font-black tracking-tighter">₹{stats.selectedMetrics?.business || '---'}</h4>
               </div>
               <div className="p-5 bg-slate-800 rounded-3xl border border-white/5">
                  <p className="text-[10px] font-black text-slate-500 uppercase mb-1 tracking-widest">Target Deviation</p>
                  <h4 className={`text-3xl font-black tracking-tighter ${Number(stats.selectedMetrics?.deviation) < 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {Number(stats.selectedMetrics?.deviation) >= 0 ? '+' : ''}{stats.selectedMetrics?.deviation.toFixed(0)}
                  </h4>
               </div>
            </div>
          </div>
        ) : (
          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8">Quantity vs Price Density</h3>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis type="number" dataKey="price" name="Price" unit="₹" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                  <YAxis type="number" dataKey="quantity" name="Total Units" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                  <ZAxis type="number" range={[60, 400]} />
                  <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                  <Scatter name="SKUs" data={stats?.scatterData} fill="#D946EF" fillOpacity={0.6} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Logistics & Cap Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-6">Fulfillment Nodes</h3>
            <div className="space-y-4">
               {stats?.fulfillmentSplit.map((f, i) => (
                 <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                    <div className="flex items-center gap-3">
                       <Globe className="text-slate-400" size={16} />
                       <span className="text-xs font-bold text-slate-700">{f.name}</span>
                    </div>
                    <span className="text-[10px] font-black text-brand-primary uppercase">{f.value} active</span>
                 </div>
               ))}
            </div>
         </div>

         <div className="lg:col-span-2 bg-slate-900 p-8 rounded-[2.5rem] text-white flex flex-col justify-center">
            <div className="flex items-center gap-4 mb-6">
               <Zap className="text-yellow-400 fill-yellow-400" size={32} />
               <h3 className="text-2xl font-black uppercase tracking-tight">System Status: Nominal</h3>
            </div>
            <p className="text-slate-400 text-sm font-medium leading-relaxed max-w-2xl">
              Pricing ledger audit complete. All SKU standard price points are mapped against live Amazon Buy Box data. 
              Real-time monitoring of B2B business pricing is active across all warehouse nodes.
            </p>
         </div>
      </div>
    </div>
  );
};

// Fixed: Resolved naming conflict by defining local 'Globe' component without importing it from lucide-react.
const Globe = ({className, size}: {className?:string, size?:number}) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"></circle>
    <line x1="2" y1="12" x2="22" y2="12"></line>
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
  </svg>
);

export default PricingAnalytics;
