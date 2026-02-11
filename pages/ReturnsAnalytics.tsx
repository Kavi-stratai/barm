
import React, { useState, useEffect, useRef } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, Legend
} from 'recharts';
import { 
  TrendingUp, TrendingDown, Package, ChevronDown, Search, RefreshCw, 
  MapPin, Loader2, Sparkles, Activity, ShieldCheck, AlertCircle, 
  Truck, CreditCard, DollarSign, RotateCcw
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface ReturnsStats {
  totalReturns: number;
  totalReturnOrders: number;
  totalRefunded: number;
  returnRate: number;
  revenueLossPct: number;
  reasonBreakdown: { name: string; value: number }[];
  statusBreakdown: { name: string; value: number }[];
  resolutionBreakdown: { name: string; value: number }[];
  carrierBreakdown: { name: string; value: number }[];
  policyBreakdown: { name: string; value: number }[];
  primeSplit: { name: string; value: number }[];
  safetStats: { claims: number; reimbursed: number; approved: number };
  trendData: any[];
}

const COLORS = ['#F43F5E', '#D946EF', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B'];

const ReturnsAnalytics: React.FC = () => {
  const [selectedProduct, setSelectedProduct] = useState<string>('All Products');
  const [products, setProducts] = useState<string[]>([]);
  const [dateRangeMode, setDateRangeMode] = useState<string>('30');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<ReturnsStats | null>(null);
  const [prevStats, setPrevStats] = useState<ReturnsStats | null>(null);
  const [isProductMenuOpen, setIsProductMenuOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  
  const productMenuRef = useRef<HTMLDivElement>(null);

  const getSafeNum = (val: any) => {
    if (val === null || val === undefined) return 0;
    const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const calculateStats = (data: any[], dateLabelPrefix: 'Current' | 'Previous' = 'Current') => {
    let returnQty = 0;
    let orderQty = 0;
    let refundedAmount = 0;
    let orderAmount = 0;
    let safetClaims = 0;
    let safetReimbursed = 0;
    let safetApproved = 0;
    
    const ordersSet = new Set();
    const reasons: Record<string, number> = {};
    const status: Record<string, number> = {};
    const resolutions: Record<string, number> = {};
    const carriers: Record<string, number> = {};
    const policies: Record<string, number> = {};
    const prime: Record<string, number> = { 'Prime': 0, 'Non-Prime': 0 };
    const daily: Record<string, { qty: number; refund: number }> = {};

    data.forEach(item => {
      const q = getSafeNum(item['Return quantity']);
      const oQ = getSafeNum(item['Order quantity']);
      const ref = getSafeNum(item['Refunded Amount']);
      const oA = getSafeNum(item['Order Amount']);
      
      returnQty += q;
      orderQty += oQ;
      refundedAmount += ref;
      orderAmount += oA;

      if (item['Order ID']) ordersSet.add(item['Order ID']);

      const reason = item['Return reason'] || 'Unknown Reason';
      reasons[reason] = (reasons[reason] || 0) + q;

      const stat = item['Return request status'] || 'Status Unknown';
      status[stat] = (status[stat] || 0) + 1;

      const res = item['Resolution'] || 'Unresolved';
      resolutions[res] = (resolutions[res] || 0) + 1;

      const carr = item['Return carrier'] || 'Not Specified';
      carriers[carr] = (carriers[carr] || 0) + 1;

      const pol = item['In policy'] === 'Yes' ? 'In-Policy' : 'Out-of-Policy';
      policies[pol] = (policies[pol] || 0) + 1;

      const isP = item['Is prime'] === 'true' || item['Is prime'] === true || item['Is prime'] === 'Yes' ? 'Prime' : 'Non-Prime';
      prime[isP]++;

      if (item['SafeT claim ID']) {
        safetClaims++;
        safetReimbursed += getSafeNum(item['SafeT claim reimbursement amount']);
        if (item['SafeT claim state'] === 'Approved') safetApproved++;
      }

      const rawDate = item['Return request date'];
      let dateKey = 'Unknown';
      if (rawDate) {
        try {
          dateKey = new Date(rawDate).toISOString().split('T')[0];
        } catch (e) {
          dateKey = String(rawDate).split(' ')[0] || 'Unknown';
        }
      }
      
      if (!daily[dateKey]) daily[dateKey] = { qty: 0, refund: 0 };
      daily[dateKey].qty += q;
      daily[dateKey].refund += ref;
    });

    const trendData = Object.entries(daily)
      .map(([date, vals]) => ({ 
        date, 
        [`${dateLabelPrefix} Returns`]: vals.qty, 
        [`${dateLabelPrefix} Refunds`]: vals.refund 
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalReturns: returnQty,
      totalReturnOrders: ordersSet.size,
      totalRefunded: refundedAmount,
      returnRate: orderQty > 0 ? (returnQty / orderQty) * 100 : 0,
      revenueLossPct: orderAmount > 0 ? (refundedAmount / orderAmount) * 100 : 0,
      reasonBreakdown: Object.entries(reasons).map(([name, value]) => ({ name, value })).sort((a,b) => b.value - a.value),
      statusBreakdown: Object.entries(status).map(([name, value]) => ({ name, value })),
      resolutionBreakdown: Object.entries(resolutions).map(([name, value]) => ({ name, value })),
      carrierBreakdown: Object.entries(carriers).map(([name, value]) => ({ name, value })),
      policyBreakdown: Object.entries(policies).map(([name, value]) => ({ name, value })),
      primeSplit: Object.entries(prime).map(([name, value]) => ({ name, value })),
      safetStats: { claims: safetClaims, reimbursed: safetReimbursed, approved: safetApproved },
      trendData
    };
  };

  const mergeTrendData = (curTrend: any[], prevTrend: any[]) => {
    const maxLength = Math.max(curTrend.length, prevTrend.length);
    const merged = [];
    for (let i = 0; i < maxLength; i++) {
      const cur = curTrend[i] || {};
      const prev = prevTrend[i] || {};
      merged.push({
        dayIndex: i + 1,
        ...cur,
        ...prev
      });
    }
    return merged;
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (products.length === 0) {
        const { data: pData } = await (supabase as any).from('Returns').select('Item Name').limit(1000);
        if (pData) {
          const unique = Array.from(new Set(pData.map((p: any) => p['Item Name']).filter(Boolean))) as string[];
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

      const queryBuilder = (start: Date, end: Date) => {
        let q = (supabase as any).from('Returns').select('*')
          .gte('Return request date', start.toISOString().split('T')[0])
          .lte('Return request date', end.toISOString().split('T')[0]);
        
        if (selectedProduct !== 'All Products') {
          q = q.eq('Item Name', selectedProduct);
        }
        return q;
      };

      const { data: curData } = await queryBuilder(currentStart, currentEnd);
      const { data: oldData } = await queryBuilder(prevStart, prevEnd);

      const cStats = calculateStats(curData || [], 'Current');
      const pStats = calculateStats(oldData || [], 'Previous');
      const mergedTrend = mergeTrendData(cStats.trendData, pStats.trendData);
      
      setStats({ ...cStats, trendData: mergedTrend });
      setPrevStats(pStats);
    } catch (err) {
      console.error("Returns BI Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    if (dateRangeMode !== 'custom' || (customStart && customEnd)) fetchData(); 
  }, [selectedProduct, dateRangeMode, customStart, customEnd]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (productMenuRef.current && !productMenuRef.current.contains(event.target as Node)) setIsProductMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getDelta = (curr: number, prev: number) => (prev === 0 ? 0 : ((curr - prev) / prev) * 100);

  const renderMetricCard = (label: string, value: string, icon: React.ReactNode, curr: number, prev: number, isCurrency = false, invertTrend = true) => {
    const delta = getDelta(curr, prev);
    const isWorsening = invertTrend ? delta > 0 : delta < 0; 
    return (
      <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-2px] transition-all">
        <div className="flex justify-between items-start mb-4">
          <div className="p-3 bg-rose-50 rounded-2xl text-rose-500 group-hover:bg-rose-500 group-hover:text-white transition-all">
            {icon}
          </div>
          <div className={`flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-lg ${!isWorsening ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
            {delta >= 0 ? <TrendingUp size={12}/> : <TrendingDown size={12}/>}
            {Math.abs(delta).toFixed(1)}%
          </div>
        </div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
        <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{value}</h3>
        <div className="mt-4 pt-4 border-t border-slate-50 flex justify-between items-center">
           <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Prev: {isCurrency ? '₹' : ''}{prev.toLocaleString()}</span>
           <div className={`w-2 h-2 rounded-full ${!isWorsening ? 'bg-emerald-400' : 'bg-rose-400'} animate-pulse`} />
        </div>
      </div>
    );
  };

  if (loading && !stats) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center">
        <Loader2 className="w-12 h-12 text-rose-500 animate-spin" />
        <p className="mt-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Aggregating Refund Pool...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-rose-500 rounded-full" />
            <span className="text-[10px] font-black text-rose-500 uppercase tracking-[0.2em]">Return Audit Gateway</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">Returns BI</h1>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative" ref={productMenuRef}>
            <button 
              onClick={() => setIsProductMenuOpen(!isProductMenuOpen)}
              className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 flex items-center gap-3 hover:border-rose-200 transition-all min-w-[240px]"
            >
              <Package size={16} className="text-rose-500" />
              <span className="truncate max-w-[180px]">{selectedProduct}</span>
              <ChevronDown size={14} className="ml-auto text-slate-400" />
            </button>
            {isProductMenuOpen && (
              <div className="absolute top-full left-0 mt-3 w-80 bg-white border border-slate-100 rounded-[1.5rem] shadow-2xl z-[100] overflow-hidden">
                <div className="p-4 border-b border-slate-50 relative">
                  <Search className="absolute left-7 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                  <input 
                    type="text" placeholder="Filter Assets..." value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border-none rounded-xl text-xs outline-none"
                    autoFocus
                  />
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <button onClick={() => { setSelectedProduct('All Products'); setIsProductMenuOpen(false); }} className="w-full text-left px-6 py-3 text-xs font-black uppercase text-rose-500 hover:bg-rose-50">All Products</button>
                  {products.filter(p => p.toLowerCase().includes(productSearch.toLowerCase())).map(p => (
                    <button key={p} onClick={() => { setSelectedProduct(p); setIsProductMenuOpen(false); }} className="w-full text-left px-6 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 truncate">{p}</button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
             {['7', '30', '90', 'custom'].map(opt => (
               <button key={opt} onClick={() => setDateRangeMode(opt)} className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRangeMode === opt ? 'bg-rose-500 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>{opt === 'custom' ? 'Custom' : opt+'D'}</button>
             ))}
          </div>

          {dateRangeMode === 'custom' && (
            <div className="flex items-center gap-2 bg-white p-1 rounded-2xl border border-slate-100 shadow-sm animate-in slide-in-from-right-4">
               <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="text-[10px] font-bold text-slate-700 bg-transparent px-3 outline-none" />
               <div className="w-px h-6 bg-slate-100" />
               <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="text-[10px] font-bold text-slate-700 bg-transparent px-3 outline-none" />
            </div>
          )}

          <button onClick={fetchData} className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-xl hover:bg-rose-600 transition-all">
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {renderMetricCard('Refunded Amount', `₹${stats?.totalRefunded.toLocaleString(undefined, {maximumFractionDigits:0})}`, <DollarSign size={20}/>, stats?.totalRefunded || 0, prevStats?.totalRefunded || 0, true)}
        {renderMetricCard('Total Returns', stats?.totalReturns.toLocaleString() || '0', <RotateCcw size={20}/>, stats?.totalReturns || 0, prevStats?.totalReturns || 0)}
        {renderMetricCard('Return Rate', `${stats?.returnRate.toFixed(1)}%`, <Activity size={20}/>, stats?.returnRate || 0, prevStats?.returnRate || 0)}
        {renderMetricCard('Revenue Loss %', `${stats?.revenueLossPct.toFixed(1)}%`, <ShieldCheck size={20}/>, stats?.revenueLossPct || 0, prevStats?.revenueLossPct || 0)}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Returns Velocity</h3>
            <Sparkles className="text-rose-500" size={20} />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.trendData}>
                <defs>
                  <linearGradient id="colorCurRet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#F43F5E" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="dayIndex" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }} />
                <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '20px', fontSize: '10px', textTransform: 'uppercase' }} />
                <Area type="monotone" dataKey="Current Returns" stroke="#F43F5E" strokeWidth={3} fill="url(#colorCurRet)" />
                <Area type="monotone" dataKey="Previous Returns" stroke="#CBD5E1" strokeWidth={2} strokeDasharray="5 5" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Refund Outflow</h3>
            <DollarSign className="text-rose-500" size={20} />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats?.trendData}>
                <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="dayIndex" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} tickFormatter={(v) => `₹${v/1000}k`} />
                <Tooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }} />
                <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '20px', fontSize: '10px', textTransform: 'uppercase' }} />
                <Line type="monotone" dataKey="Current Refunds" stroke="#D946EF" strokeWidth={3} dot={{ r: 4, fill: '#D946EF' }} />
                <Line type="monotone" dataKey="Previous Refunds" stroke="#E2E8F0" strokeWidth={2} strokeDasharray="5 5" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8">Primary Return Drivers</h3>
          <div className="space-y-6">
             {(stats?.reasonBreakdown || []).slice(0, 6).map((reason, idx) => {
               const max = Math.max(...((stats?.reasonBreakdown || []).map(r => r.value) || [1]));
               const width = (reason.value / max) * 100;
               return (
                 <div key={idx} className="space-y-2">
                   <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-slate-600">
                     <span className="truncate max-w-[80%]">{reason.name}</span>
                     <span>{reason.value} units</span>
                   </div>
                   <div className="h-2 w-full bg-slate-50 rounded-full overflow-hidden">
                      <div className="h-full bg-rose-500 rounded-full transition-all duration-1000" style={{ width: `${width}%` }} />
                   </div>
                 </div>
               );
             })}
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft flex flex-col gap-8">
          <div>
            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-4">Policy Audit</h3>
            <div className="h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats?.policyBreakdown} innerRadius={40} outerRadius={60} paddingAngle={5} dataKey="value">
                    {stats?.policyBreakdown.map((entry, index) => <Cell key={index} fill={index === 0 ? '#10B981' : '#F43F5E'} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-4 mt-2">
              {stats?.policyBreakdown.map((p, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div className={`w-2 h-2 rounded-full ${i===0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                  <span className="text-[9px] font-black uppercase text-slate-500">{p.name}: {p.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-slate-900 text-white">
             <div className="flex justify-between items-center mb-3">
               <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Safe-T Claims Recovery</span>
               <ShieldCheck className="text-emerald-400" size={16} />
             </div>
             <div className="grid grid-cols-2 gap-4">
                <div>
                   <p className="text-[8px] font-black text-slate-500 uppercase">Reimbursed</p>
                   <p className="text-xl font-black tracking-tighter">₹{stats?.safetStats.reimbursed.toLocaleString()}</p>
                </div>
                <div>
                   <p className="text-[8px] font-black text-slate-500 uppercase">Approvals</p>
                   <p className="text-xl font-black tracking-tighter">{stats?.safetStats.approved} / {stats?.safetStats.claims}</p>
                </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReturnsAnalytics;
