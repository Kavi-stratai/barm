
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Upload as UploadIcon, FileText, Check, AlertCircle, RefreshCw, 
  ChevronDown, Database, Send, History, 
  Globe, Search, Cpu, Zap, Loader2,
  Link as LinkIcon, Globe2, AlertTriangle, ShieldCheck, XCircle,
  Eye, ArrowLeft, Download, Trash2
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const REPORT_TYPES = [
  "amazon_orders",
  "amazon_returns",
  "amazon_fba_returns",
  "amazon_spend",
  "amazon_spend_brand_ads",
  "brand_ads_master_sheet",
  "master_product_skuid",
  "fk_orders",
  "fk_returns",
  "fk_dailyreport_adspend",
  "fk_fsnreport_adspend",
  "meesho_barm_ord",
  "meesho_mw_ord",
  "meesho_barm_ads",
  "meesho_barm_return_intransit",
  "meesho_barm_return_ofd",
  "meesho_barm_return_delivered",
  "meesho_mw_return_intransit",
  "meesho_mw_return_ofd",
  "meesho_mw_return_delivered"
];

const MEESHO_RETURN_BASE = [
  "S No", "Product Name", "SKU", "Variation", "Meesho PID", "Category", "Qty", 
  "Order Number", "Suborder Number", "Dispatch Date", "Return Created Date", 
  "Type of Return", "Sub Type", "Courier Partner", "AWB Number", 
  "Tracking Link", "Return Price Type", "Return Reason", "Detailed Return Reason"
];

const MEESHO_ORDER_SCHEMA = [
  "Reason for Credit Entry", "Sub Order No", "Order Date", "Customer State", 
  "Product Name", "SKU", "Size", "Quantity", 
  "Supplier Listed Price (Incl. GST + Commission)", 
  "Supplier Discounted Price (Incl GST and Commision)", "Packet Id"
];

