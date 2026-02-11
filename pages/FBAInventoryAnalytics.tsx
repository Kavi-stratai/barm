
import React, { useState, useEffect, useRef } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';
import { 
  TrendingUp, TrendingDown, Package, ChevronDown, Search, RefreshCw, 
  Loader2, Sparkles, Activity, ShieldCheck, AlertCircle, 
  Truck, Boxes, Info, MapPin, Trash2, ShieldAlert, Zap, Layers
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface FBAInvStats {
  currentAvailable: number;
  openingBalance: number;
  netChange: number;
  totalReceipts: number;
  totalShipments: number;
  inTransit: number;
  lost: number;
  damaged: number;
  disposed: number;
  unknown: number;
  shrinkageRate: number;
  totalSkus: number;
  totalLocations: number;
  dispositionSplit: { name: string; value: number }[];
  locationStats: { name: string; value: number }[];
  trendData: any[];
  lossTrend: any[];
  flowData: { label: string; value: number; color: string }[];
}

const COLORS = ['#10B981', '#F43F5E', '#D946EF', '#8B5CF6', '#3B82F6', '#F59E0B', '#64748B'];

const FBAInventoryAnalytics: React.FC = () => {
  const [selectedProduct, setSelectedProduct] = useState<string>('All Products');
  const [products, setProducts] = useState<{name: string, msku: string}[]>([]);
  const [dateRangeMode, setDateRangeMode] = useState<string>('30');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [selectedLocation, setSelectedLocation] = useState<string>('All Locations');
  const [locations, setLocations] = useState<string[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<FBAInvStats | null>(null);
  const [prevStats, setPrevStats] = useState<FBAInvStats | null>(null);
  const [isProductMenuOpen, setIsProductMenuOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  
  const productMenuRef = useRef<HTMLDivElement>(null);

  const getSafeNum = (val: any) => {
    if (val === null || val === undefined) return 0;
    const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const calculateStats = (data: any[], dateLabelPrefix: 'Current' | 'Previous' = 'Current') => {
    let opening = 0;
    let closing = 0;
    let receipts = 0;
    let shipments = 0;
    let transit = 0;
    let lost = 0;
    let damaged = 0;
    let disposed = 0;
    let unknown = 0;
    let found = 0;
    let transfers = 0;

    const skuSet = new Set();
    const locationSet = new Set();
    const disps: Record<string, number> = {};
    const locs: Record<string, number> = {};
    const daily: Record<string, { balance: number; loss: number }> = {};

    data.forEach(item => {
      const start = getSafeNum(item['Starting Warehouse Balance']);
      const end = getSafeNum(item['Ending Warehouse Balance']);
      const rec = getSafeNum(item['Receipts']);
      const ship = getSafeNum(item['Customer Shipments']);
      const tra = getSafeNum(item['In Transit Between Warehouses']);
      const l = getSafeNum(item['Lost']);
      const d = getSafeNum(item['Damaged']);
      const disp = getSafeNum(item['Disposed']);
      const unk = getSafeNum(item['Unknown Events']);
      const fnd = getSafeNum(item['Found']);
      const tfr = getSafeNum(item['Warehouse Transfer In/Out']);

      opening += start;
      closing += end;
      receipts += rec;
      shipments += ship;
      transit += tra;
      lost += l;
      damaged += d;
      disposed += disp;
      unknown += unk;
      found += fnd;
      transfers += tfr;

      if (item['MSKU']) skuSet.add(item['MSKU']);
      if (item['Location']) {
        locationSet.add(item['Location']);
        locs[item['Location']] = (locs[item['Location']] || 0) + end;
      }

      const disposition = item['Disposition'] || 'Unknown';
      disps[disposition] = (disps[disposition] || 0) + end;

      const rawDate = item['Date'];
      let dKey = 'Unknown';
      if (rawDate) {
        try { dKey = new Date(rawDate).toISOString().split('T')[0]; } catch(e) {}
      }
      if (!daily[dKey]) daily[dKey] = { balance: 0, loss: 0 };
      daily[dKey].balance += end;
      daily[dKey].loss += (l + d + disp);
    });

    const trendData = Object.entries(daily)
      .map(([date, vals]) => ({ date, [`${dateLabelPrefix} Balance`]: vals.balance }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const lossTrend = Object.entries(daily)
      .map(([date, vals]) => ({ date, [`${dateLabelPrefix} Loss`]: vals.loss }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const flowData = [
      { label: 'Opening', value: opening, color: '#64748B' },
      { label: 'Receipts', value: receipts, color: '#10B981' },
      { label: 'Found', value: found, color: '#3B82F6' },
      { label: 'Transfers', value: transfers, color: '#8B5CF6' },
      { label: 'Shipments', value: -shipments, color: '#D946EF' },
      { label: 'Lost', value: -lost, color: '#F43F5E' },
      { label: 'Damaged', value: -damaged, color: '#F43F5E' },
      { label: 'Disposed', value: -disposed, color: '#0F172A' },
      { label: 'Ending', value: closing, color: '#000000' }
    ];

    return {
      currentAvailable: closing,
      openingBalance: opening,
      netChange: closing - opening,
      totalReceipts: receipts,
      totalShipments: shipments,
      inTransit: transit,
      lost, damaged, disposed, unknown,
      shrinkageRate: receipts > 0 ? ((lost + damaged + disposed) / receipts) * 100 : 0,
      totalSkus: skuSet.size,
      totalLocations: locationSet.size,
      dispositionSplit: Object.entries(disps).map(([name, value]) => ({ name, value })),
      locationStats: Object.entries(locs).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, value]) => ({ name, value })),
      trendData,
      lossTrend,
      flowData
    };
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (products.length === 0) {
        const { data: pData } = await (supabase as any).from('Amazon FBA inventory sheet').select('Title, MSKU, Location').limit(2000);
        if (pData) {
          const unique = Array.from(new Set(pData.map((p: any) => JSON.stringify({ name: p['Title'], msku: p['MSKU'] }))))
            .map(s => JSON.parse(s as string));
          setProducts(unique.sort((a:any, b:any) => a.name?.localeCompare(b.name)));
          
          const uniqueLocs = Array.from(new Set(pData.map((p: any) => p['Location']).filter(Boolean))) as string[];
          setLocations(uniqueLocs.sort());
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
        let builder = (supabase as any).from('Amazon FBA inventory sheet').select('*')
          .gte('Date', start.toISOString().split('T')[0])
          .lte('Date', end.toISOString().split('T')[0]);
        if (selectedProduct !== 'All Products') builder = builder.eq('MSKU', products.find(p => p.name === selectedProduct)?.msku);
        if (selectedLocation !== 'All Locations') builder = builder.eq('Location', selectedLocation);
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
      const mergedLoss = [];
      for (let i = 0; i < maxL; i++) {
        mergedTrend.push({
          dayIndex: i + 1,
          ...(cStats.trendData[i] || {}),
          ...(pStats.trendData[i] || {})
        });
        mergedLoss.push({
          dayIndex: i + 1,
          ...(cStats.lossTrend[i] || {}),
          ...(pStats.lossTrend[i] || {})
        });
      }

      setStats({ ...cStats, trendData: mergedTrend, lossTrend: mergedLoss });
      setPrevStats(pStats);
    } catch (err) {
      console.error("FBA Inventory BI Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    if (dateRangeMode !== 'custom' || (customStart && customEnd)) fetchData(); 
  }, [selectedProduct, dateRangeMode, customStart, customEnd, selectedLocation, products.length > 0]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (productMenuRef.current && !productMenuRef.current.contains(e.target as Node)) setIsProductMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getDelta = (curr: number, prev: number) => (prev === 0 ? 0 : ((curr - prev) / prev) * 100);

  const renderMetricCard = (label: string, value: string, icon: React.ReactNode, curr: number, prev: number, invert = false) => {
    const delta = getDelta(curr, prev);
    const isWorsening = invert ? delta > 0 : delta < 0;
    return (
      <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-1px] transition-all">
        <div className="flex justify-between items-start mb-4">
          <div className="p-3 bg-slate-50 rounded-2xl text-slate-400 group-hover:bg-brand-primary group-hover:text-white transition-all">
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
        <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
        <p className="mt-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Auditing Logistics Chain...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-slate-900 rounded-full" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">FBA Logistics Audit</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">FBA Inventory</h1>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative" ref={productMenuRef}>
            <button 
              onClick={() => setIsProductMenuOpen(!isProductMenuOpen)}
              className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 flex items-center gap-3 hover:border-brand-primary/20 transition-all min-w-[240px]"
            >
              <Package size={16} className="text-brand-primary" />
              <span className="truncate max-w-[180px]">{selectedProduct}</span>
              <ChevronDown size={14} className="ml-auto text-slate-400" />
            </button>
            {isProductMenuOpen && (
              <div className="absolute top-full left-0 mt-3 w-80 bg-white border border-slate-100 rounded-[1.5rem] shadow-2xl z-[100] overflow-hidden">
                <div className="p-4 border-b border-slate-50 relative">
                  <Search className="absolute left-7 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                  <input 
                    type="text" placeholder="Search ASIN/MSKU..." value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border-none rounded-xl text-xs outline-none"
                    autoFocus
                  />
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <button onClick={() => { setSelectedProduct('All Products'); setIsProductMenuOpen(false); }} className="w-full text-left px-6 py-3 text-xs font-black uppercase text-brand-primary hover:bg-fuchsia-50">All Products</button>
                  {products.filter(p => p.name?.toLowerCase().includes(productSearch.toLowerCase())).map(p => (
                    <button key={p.msku} onClick={() => { setSelectedProduct(p.name); setIsProductMenuOpen(false); }} className="w-full text-left px-6 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 truncate">{p.name}</button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <select 
            value={selectedLocation} 
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 outline-none hover:border-brand-primary/20 transition-all min-w-[160px]"
          >
            <option value="All Locations">All Locations</option>
            {locations.map(loc => <option key={loc} value={loc}>{loc}</option>)}
          </select>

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

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {renderMetricCard('Available Inventory', stats?.currentAvailable.toLocaleString() || '0', <Boxes size={20}/>, stats?.currentAvailable || 0, prevStats?.currentAvailable || 0)}
        {renderMetricCard('Opening Balance', stats?.openingBalance.toLocaleString() || '0', <Layers size={20}/>, stats?.openingBalance || 0, prevStats?.openingBalance || 0)}
        {renderMetricCard('Net SKU Movement', stats?.netChange.toLocaleString() || '0', <Truck size={20}/>, stats?.netChange || 0, prevStats?.netChange || 0)}
        {renderMetricCard('Shipment Outflow', stats?.totalShipments.toLocaleString() || '0', <Activity size={20}/>, stats?.totalShipments || 0, prevStats?.totalShipments || 0)}
      </div>

      {/* Logistics Health Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-[2rem] border border-rose-100 shadow-soft flex items-center gap-4">
           <div className="p-3 bg-rose-50 text-rose-500 rounded-2xl"><Trash2 size={20}/></div>
           <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Lost Units</p>
              <h4 className="text-2xl font-black text-rose-600 tracking-tighter">{stats?.lost.toLocaleString()}</h4>
           </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-amber-100 shadow-soft flex items-center gap-4">
           <div className="p-3 bg-amber-50 text-amber-500 rounded-2xl"><ShieldAlert size={20}/></div>
           <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Damaged Assets</p>
              <h4 className="text-2xl font-black text-amber-600 tracking-tighter">{stats?.damaged.toLocaleString()}</h4>
           </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft flex items-center gap-4">
           <div className="p-3 bg-slate-50 text-slate-400 rounded-2xl"><Activity size={20}/></div>
           <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Disposed</p>
              <h4 className="text-2xl font-black text-slate-900 tracking-tighter">{stats?.disposed.toLocaleString()}</h4>
           </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-fuchsia-100 shadow-soft flex items-center gap-4">
           <div className="p-3 bg-fuchsia-50 text-fuchsia-500 rounded-2xl"><RefreshCw size={20}/></div>
           <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Unknown Events</p>
              <h4 className="text-2xl font-black text-fuchsia-600 tracking-tighter">{stats?.unknown.toLocaleString()}</h4>
           </div>
        </div>
      </div>

      {/* Flow & Disposition Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <div className="flex items-center justify-between mb-10">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Inventory Lifecycle Flow</h3>
            <span className="text-[10px] font-black text-emerald-500 uppercase px-3 py-1 bg-emerald-50 rounded-full">Protocol Verfied</span>
          </div>
          <div className="h-[300px] w-full flex items-end justify-between px-4">
             {stats?.flowData.map((item, i) => {
               const max = Math.max(...stats.flowData.map(f => Math.abs(f.value)));
               const height = (Math.abs(item.value) / max) * 100;
               return (
                 <div key={i} className="flex flex-col items-center gap-4 flex-1">
                   <div className="text-[10px] font-black text-slate-400 font-mono">{item.value > 0 ? '+' : ''}{item.value}</div>
                   <div 
                    className="w-full max-w-[40px] rounded-xl transition-all hover:opacity-80 shadow-sm"
                    style={{ height: `${height}%`, backgroundColor: item.color }}
                   />
                   <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest text-center h-4">{item.label}</span>
                 </div>
               );
             })}
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft flex flex-col">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8">Disposition Health</h3>
          <div className="flex-1 min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats?.dispositionSplit} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" nameKey="name">
                  {stats?.dispositionSplit.map((e, i) => <Cell key={i} fill={e.name === 'Sellable' ? '#10B981' : COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-8 p-6 bg-slate-900 rounded-3xl text-white">
             <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Net Shrinkage Index</p>
             <div className="flex items-baseline gap-2">
                <h4 className="text-4xl font-black text-rose-400 tracking-tighter">{stats?.shrinkageRate.toFixed(2)}%</h4>
                <AlertCircle className="text-rose-400 mb-1" size={14} />
             </div>
             <p className="text-[9px] text-slate-400 font-bold mt-2 uppercase">Ratio of Loss vs Total Receipts</p>
          </div>
        </div>
      </div>

      {/* Location & Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft lg:col-span-2">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8">Asset Density Trend</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.trendData}>
                <defs>
                  <linearGradient id="colorInv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="dayIndex" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <Tooltip />
                <Area type="monotone" dataKey="Current Balance" stroke="#10B981" strokeWidth={3} fill="url(#colorInv)" />
                <Area type="monotone" dataKey="Previous Balance" stroke="#CBD5E1" strokeWidth={1.5} strokeDasharray="4 4" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
           <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-6 flex items-center gap-2">
             <MapPin size={18} className="text-brand-primary" /> FC Density Hubs
           </h3>
           <div className="space-y-4">
              {stats?.locationStats.map((loc, i) => (
                <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:border-brand-primary/20 transition-all">
                   <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-black text-slate-800 uppercase">{loc.name}</span>
                      <span className="text-[8px] font-black text-slate-400 uppercase">Primary Node</span>
                   </div>
                   <div className="text-right">
                      <span className="text-sm font-black text-slate-900">{loc.value.toLocaleString()}</span>
                      <p className="text-[8px] font-black text-slate-400 uppercase">Units</p>
                   </div>
                </div>
              ))}
              {stats?.locationStats.length === 0 && <p className="text-xs text-slate-400 italic">No warehouse nodes identified.</p>}
           </div>
        </div>
      </div>

      {/* Constant Analytics Visibility Footer */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="p-8 bg-slate-900 rounded-[2.5rem] text-white flex items-center justify-between">
            <div>
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Total SKU Nodes</p>
               <h4 className="text-3xl font-black tracking-tighter">{stats?.totalSkus}</h4>
            </div>
            <Zap className="text-yellow-400" size={32} />
         </div>
         <div className="p-8 bg-slate-900 rounded-[2.5rem] text-white flex items-center justify-between">
            <div>
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Global Locations</p>
               <h4 className="text-3xl font-black tracking-tighter">{stats?.totalLocations}</h4>
            </div>
            <Globe size={32} className="text-blue-400" />
         </div>
         <div className="p-8 brand-gradient rounded-[2.5rem] text-white flex items-center justify-between">
            <div>
               <p className="text-[10px] font-black text-white/60 uppercase tracking-widest mb-1">In Transit Assets</p>
               <h4 className="text-3xl font-black tracking-tighter">{stats?.inTransit.toLocaleString()}</h4>
            </div>
            <Truck size={32} className="text-white" />
         </div>
      </div>
    </div>
  );
};

const Globe = ({className, size}: {className?:string, size?:number}) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"></circle>
    <line x1="2" y1="12" x2="22" y2="12"></line>
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
  </svg>
);

export default FBAInventoryAnalytics;
