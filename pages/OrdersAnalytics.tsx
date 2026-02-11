
import React, { useState, useEffect, useRef } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, Legend
} from 'recharts';
import { 
  TrendingUp, TrendingDown, ShoppingCart, DollarSign, Package, 
  ChevronDown, Search, Loader2, RefreshCw, Sparkles, Activity, Info, MapPin
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Stats {
  totalOrders: number;
  totalRevenue: number;
  totalUnits: number;
  aov: number;
  businessOrderCount: number;
  returnRate: number;
  fulfillmentSplit: { name: string; value: number }[];
  statusBreakdown: { name: string; value: number }[];
  topCities: { name: string; value: number }[];
  trendData: any[];
}

const COLORS = ['#D946EF', '#F43F5E', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B'];

const OrdersAnalytics: React.FC = () => {
  const [selectedProduct, setSelectedProduct] = useState<string>('All Products');
  const [products, setProducts] = useState<string[]>([]);
  const [dateRangeMode, setDateRangeMode] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [prevStats, setPrevStats] = useState<Stats | null>(null);
  const [isProductMenuOpen, setIsProductMenuOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const productMenuRef = useRef<HTMLDivElement>(null);

  const getSafeNum = (val: any) => {
    if (val === null || val === undefined) return 0;
    const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const fetchAllRows = async (tableName: string, start: Date | null, end: Date | null, productFilter: string) => {
    let allData: any[] = [];
    let page = 0;
    const PAGE_SIZE = 1000;
    let hasMore = true;
    while (hasMore) {
      let query = supabase.from(tableName).select('*');
      if (start) query = query.gte('purchase-date', start.toISOString().split('T')[0]);
      if (end) query = query.lte('purchase-date', end.toISOString().split('T')[0]);
      query = query.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (productFilter !== 'All Products') query = query.eq('product-name', productFilter);
      const { data, error } = await query;
      if (error) throw error;
      if (data && data.length > 0) {
        allData = [...allData, ...data];
        page++;
        if (data.length < PAGE_SIZE) hasMore = false;
      } else { hasMore = false; }
      if (page > 15) hasMore = false;
    }
    return allData;
  };

  const calculateStats = (data: any[], dateLabelPrefix: 'Current' | 'Previous' = 'Current') => {
    let revenue = 0, units = 0, businessOrders = 0;
    const fulfillment: Record<string, number> = {}, status: Record<string, number> = {}, cities: Record<string, number> = {}, daily: Record<string, { orders: number; revenue: number }> = {};
    data.forEach(order => {
      const itemPrice = getSafeNum(order['item-price']), qty = getSafeNum(order['quantity']), itemPromo = getSafeNum(order['item-promotion-discount']), shipPromo = getSafeNum(order['ship-promotion-discount']), shipping = getSafeNum(order['shipping-price']), giftWrap = getSafeNum(order['gift-wrap-price']);
      const orderRev = (itemPrice * qty) - itemPromo - shipPromo + shipping + giftWrap;
      revenue += orderRev; units += qty;
      if (order['is-business-order'] === 'true' || order['is-business-order'] === true) businessOrders++;
      const fChannel = order['fulfillment-channel'] || 'Unknown';
      fulfillment[fChannel] = (fulfillment[fChannel] || 0) + 1;
      const oStatus = order['order-status'] || 'Unknown';
      status[oStatus] = (status[oStatus] || 0) + 1;
      const city = order['ship-city'] || 'Others';
      cities[city] = (cities[city] || 0) + 1;
      const dateKey = order['purchase-date'] ? order['purchase-date'].split('T')[0] : 'Unknown';
      if (!daily[dateKey]) daily[dateKey] = { orders: 0, revenue: 0 };
      daily[dateKey].orders++; daily[dateKey].revenue += orderRev;
    });
    return {
      totalOrders: data.length, totalRevenue: revenue, totalUnits: units, aov: data.length > 0 ? revenue / data.length : 0, businessOrderCount: businessOrders, returnRate: 0,
      fulfillmentSplit: Object.entries(fulfillment).map(([name, value]) => ({ name, value })),
      statusBreakdown: Object.entries(status).map(([name, value]) => ({ name, value })),
      topCities: Object.entries(cities).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, value]) => ({ name, value })),
      trendData: Object.entries(daily).map(([date, vals]) => ({ date, [`${dateLabelPrefix} Orders`]: vals.orders, [`${dateLabelPrefix} Revenue`]: vals.revenue })).sort((a, b) => a.date.localeCompare(b.date))
    };
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (products.length === 0) {
        const { data: pData } = await (supabase as any).from('Orders').select('product-name').limit(500);
        if (pData) {
          setProducts(Array.from(new Set(pData.map((p: any) => p['product-name']).filter(Boolean))).sort() as string[]);
        }
      }
      let currentStart: Date | null = null, currentEnd: Date | null = null;
      if (dateRangeMode !== 'all') {
         currentEnd = new Date(); currentStart = new Date();
         currentStart.setDate(currentEnd.getDate() - parseInt(dateRangeMode));
      }
      const curData = await fetchAllRows('Orders', currentStart, currentEnd, selectedProduct);
      const cStats = calculateStats(curData, 'Current');
      setStats({ ...cStats, trendData: cStats.trendData });
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [selectedProduct, dateRangeMode]);

  const renderMetricCard = (label: string, value: string, icon: React.ReactNode, curr: number, prev: number) => {
    const delta = prev === 0 ? 0 : ((curr - prev) / prev) * 100;
    return (
      <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-2px] transition-all">
        <div className="flex justify-between items-start mb-4">
          <div className="p-3 bg-slate-50 rounded-2xl text-slate-400 group-hover:bg-brand-primary/5 group-hover:text-brand-primary transition-colors">
            {icon}
          </div>
          <div className={`flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-lg ${delta >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
            {Math.abs(delta).toFixed(1)}%
          </div>
        </div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
        <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{value}</h3>
      </div>
    );
  };

  if (loading && !stats) {
    return <div className="w-full h-full flex flex-col items-center justify-center py-20">
      <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
      <p className="mt-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Accessing Orders Node...</p>
    </div>;
  }

  return (
    <div className="p-4 sm:p-10 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-brand-primary rounded-full" />
            <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Transaction Intelligence</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter">Orders Analytics</h1>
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
              <div className="absolute top-full left-0 mt-3 w-80 bg-white border border-slate-100 rounded-[1.5rem] shadow-2xl z-[100] overflow-hidden animate-in zoom-in-95">
                <div className="p-4 border-b border-slate-50">
                  <input 
                    type="text" placeholder="Search products..." className="w-full px-4 py-2.5 bg-slate-50 rounded-xl text-xs outline-none"
                    value={productSearch} onChange={(e) => setProductSearch(e.target.value)} autoFocus
                  />
                </div>
                <div className="max-h-60 overflow-y-auto p-1">
                  <button onClick={() => { setSelectedProduct('All Products'); setIsProductMenuOpen(false); }} className="w-full text-left px-5 py-3 text-xs font-black uppercase text-brand-primary hover:bg-fuchsia-50 rounded-xl">All Products</button>
                  {products.filter(p => p.toLowerCase().includes(productSearch.toLowerCase())).map(p => (
                    <button key={p} onClick={() => { setSelectedProduct(p); setIsProductMenuOpen(false); }} className="w-full text-left px-5 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded-xl truncate">{p}</button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
             {[{v:'all', l:'All'}, {v:'7', l:'7D'}, {v:'30', l:'30D'}, {v:'90', l:'90D'}].map(opt => (
               <button key={opt.v} onClick={() => setDateRangeMode(opt.v)} className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRangeMode === opt.v ? 'brand-gradient text-white' : 'text-slate-400 hover:bg-slate-50'}`}>{opt.l}</button>
             ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {renderMetricCard('Total Revenue', `₹${stats?.totalRevenue.toLocaleString()}`, <DollarSign size={20}/>, stats?.totalRevenue || 0, 0)}
        {renderMetricCard('Total Orders', stats?.totalOrders.toLocaleString() || '0', <ShoppingCart size={20}/>, stats?.totalOrders || 0, 0)}
        {renderMetricCard('Units Sold', stats?.totalUnits.toLocaleString() || '0', <Package size={20}/>, stats?.totalUnits || 0, 0)}
        {renderMetricCard('Avg Value', `₹${stats?.aov.toFixed(0)}`, <Activity size={20}/>, stats?.aov || 0, 0)}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Revenue Progression</h3>
            <Sparkles className="text-brand-primary" size={20} />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.trendData}>
                <defs><linearGradient id="colorCur" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#D946EF" stopOpacity={0.2}/><stop offset="95%" stopColor="#D946EF" stopOpacity={0}/></linearGradient></defs>
                <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }} />
                <Area type="monotone" dataKey="Current Revenue" stroke="#D946EF" strokeWidth={3} fill="url(#colorCur)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft flex flex-col">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-6">Market Split</h3>
          <div className="flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats?.fulfillmentSplit} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                  {stats?.fulfillmentSplit.map((entry, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip /><Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrdersAnalytics;