const REPORT_SCHEMAS: Record<string, string[]> = {
  "master_product_skuid": [
    "Product name", "SKU ID", "Platforms"
  ],
  "brand_ads_master_sheet": [
    "Campaign Name", "ASIN", "SKU ID"
  ],
  "amazon_spend": [
    "Date", "Portfolio name", "Currency", "Campaign Name", "Ad Group Name", "Country", 
    "Advertised SKU", "Advertised ASIN", "Impressions", "Clicks", "Click-Thru Rate (CTR)", 
    "Cost Per Click (CPC)", "Spend", "7 Day Total Sales", "Total Advertising Cost of Sales (ACOS)", 
    "Total Return on Advertising Spend (ROAS)", "7 Day Total Orders (#)", "7 Day Total Units (#)", 
    "7 Day Conversion Rate", "7 Day Advertised SKU Units (#)", "7 Day Other SKU Units (#)", 
    "7 Day Advertised SKU Sales", "7 Day Other SKU Sales"
  ],
  "amazon_spend_brand_ads": [
    "Date", "Portfolio name", "Currency", "Campaign Name", "Cost type", "Country", 
    "Impressions", "Clicks", "Click-Thru Rate (CTR)", "Cost Per Click (CPC)", "Spend", 
    "Total Advertising Cost of Sales (ACOS)", "Total Return on Advertising Spend (ROAS)", 
    "14 Day Total Sales", "14 Day Total Orders (#)", "14 Day Total Units (#)", 
    "14 Day Conversion Rate", "Viewable Impressions", "Cost per 1,000 viewable impressions (VCPM)", 
    "View-Through Rate (VTR)", "Click-Through Rate for Views (vCTR)", "Video First Quartile Views", 
    "Video Midpoint Views", "Video Third Quartile Views", "Video Complete Views", "Video Unmutes", 
    "5 Second Views", "5 Second View Rate", "14 Day Branded Searches", "14 Day Detail Page Views (DPV)", 
    "14 Day New-to-brand Orders (#)", "14 Day % of Orders New-to-brand", "14 Day New-to-brand Sales", 
    "14 Day % of Sales New-to-brand", "14 Day New-to-brand Units (#)", "14 Day % of Units New-to-brand", 
    "14 Day New-to-brand Order Rate", "Total Advertising Cost of Sales (ACOS) - (Click)", 
    "Total Return on Advertising Spend (ROAS) - (Click)", "14 Day Total Sales - (Click)", 
    "14 Day Total Orders (#) - (Click)", "14 Day Total Units (#) - (Click)", 
    "New-to-brand detail page views", "New-to-brand detail page view click-through conversions", 
    "New-to-brand detail page view rate", "Effective cost per new-to-brand detail page view", 
    "Brand Store page views", "14 Day ATC", "14 Day ATC Clicks", "14 Day ATCR", 
    "Effective cost per Add to Cart (eCPATC)", "Branded Searches click-through conversions", 
    "Branded Searches Rate", "Effective cost per Branded Search", "Long-Term Sales", "Long-Term ROAS"
  ],
  "amazon_orders": [
    "amazon-order-id", "merchant-order-id", "purchase-date", "last-updated-date", "order-status", 
    "fulfillment-channel", "sales-channel", "order-channel", "url", "ship-service-level", 
    "product-name", "sku", "asin", "item-status", "quantity", "currency", "item-price", 
    "item-tax", "shipping-price", "shipping-tax", "gift-wrap-price", "gift-wrap-tax", 
    "item-promotion-discount", "ship-promotion-discount", "ship-city", "ship-state", 
    "ship-postal-code", "ship-country", "promotion-ids", "is-business-order", 
    "purchase-order-number", "price-designation", "fulfilled-by", "is-iba"
  ],
  "amazon_returns": [
    "Order ID", "Order date", "Return request date", "Return request status", "Amazon RMA ID", "Seller RMA ID",
    "Label type", "Label cost", "Currency code", "Return carrier", "Tracking ID", "Label to be paid by",
    "A-to-z claim", "Is prime", "ASIN", "Merchant SKU", "Item Name", "Return quantity", "Return reason",
    "In policy", "Return type", "Resolution", "Invoice number", "Return delivery date", "Order Amount",
    "Order quantity", "SafeT Action reason", "SafeT claim ID", "SafeT claim state", "SafeT claim creation time",
    "SafeT claim reimbursement amount", "Refunded Amount", "Category", "Order Item ID"
  ],
  "amazon_fba_returns": [
    "return-date", "order-id", "sku", "asin", "fnsku", "product-name", "quantity", 
    "fulfillment-center-id", "detailed-disposition", "reason", "license-plate-number", "customer-comments"
  ],
  "fk_orders": [
    "order_item_id", "order_id", "fulfilment_source", "fulfilment_type", "order_date", 
    "order_approval_date", "order_item_status", "sku", "fsn", "product_title", 
    "quantity", "serial_no_imei", "delivery_logistics_partner", "pickup_logistics_partner", 
    "delivery_tracking_id", "forward_logistics_form", "forward_logistics_form_no", 
    "order_cancellation_date", "cancellation_reason", "cancellation_sub_reason", 
    "order_return_approval_date", "return_id", "return_reason", "return_sub_reason", 
    "procurement_dispatch_sla", "dispatch_after_date", "dispatch_by_date", 
    "order_ready_for_dispatch_on_date", "dispatched_date", "dispatch_sla_breached", 
    "seller_pickup_reattempts", "delivery_sla", "deliver_by_date", "order_delivery_date", 
    "delivery_sla_breached", "order_service_completion_date", "service_by_date", 
    "service_completion_sla", "service_sla_breached"
  ],
  "fk_returns": [
    "Location ID", "Order ID", "Order Item ID", "Return ID", "Tracking ID", "Shipment ID", 
    "Replacement Order Item ID", "SKU", "FSN", "Product", "Total Price", "Quantity", 
    "FF Type", "Return Requested Date", "Return Approval Date", "Completed Date", 
    "Out For Delivery Date", "Return Delivery Promise Date", "Picked Up Date", 
    "Shipment Type", "Return Status", "Completion Status", "Return Type", 
    "Return Reason", "Return Sub-reason", "Comments", "Vendor Name", "Location Name"
  ],
  "fk_dailyreport_adspend": [
    "Campaign ID", "Campaign Name", "Date", "Ad Spend", "Views", "Clicks", 
    "Total converted units", "Total Revenue (Rs.)", "ROI"
  ],
  "fk_fsnreport_adspend": [
    "Date", "Campaign ID", "Campaign Name", "AdGroup ID", "AdGroup Name", 
    "Sku Id", "Product Name", "Views", "Clicks", "Direct Units Sold", 
    "Indirect Units Sold", "Total Revenue (Rs.)", "Conversion Rate", "ROI"
  ],
  "meesho_barm_ord": MEESHO_ORDER_SCHEMA,
  "meesho_mw_ord": MEESHO_ORDER_SCHEMA,
  "meesho_barm_ads": [
    "Date", "Campaign name", "Product", "SKU ID", "Spend", "Views", "Clicks", "Orders by ad"
  ],
  "meesho_barm_return_intransit": [...MEESHO_RETURN_BASE, "Expected Delivery Date", "Status", "Attempt"],
  "meesho_barm_return_ofd": [...MEESHO_RETURN_BASE, "Expected Delivery Date", "Status", "Attempt"],
  "meesho_barm_return_delivered": [...MEESHO_RETURN_BASE, "Delivered Date", "Proof of Delivery", "OTP verified at"],
  "meesho_mw_return_intransit": [...MEESHO_RETURN_BASE, "Expected Delivery Date", "Status", "Attempt"],
  "meesho_mw_return_ofd": [...MEESHO_RETURN_BASE, "Expected Delivery Date", "Status", "Attempt"],
  "meesho_mw_return_delivered": [...MEESHO_RETURN_BASE, "Delivered Date", "Proof of Delivery", "OTP verified at"]
};

