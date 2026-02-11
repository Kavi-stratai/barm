
import React, { useState, useEffect, useRef } from 'react';
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart, Pie, Cell, Legend, LineChart, Line, ComposedChart
} from 'recharts';
import { 
  TrendingUp, TrendingDown, Search, Activity, MousePointer2, 
  Eye, Percent, DollarSign, Target, ChevronDown, RefreshCw, 
  Loader2, Sparkles, Filter, Briefcase, Zap, Info, ArrowRight,
  ShieldCheck, ShieldAlert, AlertCircle, ShoppingBag, PlusCircle, MinusCircle,
  Lightbulb, Layers, Flag
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface SearchStats {
  totalSpend: number;
  totalSales: number;
  roas: number;
  acos: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  totalTerms: number;
  profitablePct: number;
  wastePct: number;
  topTerm: { term: string; cvr: number };
  matchTypeData: { name: string; spend: number; sales: number; roas: number; acos: number }[];
  winners: any[];
  testers: any[];
  wasters: any[];
  optimizationInsights: { type: 'exact' | 'negative' | 'bid'; term: string; reason: string; metrics: string }[];
  attributionData: { name: string; overall: number; clickOnly: number }[];
  funnelData: { step: string; value: number; fill: string }[];
}

const COLORS = ['#10B981', '#F59E0B', '#F43F5E', '#8B5CF6', '#3B82F6', '#D946EF', '#64748B'];

const SearchTermAnalytics: React.FC = () => {
  const [dateRangeMode, setDateRangeMode] = useState<string>('30');
  const [selectedPortfolio, setSelectedPortfolio] = useState<string>('All Portfolios');
  const [selectedCampaign, setSelectedCampaign] = useState<string>('All Campaigns');
  const [selectedMatchType, setSelectedMatchType] = useState<string>('All Types');
  
  const [portfolios, setPortfolios] = useState<string[]>([]);
  const [campaigns, setCampaigns] = useState<string[]>([]);
  const [matchTypes, setMatchTypes] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<SearchStats | null>(null);
  const [prevStats, setPrevStats] = useState<SearchStats | null>(null);

  const getSafeNum = (val: any) => {
    if (val === null || val === undefined) return 0;
    const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const calculateStats = (data: any[]) => {
    let spend = 0, sales = 0, impressions = 0, clicks = 0, orders = 0, units = 0;
    let salesClick = 0;

    const termRec: Record<string, any> = {};
    const matchRec: Record<string, any> = {};
    const termSet = new Set();

    data.forEach(item => {
      const s = getSafeNum(item.Spend);
      const rev = getSafeNum(item['14 Day Total Sales (₹)']);
      const revC = getSafeNum(item['14 Day Total Sales – (Click)']);
      const imp = getSafeNum(item.Impressions);
      const clk = getSafeNum(item.Clicks);
      const ord = getSafeNum(item['14 Day Total Orders (#)']);
      const uni = getSafeNum(item['14 Day Total Units (#)']);
      
      spend += s;
      sales += rev;
      salesClick += revC;
      impressions += imp;
      clicks += clk;
      orders += ord;
      units += uni;

      const term = item['Customer Search Term'] || 'Unknown';
      const match = item['Match Type'] || 'Other';
      termSet.add(term);

      if (!termRec[term]) termRec[term] = { spend: 0, sales: 0, orders: 0, clicks: 0, impressions: 0 };
      termRec[term].spend += s;
      termRec[term].sales += rev;
      termRec[term].orders += ord;
      termRec[term].clicks += clk;
      termRec[term].impressions += imp;

      if (!matchRec[match]) matchRec[match] = { spend: 0, sales: 0 };
      matchRec[match].spend += s;
      matchRec[match].sales += rev;
    });

    const terms = Object.entries(termRec).map(([term, v]) => ({
      term,
      spend: v.spend,
      sales: v.sales,
      orders: v.orders,
      roas: v.spend > 0 ? v.sales / v.spend : 0,
      acos: v.sales > 0 ? (v.spend / v.sales) * 100 : 0,
      cvr: v.clicks > 0 ? (v.orders / v.clicks) * 100 : 0,
      clicks: v.clicks
    }));

    const winners = terms.filter(t => t.orders > 0 && t.roas > 4).sort((a,b) => b.sales - a.sales);
    const testers = terms.filter(t => t.clicks > 0 && t.orders === 0 && t.spend < 200).sort((a,b) => b.spend - a.spend);
    const wasters = terms.filter(t => t.spend > 200 && t.orders === 0).sort((a,b) => b.spend - a.spend);

    const insights: any[] = [];
    winners.slice(0, 5).forEach(w => {
      insights.push({ type: 'exact', term: w.term, reason: 'High conversion detected', metrics: `${w.orders} Orders | ${w.roas.toFixed(1)}x ROAS` });
    });
    wasters.slice(0, 5).forEach(wa => {
      insights.push({ type: 'negative', term: wa.term, reason: 'High waste threshold breached', metrics: `₹${wa.spend.toFixed(0)} Spent | 0 Orders` });
    });

    const matchTypeData = Object.entries(matchRec).map(([name, v]) => ({
      name,
      spend: v.spend,
      sales: v.sales,
      roas: v.spend > 0 ? v.sales / v.spend : 0,
      acos: v.sales > 0 ? (v.spend / v.sales) * 100 : 0
    })).sort((a, b) => b.spend - a.spend);

    return {
      totalSpend: spend,
      totalSales: sales,
      roas: spend > 0 ? sales / spend : 0,
      acos: sales > 0 ? (spend / sales) * 100 : 0,
      impressions,
      clicks,
      ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
      cpc: clicks > 0 ? spend / clicks : 0,
      totalTerms: termSet.size,
      profitablePct: terms.length > 0 ? winners.length / terms.length * 100 : 0,
      wastePct: spend > 0 ? wasters.reduce((acc, curr) => acc + curr.spend, 0) / spend * 100 : 0,
      topTerm: terms.length > 0 ? terms.reduce((prev, curr) => (prev.cvr > curr.cvr) ? prev : curr) : { term: 'N/A', cvr: 0 },
      matchTypeData,
      winners: winners.slice(0, 10),
      testers: testers.slice(0, 10),
      wasters: wasters.slice(0, 10),
      optimizationInsights: insights,
      attributionData: [
        { name: 'ROAS', overall: spend > 0 ? sales / spend : 0, clickOnly: spend > 0 ? salesClick / spend : 0 },
        { name: 'ACOS (%)', overall: sales > 0 ? (spend / sales) * 100 : 0, clickOnly: salesClick > 0 ? (spend / salesClick) * 100 : 0 }
      ],
      funnelData: [
        { step: 'Impressions', value: impressions, fill: '#CBD5E1' },
        { step: 'Clicks', value: clicks, fill: '#8B5CF6' },
        { step: 'Orders', value: orders, fill: '#D946EF' },
        { step: 'Units', value: units, fill: '#10B981' }
      ]
    };
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (portfolios.length === 0) {
        const { data: filterMeta } = await (supabase as any).from('Campaign searchterm report').select('Portfolio name, Campaign Name, Match Type').limit(2000);
        if (filterMeta) {
          // Fix: explicitly cast result to string[] to resolve 'unknown[]' type mismatch error
          setPortfolios(Array.from(new Set(filterMeta.map((p:any) => p['Portfolio name']).filter(Boolean))).sort() as string[]);
          setCampaigns(Array.from(new Set(filterMeta.map((p:any) => p['Campaign Name']).filter(Boolean))).sort() as string[]);
          setMatchTypes(Array.from(new Set(filterMeta.map((p:any) => p['Match Type']).filter(Boolean))).sort() as string[]);
        }
      }

      let curEnd = new Date();
      let days = parseInt(dateRangeMode) || 30;
      let curStart = new Date(); curStart.setDate(curEnd.getDate() - days);
      let prevEnd = new Date(curStart); prevEnd.setDate(prevEnd.getDate() - 1);
      let prevStart = new Date(prevEnd); prevStart.setDate(prevStart.getDate() - days);

      const query = (start: Date, end: Date) => {
        let q = (supabase as any).from('Campaign searchterm report').select('*')
          .gte('Date', start.toISOString().split('T')[0])
          .lte('Date', end.toISOString().split('T')[0]);
        if (selectedPortfolio !== 'All Portfolios') q = q.eq('Portfolio name', selectedPortfolio);
        if (selectedCampaign !== 'All Campaigns') q = q.eq('Campaign Name', selectedCampaign);
        if (selectedMatchType !== 'All Types') q = q.eq('Match Type', selectedMatchType);
        return q;
      };

      const [{ data: curData }, { data: prevData }] = await Promise.all([
        query(curStart, curEnd),
        query(prevStart, prevEnd)
      ]);

      setStats(calculateStats(curData || []));
      setPrevStats(calculateStats(prevData || []));
    } catch (err) {
      console.error("Search Term Analytics Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [dateRangeMode, selectedPortfolio, selectedCampaign, selectedMatchType, portfolios.length > 0]);

  const getDelta = (curr: number, prev: number) => (prev === 0 ? 0 : ((curr - prev) / prev) * 100);

  const renderMetricCard = (label: string, value: string, icon: React.ReactNode, curr: number, prev: number, isCurrency = false, invert = false) => {
    const delta = getDelta(curr, prev);
    const isWorsening = invert ? delta > 0 : delta < 0;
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
        <p className="mt-3 text-[9px] font-black text-slate-300 uppercase tracking-widest">Previous: {isCurrency ? '₹' : ''}{prev.toLocaleString(undefined, { maximumFractionDigits: 1 })}</p>
      </div>
    );
  };

  if (loading && !stats) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center">
        <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
        <p className="mt-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Mapping Search Intent...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1600px] mx-auto w-full">
      {/* Header & Advanced Filters */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-brand-primary rounded-full" />
            <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Search Intelligence Protocol</span>
          </div>
          <h1 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase">Search Terms BI</h1>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
             {['7', '30', '90'].map(opt => (
               <button key={opt} onClick={() => setDateRangeMode(opt)} className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRangeMode === opt ? 'brand-gradient text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>{opt}D</button>
             ))}
          </div>

          <select 
            value={selectedPortfolio} 
            onChange={(e) => setSelectedPortfolio(e.target.value)}
            className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 outline-none hover:border-brand-primary/20 transition-all min-w-[160px]"
          >
            <option>All Portfolios</option>
            {portfolios.map(p => <option key={p}>{p}</option>)}
          </select>

          <select 
            value={selectedMatchType} 
            onChange={(e) => setSelectedMatchType(e.target.value)}
            className="px-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm text-xs font-bold text-slate-700 outline-none hover:border-brand-primary/20 transition-all min-w-[140px]"
          >
            <option>All Types</option>
            {matchTypes.map(m => <option key={m}>{m}</option>)}
          </select>

          <button onClick={fetchData} className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-xl hover:bg-fuchsia-600 transition-all">
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {renderMetricCard('Total Ad Spend', `₹${stats?.totalSpend.toLocaleString(undefined, {maximumFractionDigits:0})}`, <DollarSign size={20}/>, stats?.totalSpend || 0, prevStats?.totalSpend || 0, true, true)}
        {renderMetricCard('14-Day Sales', `₹${stats?.totalSales.toLocaleString(undefined, {maximumFractionDigits:0})}`, <Target size={20}/>, stats?.totalSales || 0, prevStats?.totalSales || 0, true, false)}
        {renderMetricCard('Net ROAS', `${stats?.roas.toFixed(2)}x`, <Activity size={20}/>, stats?.roas || 0, prevStats?.roas || 0, false, false)}
        {renderMetricCard('Overall ACOS', `${stats?.acos.toFixed(1)}%`, <Percent size={20}/>, stats?.acos || 0, prevStats?.acos || 0, false, true)}
      </div>

      {/* Traffic KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {renderMetricCard('Impressions', stats?.impressions.toLocaleString() || '0', <Eye size={20}/>, stats?.impressions || 0, prevStats?.impressions || 0)}
        {renderMetricCard('Total Clicks', stats?.clicks.toLocaleString() || '0', <MousePointer2 size={20}/>, stats?.clicks || 0, prevStats?.clicks || 0)}
        {renderMetricCard('Avg CTR', `${stats?.ctr.toFixed(2)}%`, <Layers size={20}/>, stats?.ctr || 0, prevStats?.ctr || 0)}
        {renderMetricCard('Avg CPC', `₹${stats?.cpc.toFixed(1)}`, <DollarSign size={20}/>, stats?.cpc || 0, prevStats?.cpc || 0, true, true)}
      </div>

      {/* Classification Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-emerald-100 shadow-soft">
           <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl"><ShieldCheck size={20}/></div>
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Winning Terms</h3>
           </div>
           <div className="space-y-4">
              {stats?.winners.slice(0, 4).map((t, i) => (
                <div key={i} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl">
                   <div className="overflow-hidden pr-4"><p className="text-xs font-bold text-slate-700 truncate">{t.term}</p><p className="text-[9px] font-black text-emerald-600 uppercase">{t.orders} Orders</p></div>
                   <div className="text-right shrink-0"><p className="text-xs font-black text-slate-900">₹{t.sales.toFixed(0)}</p><p className="text-[8px] font-black text-slate-400 uppercase">Sales</p></div>
                </div>
              ))}
              {stats?.winners.length === 0 && <p className="text-xs text-slate-400 italic">No winners identified.</p>}
           </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-amber-100 shadow-soft">
           <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-amber-50 text-amber-600 rounded-xl"><Activity size={20}/></div>
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Testing Terms</h3>
           </div>
           <div className="space-y-4">
              {stats?.testers.slice(0, 4).map((t, i) => (
                <div key={i} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl">
                   <div className="overflow-hidden pr-4"><p className="text-xs font-bold text-slate-700 truncate">{t.term}</p><p className="text-[9px] font-black text-amber-600 uppercase">{t.clicks} Clicks</p></div>
                   <div className="text-right shrink-0"><p className="text-xs font-black text-slate-900">₹{t.spend.toFixed(0)}</p><p className="text-[8px] font-black text-slate-400 uppercase">Spend</p></div>
                </div>
              ))}
           </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-rose-100 shadow-soft">
           <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-rose-50 text-rose-600 rounded-xl"><ShieldAlert size={20}/></div>
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Wasting Spend</h3>
           </div>
           <div className="space-y-4">
              {stats?.wasters.slice(0, 4).map((t, i) => (
                <div key={i} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-rose-50">
                   <div className="overflow-hidden pr-4"><p className="text-xs font-bold text-slate-700 truncate">{t.term}</p><p className="text-[9px] font-black text-rose-600 uppercase">0 Sales Recorded</p></div>
                   <div className="text-right shrink-0"><p className="text-xs font-black text-rose-600">₹{t.spend.toFixed(0)}</p><p className="text-[8px] font-black text-slate-400 uppercase">Spent</p></div>
                </div>
              ))}
           </div>
        </div>
      </div>

      {/* Analytics Visualization Area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-8 flex items-center gap-2">
            <Layers className="text-brand-primary" size={20} /> Match Type Performance
          </h3>
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={stats?.matchTypeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 800, fill: '#64748B' }} />
                <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} />
                <Tooltip />
                <Bar yAxisId="left" dataKey="spend" fill="#D946EF" radius={[8, 8, 0, 0]} barSize={40} name="Spend" />
                <Line yAxisId="right" type="monotone" dataKey="roas" stroke="#10B981" strokeWidth={3} dot={{ r: 4, fill: '#10B981' }} name="ROAS" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white">
          <h3 className="text-xl font-black uppercase tracking-tight mb-10">Search Term Funnel Efficiency</h3>
          <div className="space-y-8">
             {stats?.funnelData.map((f, i) => {
               const max = stats.funnelData[0].value;
               const width = (f.value / max) * 100;
               return (
                 <div key={i} className="space-y-2">
                    <div className="flex justify-between items-baseline">
                       <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{f.step}</span>
                       <span className="text-xl font-black">{f.value.toLocaleString()}</span>
                    </div>
                    <div className="h-3 w-full bg-white/5 rounded-full overflow-hidden shadow-inner">
                       <div className="h-full transition-all duration-1000 shadow-lg" style={{ width: `${width}%`, backgroundColor: f.fill }} />
                    </div>
                 </div>
               );
             })}
          </div>
        </div>
      </div>

      {/* Attribution & Suggestions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Post-Click Attribution Comparison</h3>
            <Info size={18} className="text-slate-300" />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.attributionData} barGap={10}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 800 }} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip />
                <Legend iconType="circle" />
                <Bar dataKey="overall" fill="#D946EF" name="Total (Click+View)" radius={[6,6,0,0]} />
                <Bar dataKey="clickOnly" fill="#8B5CF6" name="Click-Only" radius={[6,6,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-4 text-[10px] text-slate-400 font-bold uppercase text-center italic">Measures conversion lift beyond immediate click-through.</p>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft">
          <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-8 flex items-center gap-2">
            <Lightbulb className="text-brand-primary" size={20} /> Optimization Ledger
          </h3>
          <div className="space-y-4">
             {stats?.optimizationInsights.map((insight, i) => (
               <div key={i} className={`p-5 rounded-2xl flex items-start gap-4 border transition-all hover:translate-x-1 ${insight.type === 'exact' ? 'bg-emerald-50/30 border-emerald-100' : 'bg-rose-50/30 border-rose-100'}`}>
                  <div className={`p-2 rounded-xl shrink-0 ${insight.type === 'exact' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                     {insight.type === 'exact' ? <PlusCircle size={20}/> : <MinusCircle size={20}/>}
                  </div>
                  <div className="overflow-hidden flex-1">
                     <p className="text-[10px] font-black uppercase text-slate-400 mb-1">{insight.type === 'exact' ? 'Promote to Exact' : 'Add to Negative'}</p>
                     <h4 className="text-sm font-black text-slate-800 truncate mb-1 uppercase tracking-tight">{insight.term}</h4>
                     <p className="text-[9px] font-bold text-slate-500 mb-2 leading-relaxed">{insight.reason}</p>
                     <span className="px-2 py-0.5 bg-white border border-slate-100 rounded-lg text-[8px] font-black text-slate-600 uppercase tracking-widest">{insight.metrics}</span>
                  </div>
                  <button className="p-2 hover:bg-white rounded-lg text-slate-400 hover:text-slate-900 transition-colors"><ArrowRight size={18}/></button>
               </div>
             ))}
             {stats?.optimizationInsights.length === 0 && <p className="text-xs text-slate-400 italic">No optimization nodes detected for current filter pool.</p>}
          </div>
        </div>
      </div>

      {/* Global Analytics Footer */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
         <div className="p-8 bg-slate-900 rounded-[2.5rem] text-white flex items-center justify-between shadow-xl">
            <div>
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Unique Customer Queries</p>
               <h4 className="text-3xl font-black tracking-tighter">{stats?.totalTerms}</h4>
            </div>
            <Zap className="text-yellow-400" size={32} />
         </div>
         <div className="p-8 bg-slate-900 rounded-[2.5rem] text-white flex items-center justify-between shadow-xl">
            <div>
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Profitable Terms</p>
               <h4 className="text-3xl font-black tracking-tighter text-emerald-400">{stats?.profitablePct.toFixed(0)}%</h4>
            </div>
            <ShieldCheck size={32} className="text-emerald-500" />
         </div>
         <div className="p-8 bg-slate-900 rounded-[2.5rem] text-white flex items-center justify-between shadow-xl">
            <div>
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Wasted Spend Share</p>
               <h4 className="text-3xl font-black tracking-tighter text-rose-500">{stats?.wastePct.toFixed(1)}%</h4>
            </div>
            <AlertCircle size={32} className="text-rose-500" />
         </div>
         <div className="p-8 brand-gradient rounded-[2.5rem] text-white flex items-center justify-between shadow-xl">
            <div>
               <p className="text-[10px] font-black text-white/60 uppercase tracking-widest mb-1">Top Converting Term</p>
               <h4 className="text-sm font-black truncate max-w-[120px] uppercase">{stats?.topTerm.term}</h4>
               <p className="text-xs font-black mt-1 opacity-80">{stats?.topTerm.cvr.toFixed(1)}% CVR</p>
            </div>
            <Flag size={32} className="text-white" />
         </div>
      </div>
    </div>
  );
};

export default SearchTermAnalytics;
