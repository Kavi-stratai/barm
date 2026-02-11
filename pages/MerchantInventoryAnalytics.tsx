
import React, { useState, useEffect, useRef } from 'react';
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart, Pie, Cell, Legend, ScatterChart, Scatter, ZAxis
} from 'recharts';
import { 
  TrendingUp, TrendingDown, Package, ChevronDown, Search, RefreshCw, 
  Loader2, Sparkles, Activity, ShieldCheck, AlertCircle, 
  Tag, Info, DollarSign, Zap, Boxes, ShoppingBag, ShieldAlert,
  ClipboardList, CheckCircle2, AlertTriangle
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface MerchantInvStats {
  availableInv: number;
  pendingInv: number;
  totalExposure: number;
  avgPrice: number;
  businessPricePct: number;
  lowStockCount: number;
  outOfStockCount: number;
  inactiveCount: number;
  priceViolations: number;
  violationPct: number;
  totalSkus: number;
  activeSkus: number;
  tierPricingSkus: number;
  zeroStockPct: number;
  compliancePct: number;
  fulfillmentSplit: { name: string; value: number }[];
  statusSplit: { name: string; value: number }[];
  scatterData: { price: number; quantity: number; name: string; status: string }[];
  tierData: { name: string; hasTier: boolean; tiers: any[] }[];
  violations: { sku: string; name: string; type: string; price: number; limit: number }[];
}

const COLORS = ['#D946EF', '#F43F5E', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B'];
const LOW_STOCK_THRESHOLD = 10;

const MerchantInventoryAnalytics: React.FC = () => {
  const [selectedProduct, setSelectedProduct] = useState<string>('All Products');
  const [products, setProducts] = useState<{name: string, sku: string, asin: string}[]>([]);
  const [dateRangeMode, setDateRangeMode] = useState<string>('30');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<string>('All Channels');
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<MerchantInvStats | null>(null);
  const [isProductMenuOpen, setIsProductMenuOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  
  const productMenuRef = useRef<HTMLDivElement>(null);

  const getSafeNum = (val: any) => {
    if (val === null || val === undefined) return 0;
    const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const calculateStats = (data: any[]) => {
    let avail = 0;
    let pend = 0;
    let totalPrice = 0;
    let busPriceCount = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let inactive = 0;
    let violations: any[] = [];
    let tierCount = 0;
    let activeCount = 0;

    const fulfillRec: Record<string, number> = {};
    const statusRec: Record<string, number> = {};
    const scatter: any[] = [];
    const tiers: any[] = [];

    data.forEach(item => {
      const q = getSafeNum(item.quantity);
      const p = getSafeNum(item['pending-quantity']);
      const price = getSafeNum(item.price);
      const bPrice = getSafeNum(item['Business Price']);
      const min = getSafeNum(item['minimum-seller-allowed-price']);
      const max = getSafeNum(item['maximum-seller-allowed-price']);
      const mrp = getSafeNum(item['maximum-retail-price']);
      const status = item.status || 'Unknown';
      const name = item['item-name'] || 'Unknown Item';
      const sku = item['seller-sku'];
      const fChannel = item['fulfillment-channel'] || 'Other';

      avail += q;
      pend += p;
      totalPrice += price;
      
      if (bPrice > 0) busPriceCount++;
      if (q > 0 && q < LOW_STOCK_THRESHOLD) lowStock++;
      if (q === 0) outOfStock++;
      if (status !== 'Active') inactive++;
      else activeCount++;

      // Compliance check
      let violationType = '';
      if (min > 0 && price < min) violationType = 'Below Minimum';
      else if (max > 0 && price > max) violationType = 'Above Maximum';
      else if (mrp > 0 && price > mrp) violationType = 'Above MRP';

      if (violationType) {
        violations.push({ sku, name, type: violationType, price, limit: violationType === 'Below Minimum' ? min : (violationType === 'Above MRP' ? mrp : max) });
      }

      fulfillRec[fChannel] = (fulfillRec[fChannel] || 0) + 1;
      statusRec[status] = (statusRec[status] || 0) + 1;

      scatter.push({ price, quantity: q + p, name, status });

      // Tier check
      let hasTier = false;
      const productTiers = [];
      for(let i=1; i<=5; i++) {
        const lb = getSafeNum(item[`Quantity Lower Bound ${i}`]);
        if (lb > 0) {
          hasTier = true;
          productTiers.push({ qty: lb, price: getSafeNum(item[`Quantity Price ${i}`]) });
        }
      }
      if (hasTier) {
        tierCount++;
        if (selectedProduct !== 'All Products') tiers.push({ name, hasTier, tiers: productTiers });
      }
    });

    const total = data.length;
    return {
      availableInv: avail,
      pendingInv: pend,
      totalExposure: avail + pend,
      avgPrice: total > 0 ? totalPrice / total : 0,
      businessPricePct: total > 0 ? (busPriceCount / total) * 100 : 0,
      lowStockCount: lowStock,
      outOfStockCount: outOfStock,
      inactiveCount: inactive,
      priceViolations: violations.length,
      violationPct: total > 0 ? (violations.length / total) * 100 : 0,
      totalSkus: total,
      activeSkus: activeCount,
      tierPricingSkus: tierCount,
      zeroStockPct: total > 0 ? (outOfStock / total) * 100 : 0,
      compliancePct: total > 0 ? ((total - violations.length) / total) * 100 : 0,
      fulfillmentSplit: Object.entries(fulfillRec).map(([name, value]) => ({ name, value })),
      statusSplit: Object.entries(statusRec).map(([name, value]) => ({ name, value })),
      scatterData: scatter.slice(0, 150),
      tierData: tiers,
      violations: violations.slice(0, 5)
    };
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (products.length === 0) {
        const { data: pData } = await (supabase as any).from('Price').select('item-name, seller-sku, asin1').limit(1500);
        if (pData) {
          const unique = Array.from(new Set(pData.map((p: any) => JSON.stringify({ name: p['item-name'], sku: p['seller-sku'], asin: p['asin1'] }))))
            .map(s => JSON.parse(s as string));
          setProducts(unique.sort((a:any, b:any) => a.name?.localeCompare(b.name)));
        }
      }

      let start = new Date();
      const days = parseInt(dateRangeMode) || 30;
      start.setDate(start.getDate() - days);

      let builder = (supabase as any).from('Price').select('*')
        .gte('open-date', start.toISOString().split('T')[0]);
      
      if (selectedProduct !== 'All Products') {
        const prod = products.find(p => p.name === selectedProduct);
        if (prod) builder = builder.eq('seller-sku', prod.sku);
      }

      if (fulfillmentFilter !== 'All Channels') {
        builder = builder.eq('fulfillment-channel', fulfillmentFilter);
      }

      const { data } = await builder;
      setStats(calculateStats(data || []));
    } catch (err) {
      console.error("Merchant Inventory BI Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [selectedProduct, dateRangeMode, fulfillmentFilter, products.length > 0]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (productMenuRef.current && !productMenuRef.current.contains(e.target as Node)) setIsProductMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (loading && !stats) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center py-20">
        <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
        <p className="mt-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Auditing Inventory Readiness...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-brand-primary rounded-full" />
            <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Asset Availability Node</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">Merchant Inventory</h1>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative" ref={productMenuRef}>
            <button 
              onClick={() => setIsProductMenuOpen(!isProductMenuOpen)}
              className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 flex items-center gap-3 hover:border-brand-primary/20 transition-all min-w-[240px]"
            >
              <Package size={16} className="text-brand-primary" />
              <span className="truncate max-w-[180px] text-left">{selectedProduct}</span>
              <ChevronDown size={14} className="ml-auto text-slate-400" />
            </button>
            {isProductMenuOpen && (
              <div className="absolute top-full left-0 mt-3 w-80 bg-white border border-slate-100 rounded-[1.5rem] shadow-2xl z-[100] overflow-hidden">
                <div className="p-4 border-b border-slate-50 relative">
                  <Search className="absolute left-7 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                  <input 
                    type="text" placeholder="Search by name/SKU..." value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border-none rounded-xl text-xs outline-none"
                    autoFocus
                  />
                </div>
                <div className="max-h-60 overflow-y-auto p-1">
                  <button onClick={() => { setSelectedProduct('All Products'); setIsProductMenuOpen(false); }} className="w-full text-left px-5 py-3 text-xs font-black uppercase text-brand-primary hover:bg-fuchsia-50 rounded-xl transition-colors">All Products</button>
                  {products.filter(p => p.name?.toLowerCase().includes(productSearch.toLowerCase()) || p.sku?.toLowerCase().includes(productSearch.toLowerCase())).map(p => (
                    <button key={p.sku} onClick={() => { setSelectedProduct(p.name); setIsProductMenuOpen(false); }} className="w-full text-left px-5 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded-xl truncate transition-colors">{p.name}</button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <select 
            value={fulfillmentFilter} 
            onChange={(e) => setFulfillmentFilter(e.target.value)}
            className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 outline-none hover:border-brand-primary/20 transition-all"
          >
            <option>All Channels</option>
            <option>FBA</option>
            <option>DEFAULT</option>
          </select>

          <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
             {['7', '30', '90'].map(opt => (
               <button key={opt} onClick={() => setDateRangeMode(opt)} className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRangeMode === opt ? 'brand-gradient text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>{opt}D</button>
             ))}
          </div>

          <button onClick={fetchData} className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-xl hover:bg-fuchsia-600 transition-all">
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-2px] transition-all">
          <div className="p-3 bg-fuchsia-50 text-brand-primary w-fit rounded-2xl mb-4"><Boxes size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Available Units</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{stats?.availableInv.toLocaleString()}</h3>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-2px] transition-all">
          <div className="p-3 bg-fuchsia-50 text-brand-primary w-fit rounded-2xl mb-4"><Activity size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Pending Units</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{stats?.pendingInv.toLocaleString()}</h3>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-2px] transition-all">
          <div className="p-3 bg-fuchsia-50 text-brand-primary w-fit rounded-2xl mb-4"><DollarSign size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Avg Product Price</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">₹{stats?.avgPrice.toFixed(0)}</h3>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft group hover:translate-y-[-2px] transition-all">
          <div className="p-3 bg-fuchsia-50 text-brand-primary w-fit rounded-2xl mb-4"><ShieldCheck size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Price Compliance</p>
          <h3 className="text-3xl font-display font-black text-slate-900 tracking-tighter">{stats?.compliancePct.toFixed(1)}%</h3>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-[2rem] border border-rose-100 shadow-soft flex items-center gap-4">
           <div className="p-3 bg-rose-50 text-rose-500 rounded-2xl"><AlertTriangle size={20}/></div>
           <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Out of Stock</p>
              <h4 className="text-2xl font-black text-rose-600 tracking-tighter">{stats?.outOfStockCount} SKUs</h4>
           </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-amber-100 shadow-soft flex items-center gap-4">
           <div className="p-3 bg-amber-50 text-amber-500 rounded-2xl"><Info size={20}/></div>
           <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Low Stock Alert</p>
              <h4 className="text-2xl font-black text-amber-600 tracking-tighter">{stats?.lowStockCount} SKUs</h4>
           </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-soft flex items-center gap-4">
           <div className="p-3 bg-slate-50 text-slate-400 rounded-2xl"><ShieldAlert size={20}/></div>
           <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pricing Issues</p>
              <h4 className="text-2xl font-black text-rose-600 tracking-tighter">{stats?.priceViolations} SKUs</h4>
           </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-fuchsia-100 shadow-soft flex items-center gap-4">
           <div className="p-3 bg-fuchsia-50 text-fuchsia-500 rounded-2xl"><CheckCircle2 size={20}/></div>
           <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Business Price Coverage</p>
              <h4 className="text-2xl font-black text-fuchsia-600 tracking-tighter">{stats?.businessPricePct.toFixed(0)}%</h4>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Inventory vs Price Density</h3>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-3 py-1 bg-slate-50 rounded-full">Stock/Price Node Map</span>
          </div>
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis type="number" dataKey="price" name="Price" unit="₹" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <YAxis type="number" dataKey="quantity" name="Total Units" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <ZAxis type="number" range={[50, 400]} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Scatter name="Assets" data={stats?.scatterData} fill="#D946EF" fillOpacity={0.6} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft flex flex-col">
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8">Node Distribution</h3>
          <div className="flex-1 min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats?.statusSplit} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" nameKey="name">
                  {stats?.statusSplit.map((e, i) => <Cell key={i} fill={e.name === 'Active' ? '#10B981' : COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-8 p-6 bg-slate-900 rounded-3xl text-white">
             <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Active Catalog Share</p>
             <div className="flex items-baseline gap-2">
                <h4 className="text-4xl font-black text-brand-primary tracking-tighter">
                  {stats?.totalSkus ? ((stats.activeSkus / stats.totalSkus) * 100).toFixed(1) : 0}%
                </h4>
             </div>
             <p className="text-[9px] text-slate-400 font-bold mt-2 uppercase">Operational Readiness Ratio</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MerchantInventoryAnalytics;
