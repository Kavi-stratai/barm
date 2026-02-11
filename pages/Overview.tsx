
import React, { useEffect, useState } from 'react';
import KPICard from '../components/KPICard';
import { Sparkles, AlertTriangle, Zap, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { KPI } from '../types';

const Overview: React.FC = () => {
  const [kpis, setKpis] = useState<KPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const safeParse = (val: any) => {
    if (val === null || val === undefined || val === '') return 0;
    const clean = String(val).replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const fetchRealData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordersRes, returnsRes, adsRes] = await Promise.all([
        supabase.from('amazon_orders').select('item-price, quantity'),
        supabase.from('amazon_returns').select('*', { count: 'exact' }),
        supabase.from('amazon_spend').select('Spend, "7 Day Total Sales"')
      ]);

      const orders = ordersRes.data || [];
      const totalOrders = orders.length;
      const totalRev = orders.reduce((acc, curr) => acc + (safeParse(curr['item-price']) * safeParse(curr.quantity)), 0);
      const returnCount = returnsRes.count || 0;
      
      const ads = adsRes.data || [];
      const totalAdSpend = ads.reduce((acc, curr) => acc + safeParse(curr['Spend']), 0);
      const totalAdSales = ads.reduce((acc, curr) => acc + safeParse(curr['7 Day Total Sales']), 0);

      setKpis([
        { label: 'Total Revenue', value: totalRev.toLocaleString(undefined, { maximumFractionDigits: 0 }), trend: 0, trendLabel: 'Live Sync', isCurrency: true },
        { label: 'Total Orders', value: totalOrders.toLocaleString(), trend: 0, trendLabel: 'Live Sync', isCurrency: false },
        { label: 'Return Volume', value: returnCount.toLocaleString(), trend: 0, trendLabel: 'Total items', isCurrency: false },
        { label: 'Ad Performance', value: totalAdSpend > 0 ? (totalAdSales/totalAdSpend).toFixed(2) + 'x' : '0x', trend: 0, trendLabel: 'Net ROAS', isCurrency: false },
      ]);

    } catch (err: any) {
      setError(`Notice: Schema check required. Use the SQL script provided to set up your tables.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRealData(); }, []);

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-40">
      <Loader2 size={40} className="text-brand-primary animate-spin mb-4" />
      <p className="text-[10px] font-black uppercase text-slate-400 tracking-[0.2em]">Aggregating Intelligence Nodes...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-12">
      {error && (
        <div className="bg-amber-50 border border-amber-100 rounded-[1.5rem] p-6 flex items-start gap-4">
          <AlertTriangle className="h-6 w-6 text-amber-500" />
          <div className="flex-1">
            <h4 className="text-sm font-black text-amber-800 uppercase tracking-tight">Database Connectivity Note</h4>
            <p className="text-xs text-amber-600 mt-1 leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1 px-1">
        <div className="flex items-center gap-2">
           <div className="w-8 h-1 bg-brand-primary rounded-full" />
           <span className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Live Operation Overview</span>
        </div>
        <h2 className="text-4xl font-display font-extrabold text-slate-900 tracking-tight">B-Arm Command</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {kpis.map((kpi, index) => (
          <KPICard key={index} data={kpi} />
        ))}
      </div>

      <div className="p-12 bg-slate-900 rounded-[2.5rem] text-center">
         <Zap size={40} className="text-brand-primary mx-auto mb-6 animate-pulse" />
         <h3 className="text-2xl font-display font-black text-white uppercase tracking-tighter">System Nominal</h3>
         <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-2">All data nodes are mapped to the new Amazon Schema.</p>
      </div>
    </div>
  );
};

export default Overview;