interface LedgerEntry {
  id: string; 
  label: string; 
  date: string; 
  recordCount: number; 
  status: 'synced' | 'pending' | 'failed' | 'dispatched';
  reportType?: string;
  dataSample?: any[]; 
}

const STORAGE_KEY = 'barm_audit_ledger_persistence_v2';

const UploadPage: React.FC = () => {
  const [dragActive, setDragActive] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [reportType, setReportType] = useState("amazon_orders");
  const [isReportDropdownOpen, setIsReportDropdownOpen] = useState(false);
  const [webhookUrl] = useState('https://n8n.srv1104513.hstgr.cloud/webhook/b-arm');
  const [sessionHistory, setSessionHistory] = useState<LedgerEntry[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [parsedData, setParsedData] = useState<any[]>([]);
  const [status, setStatus] = useState<'idle' | 'parsing' | 'preview' | 'uploading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [missingColumns, setMissingColumns] = useState<string[]>([]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionHistory));
  }, [sessionHistory]);

  const fetchHistory = async () => {
    try {
      const { data } = await supabase.from('import_jobs').select('*').order('created_at', { ascending: false }).limit(20);
      if (data) {
        const dbEntries: LedgerEntry[] = data.map((item: any) => ({ 
          id: item.id, 
          label: item.label, 
          date: item.created_at, 
          recordCount: item.stats_json?.row_count || 0, 
          status: 'synced',
          reportType: item.stats_json?.report_type
        }));
        setSessionHistory(prev => {
          const ids = new Set(prev.map(p => p.id));
          const newEntries = dbEntries.filter(d => !ids.has(d.id));
          return [...newEntries, ...prev].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        });
      }
    } catch (e) {
      console.warn("History link offline. Using cache.");
    }
  };

  useEffect(() => { fetchHistory(); }, []);

  const fuzzyMatch = (csvKey: string, schemaKey: string) => {
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    return clean(csvKey) === clean(schemaKey);
  };

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let curCell = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') inQuotes = !inQuotes;
      else if (line[i] === ',' && !inQuotes) { result.push(curCell.trim()); curCell = ""; }
      else curCell += line[i];
    }
    result.push(curCell.trim());
    return result;
  };

  const handleFileSelection = async (file: File) => {
    setStatus('parsing'); 
    setErrorMsg(null);
    setMissingColumns([]);
    
    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target?.result as string;
      const lines = text.split(/\r?\n/).filter(line => line.trim() !== "");
      if (lines.length < 1) { setErrorMsg("Data buffer empty."); setStatus('error'); return; }

      let separator = ',';
      if (lines[0].includes('\t')) separator = '\t';

      const parseLine = (l: string) => {
        if (separator === '\t') return l.split('\t').map(c => c.trim());
        return parseCSVLine(l);
      };

      const rawHeaders = parseLine(lines[0]).map(h => h.replace(/^"|"$/g, '').trim());
      const targetSchema = REPORT_SCHEMAS[reportType];
      
      const missing: string[] = [];
      targetSchema.forEach(reqKey => {
        const found = rawHeaders.find(h => fuzzyMatch(h, reqKey));
        if (!found) missing.push(reqKey);
      });

      if (missing.length > 0) {
        setMissingColumns(missing);
        setErrorMsg("Schema Incompatibility. Missing required headers.");
        setStatus('error');
        return;
      }

      const rows = lines.slice(1).map(line => {
        const values = parseLine(line);
        const obj: any = {};
        rawHeaders.forEach((h, i) => {
          const schemaKey = targetSchema.find(sk => fuzzyMatch(h, sk)) || h;
          obj[schemaKey] = values[i] !== undefined ? values[i].replace(/^"|"$/g, '').trim() : "";
        });
        return obj;
      });

      setParsedData(rows);
      setFiles([file]);
      setStatus('preview');
    };
    reader.readAsText(file);
  };

  const executeTransmission = async () => {
    setStatus('uploading');
    const transmissionId = `TX-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transmissionId,
          reportType,
          rowCount: parsedData.length,
          timestamp: new Date().toISOString(),
          payload: parsedData
        })
      });

      if (!response.ok) throw new Error(`Gateway Error: ${response.status}`);

      await supabase.from('import_jobs').insert({
        id: transmissionId,
        label: `${reportType} Sync`,
        status: 'completed',
        file_path: files[0]?.name || 'upload.csv',
        stats_json: { row_count: parsedData.length, report_type: reportType }
      });

      setSessionHistory(prev => [{
        id: transmissionId, label: `${reportType} Sync`, date: new Date().toISOString(),
        recordCount: parsedData.length, status: 'synced', reportType, dataSample: parsedData.slice(0, 50)
      }, ...prev]);

      setStatus('success');
    } catch (err: any) {
      setErrorMsg(`Transmission Failure: ${err.message}`);
      setStatus('error');
    }
  };

  return (
    <div className="w-full h-full bg-white flex flex-col overflow-hidden animate-in fade-in duration-500">
      <div className="w-full px-6 py-4 bg-white border-b border-slate-100 flex flex-row justify-between items-center shrink-0 z-20">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-black text-slate-900 tracking-tight flex items-center gap-2">
             <Cpu className="w-5 h-5 text-brand-primary" />
             <span>Data Sync Node</span>
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={fetchHistory} className="p-2 text-slate-400 hover:text-brand-primary transition-colors">
             <RefreshCw size={16} className={status === 'uploading' ? 'animate-spin' : ''} />
          </button>
          <div className="px-3 py-1.5 rounded-xl border border-emerald-100 flex items-center gap-2 bg-emerald-50/50">
             <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
             <span className="text-[9px] font-black text-emerald-800 uppercase tracking-widest leading-none">Bridge Stable</span>
          </div>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <div className="lg:col-span-9 flex flex-col overflow-hidden border-r border-slate-100">
          <div className="flex-1 overflow-auto p-4 sm:p-8 bg-[#FBFBFE]">
            {status === 'idle' || status === 'error' ? (
              <div className="max-w-4xl mx-auto w-full space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white p-6 rounded-[2rem] shadow-soft border border-slate-100">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-4">Target Table (Marketplace Protocol)</label>
                      <button 
                        onClick={() => setIsReportDropdownOpen(!isReportDropdownOpen)}
                        className="w-full flex items-center justify-between px-6 py-4 border-2 border-slate-50 rounded-2xl bg-slate-50 font-black text-sm text-slate-900 hover:bg-slate-100 transition-all"
                      >
                        <span className="font-mono text-xs">{reportType}</span>
                        <ChevronDown className="h-5 w-5 text-slate-400" />
                      </button>
                      {isReportDropdownOpen && (
                        <div className="mt-2 bg-white border border-slate-100 rounded-2xl shadow-xl overflow-hidden max-h-60 overflow-y-auto z-50">
                          {REPORT_TYPES.map(t => <button key={t} onClick={() => {setReportType(t); setIsReportDropdownOpen(false); setStatus('idle');}} className="w-full px-6 py-3 text-left font-mono text-xs hover:bg-slate-50 border-b border-slate-50 last:border-0">{t}</button>)}
                        </div>
                      )}
                    </div>
                    <div className="bg-white p-6 rounded-[2rem] shadow-soft border border-slate-100 flex flex-col justify-center">
                       <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-relaxed">
                         The protocol <span className="text-brand-primary">{reportType}</span> is active. Upload a CSV with exactly {REPORT_SCHEMAS[reportType].length} columns.
                       </p>
                    </div>
                </div>

                {status === 'error' && (
                  <div className="p-6 bg-rose-50 border border-rose-100 rounded-[2rem] space-y-4">
                     <div className="flex items-center gap-3"><XCircle className="text-rose-500" size={24} /><h4 className="text-sm font-black text-rose-800 uppercase">{errorMsg}</h4></div>
                     {missingColumns.length > 0 && (
                       <div className="bg-white/50 p-4 rounded-xl border border-rose-100/50">
                          <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest mb-2">Missing Required Headers:</p>
                          <div className="flex flex-wrap gap-2">{missingColumns.map(col => <span key={col} className="px-2 py-1 bg-rose-100 text-rose-700 text-[9px] font-bold rounded-lg">{col}</span>)}</div>
                       </div>
                     )}
                     <button onClick={() => setStatus('idle')} className="px-6 py-2 bg-rose-600 text-white text-[10px] font-black uppercase rounded-xl">Retry</button>
                  </div>
                )}

                {status !== 'error' && (
                  <div 
                    className={`border-[3px] border-dashed rounded-[2.5rem] p-10 sm:p-20 text-center transition-all cursor-pointer relative ${dragActive ? 'border-brand-primary bg-fuchsia-50/20' : 'border-slate-100 bg-white hover:border-brand-primary/20'}`}
                    onDragOver={(e) => {e.preventDefault(); setDragActive(true);}} onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {e.preventDefault(); setDragActive(false); if (e.dataTransfer.files[0]) handleFileSelection(e.dataTransfer.files[0]);}}
                  >
                    <div className="flex flex-col items-center">
                      <div className="w-16 h-16 rounded-2xl bg-slate-900 flex items-center justify-center shadow-xl mb-6"><UploadIcon className="h-6 w-6 text-white" /></div>
                      <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter mb-2">Initialize Data Load</h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Drop {reportType} CSV here</p>
                      <input type="file" accept=".csv" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => e.target.files?.[0] && handleFileSelection(e.target.files[0])} />
                    </div>
                  </div>
                )}
              </div>
            ) : status === 'parsing' || status === 'uploading' ? (
              <div className="flex flex-col items-center justify-center h-full">
                <Loader2 className="w-16 h-16 text-brand-primary animate-spin" />
                <p className="mt-6 text-[10px] font-black uppercase text-slate-400 tracking-widest animate-pulse">Establishing Database Bridge...</p>
              </div>
            ) : status === 'preview' ? (
              <div className="w-full h-full flex flex-col animate-in fade-in">
                 <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-100 p-4 rounded-2xl">
                      <ShieldCheck className="text-emerald-500" size={20} />
                      <div><p className="text-[10px] font-black text-emerald-800 uppercase">Schema Verified</p><p className="text-[9px] font-bold text-emerald-600 uppercase">Input Node mapped to {reportType}.</p></div>
                    </div>
                    <button onClick={() => setStatus('idle')} className="flex items-center gap-2 text-[10px] font-black uppercase text-slate-400 hover:text-slate-600">
                       <ArrowLeft size={14} /> Back
                    </button>
                 </div>
                 <div className="flex-1 bg-white border border-slate-100 rounded-[2.5rem] overflow-hidden shadow-soft mb-6">
                    <div className="overflow-auto h-full custom-scrollbar">
                      <table className="w-full text-left border-collapse min-w-max">
                        <thead className="sticky top-0 bg-slate-50/90 backdrop-blur z-20">
                          <tr>
                            {REPORT_SCHEMAS[reportType].map((h, idx) => <th key={idx} className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">{h}</th>)}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {parsedData.slice(0, 100).map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50">
                              {REPORT_SCHEMAS[reportType].map((key, j) => (
                                <td key={j} className="px-6 py-3 text-[11px] font-bold text-slate-600 truncate max-w-[200px]">{row[key] || '---'}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                 </div>
                 <div className="flex justify-between items-center px-4 pb-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase">Previewing first 100 of {parsedData.length} records</p>
                    <button onClick={executeTransmission} className="px-12 py-4 brand-gradient text-white rounded-2xl text-[11px] font-black uppercase shadow-xl flex items-center gap-3"><Send size={16} /> Execute Global Sync</button>
                 </div>
              </div>
            ) : (
              <div className="text-center py-10 animate-in zoom-in-95 h-full flex flex-col justify-center items-center">
                 <div className="w-24 h-24 bg-emerald-500 rounded-[2.5rem] shadow-2xl flex items-center justify-center mb-8"><Check className="w-10 h-10 text-white font-black" /></div>
                 <h3 className="text-4xl font-display font-black text-slate-900 tracking-tighter uppercase mb-4">Node Synchronized</h3>
                 <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-10">All {parsedData.length} entries broadcasted to the cloud node.</p>
                 <button onClick={() => setStatus('idle')} className="px-10 py-4 brand-gradient text-white rounded-[2rem] font-black shadow-2xl uppercase text-[11px] tracking-widest">Prepare New Batch</button>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-col bg-white overflow-hidden h-full">
          <div className="p-8 border-b border-slate-100 flex justify-between items-center">
            <h3 className="font-black text-slate-900 uppercase tracking-tight text-xs flex items-center gap-2">
              <History className="w-4 h-4 text-slate-400" /> Audit Logs
            </h3>
          </div>
          <div className="flex-1 overflow-auto p-6 space-y-3 bg-slate-50/30 custom-scrollbar">
            {sessionHistory.length === 0 ? <div className="py-20 text-center opacity-30 text-[10px] font-black uppercase text-slate-400">Ledger Empty</div> : 
              sessionHistory.map((job) => (
                <div key={job.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm transition-all hover:border-brand-primary/40">
                   <div className="flex justify-between items-start mb-2">
                      <p className="text-[8px] font-black text-slate-300 uppercase">{new Date(job.date).toLocaleDateString()}</p>
                      <span className="px-1.5 py-0.5 rounded-lg bg-fuchsia-50 text-brand-primary text-[8px] font-black uppercase border border-fuchsia-100">SYNC</span>
                   </div>
                   <h4 className="text-[10px] font-black text-slate-800 truncate uppercase tracking-tight">{job.reportType}</h4>
                   <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-50">
                      <span className="text-lg font-black text-slate-900 tracking-tighter">{job.recordCount}</span>
                      <ShieldCheck size={12} className="text-emerald-500" />
                   </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UploadPage;
