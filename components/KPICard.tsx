
import React from 'react';
import { TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';
import { KPI } from '../types';

interface KPICardProps {
  data: KPI;
}

const KPICard: React.FC<KPICardProps> = ({ data }) => {
  const isPositive = data.trend > 0;
  const isNeutral = data.trend === 0;

  const TrendIcon = isPositive ? TrendingUp : (isNeutral ? Minus : TrendingDown);
  
  const isBadTrend = (data.label.toLowerCase().includes('return') || data.label.toLowerCase().includes('acos')) && isPositive;
  
  const trendColor = isBadTrend ? 'text-medical-red' : (isPositive ? 'text-emerald-600' : 'text-medical-red');
  const bgColor = isBadTrend ? 'bg-red-50' : (isPositive ? 'bg-emerald-50' : 'bg-red-50');
  const borderColor = isBadTrend ? 'border-red-100' : (isPositive ? 'border-emerald-100' : 'border-red-100');

  const getCalculationDetails = (label: string) => {
    const l = label.toLowerCase();
    if (l.includes('revenue')) {
      return "Calculated as: SUM([item-price] * [quantity]) - [item-promotion-discount] - [ship-promotion-discount] + [shipping-price] + [gift-wrap-price]. Sourced from 'Orders' table.";
    }
    if (l.includes('total orders')) {
      return "Calculated as: COUNT(unique [amazon-order-id]). Sourced from 'Orders' table.";
    }
    if (l.includes('return rate')) {
      return "Calculated as: COUNT(Returns) / COUNT(Orders). Derived from comparing the 'Returns' and 'Orders' tables.";
    }
    if (l.includes('acos')) {
      return "Calculated as: [Spend] / [7 Day Total Sales (₹)]. Sourced from 'Ad spend' table.";
    }
    return "Aggregated business intelligence sourced from production database nodes.";
  };

  return (
    <div className="bg-white rounded-3xl p-6 shadow-soft border border-slate-100/60 card-hover group relative overflow-hidden">
      {/* Background decoration */}
      <div className={`absolute -right-4 -top-4 w-24 h-24 rounded-full opacity-[0.03] transition-transform duration-700 group-hover:scale-150 ${isPositive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
      
      <div className="flex justify-between items-start mb-6 relative z-10">
        <div>
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-1">{data.label}</p>
           <div className="flex items-center gap-1.5 group/info relative">
              <h3 className="text-[11px] font-bold text-slate-600">Performance Index</h3>
              <div className="relative">
                <Info className="w-3.5 h-3.5 text-slate-300 cursor-help hover:text-brand-primary transition-colors" />
                <div className="absolute bottom-full left-0 mb-3 w-64 p-3 bg-slate-900 text-white text-[10px] font-bold rounded-2xl opacity-0 pointer-events-none group-hover/info:opacity-100 transition-all z-50 shadow-2xl border border-white/10 leading-relaxed">
                  <div className="mb-1 text-brand-primary uppercase tracking-tighter">Calculation Node Info:</div>
                  {getCalculationDetails(data.label)}
                  <div className="absolute top-full left-2 border-8 border-transparent border-t-slate-900" />
                </div>
              </div>
           </div>
        </div>
        <div className={`flex items-center px-2.5 py-1 rounded-xl text-[10px] font-bold border ${bgColor} ${trendColor} ${borderColor} shadow-sm`}>
          <TrendIcon className="w-3 h-3 mr-1" />
          {Math.abs(data.trend)}%
        </div>
      </div>

      <div className="flex items-baseline relative z-10">
        {data.isCurrency && <span className="text-2xl font-bold text-slate-300 mr-1.5 font-display">₹</span>}
        <h2 className="text-4xl font-extrabold text-slate-900 tracking-tighter font-display leading-tight">{data.value}</h2>
      </div>

      <div className="mt-5 flex items-center justify-between relative z-10">
        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
          {data.trendLabel}
        </p>
        <div className="flex gap-0.5">
           {[1, 2, 3, 4, 5].map((i) => (
             <div key={i} className={`h-1 w-3 rounded-full ${i <= 3 ? (isPositive ? 'bg-emerald-400' : 'bg-rose-400') : 'bg-slate-100'}`} />
           ))}
        </div>
      </div>
    </div>
  );
};

export default KPICard;
