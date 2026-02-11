
import { supabase } from './supabase';
import { StockPurchaseRow } from '../types';

const getSafeNum = (val: any) => {
  if (val === null || val === undefined || val === '') return 0;
  const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
  return isNaN(num) ? 0 : num;
};

/**
 * Recursive fetcher to bypass Supabase 1000-row limit and handle thousands of records
 */
async function fetchAllTableData(tableName: string, queryModifier?: (q: any) => any) {
  let allData: any[] = [];
  let page = 0;
  const PAGE_SIZE = 1000;
  let hasMore = true;

  while (hasMore) {
    let query = supabase.from(tableName).select('*').range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    if (queryModifier) query = queryModifier(query);
    
    const { data, error } = await query;
    if (error) {
      console.error(`Error fetching ${tableName}:`, error);
      throw error;
    }
    
    if (data && data.length > 0) {
      allData = [...allData, ...data];
      if (data.length < PAGE_SIZE) hasMore = false;
      else page++;
    } else {
      hasMore = false;
    }
    // Safety break to prevent infinite loops (100k rows limit)
    if (page > 100) break; 
  }
  return allData;
}

export interface StockEngineResult {
  data: StockPurchaseRow[];
  lastSync: string;
  stats: {
    totalItems: number;
    itemsToOrder: number;
    criticalStock: number;
  };
}

export async function computeStockPurchaseSheet(asOfDateStr?: string): Promise<StockEngineResult> {
  const asOfDate = asOfDateStr ? new Date(asOfDateStr) : new Date();
  
  // Set asOf to end of day to match SQL inclusive logic
  const normalizedAsOf = new Date(asOfDate);
  normalizedAsOf.setHours(23, 59, 59, 999);
  
  // 7 day window: (p.as_of_date - INTERVAL '6 days')::date AND p.as_of_date
  const date7DaysLimit = new Date(normalizedAsOf);
  date7DaysLimit.setDate(normalizedAsOf.getDate() - 6);
  date7DaysLimit.setHours(0, 0, 0, 0);

  // 30 day window: (p.as_of_date - INTERVAL '29 days')::date AND p.as_of_date
  const date30DaysLimit = new Date(normalizedAsOf);
  date30DaysLimit.setDate(normalizedAsOf.getDate() - 29);
  date30DaysLimit.setHours(0, 0, 0, 0);

  try {
    // 1. Fetch ALL data across all nodes
    const [
      skuMaster,
      rawOrders,
      rawReturns,
      rawFbaReturns,
      currentStock,
      inwardInventory
    ] = await Promise.all([
      fetchAllTableData('Stock Purchase Sheet'),
      fetchAllTableData('Orders', q => q.not('order-status', 'ilike', '%cancel%')),
      fetchAllTableData('Returns'),
      fetchAllTableData('FBA Return'),
      fetchAllTableData('Current Stock'),
      fetchAllTableData('Inward Inventory Sheet')
    ]);

    // 2. Aggregate Orders (SKU level)
    const ordersAggMap = new Map<string, { o7: number; o30: number }>();
    rawOrders.forEach(o => {
      const sku = o.sku;
      if (!sku) return;
      const pDate = new Date(o['purchase-date']);
      const qty = getSafeNum(o.quantity);
      
      const entry = ordersAggMap.get(sku) || { o7: 0, o30: 0 };
      if (pDate >= date7DaysLimit && pDate <= normalizedAsOf) entry.o7 += qty;
      if (pDate >= date30DaysLimit && pDate <= normalizedAsOf) entry.o30 += qty;
      ordersAggMap.set(sku, entry);
    });

    // 3. Aggregate Returns (SKU level)
    const returnsAggMap = new Map<string, { r7: number; r30: number }>();
    rawReturns.forEach(r => {
      const sku = r['Merchant SKU'];
      if (!sku) return;
      const rDate = new Date(r['Return request date']);
      const qty = getSafeNum(r['Return quantity']);
      const entry = returnsAggMap.get(sku) || { r7: 0, r30: 0 };
      if (rDate >= date7DaysLimit && rDate <= normalizedAsOf) entry.r7 += qty;
      if (rDate >= date30DaysLimit && rDate <= normalizedAsOf) entry.r30 += qty;
      returnsAggMap.set(sku, entry);
    });

    // 4. Aggregate FBA Returns (SKU level)
    const fbaReturnsAggMap = new Map<string, { r7: number; r30: number }>();
    rawFbaReturns.forEach(fr => {
      const sku = fr.sku;
      if (!sku) return;
      const rDate = new Date(fr['return-date']);
      const qty = getSafeNum(fr.quantity);
      const entry = fbaReturnsAggMap.get(sku) || { r7: 0, r30: 0 };
      if (rDate >= date7DaysLimit && rDate <= normalizedAsOf) entry.r7 += qty;
      if (rDate >= date30DaysLimit && rDate <= normalizedAsOf) entry.r30 += qty;
      fbaReturnsAggMap.set(sku, entry);
    });

    // 5. Inward Inventory Aggregation (Product Name Level)
    const inwardMap = new Map<string, { transit: number; placed: number }>();
    inwardInventory.forEach(ii => {
      const prod = ii['Product Name'];
      if (!prod) return;
      const qty = getSafeNum(ii.Quantity);
      const status = (ii['Current status'] || '').toLowerCase().trim();
      
      const entry = inwardMap.get(prod) || { transit: 0, placed: 0 };
      if (status === 'intransit') entry.transit += qty;
      else entry.placed += qty;
      inwardMap.set(prod, entry);
    });

    // 6. Current Stock Mapping
    const stockMap = new Map<string, number>();
    currentStock.forEach(cs => {
      if (cs.Product) stockMap.set(cs.Product, getSafeNum(cs['Current stock']));
    });

    // 7. Base SKU Calculations
    const skuResults = skuMaster.map(sm => {
      const sku = sm.SKUID;
      const o = ordersAggMap.get(sku) || { o7: 0, o30: 0 };
      const r = returnsAggMap.get(sku) || { r7: 0, r30: 0 };
      const fr = fbaReturnsAggMap.get(sku) || { r7: 0, r30: 0 };

      const totalRet7 = r.r7 + fr.r7;
      const totalRet30 = r.r30 + fr.r30;
      
      const net7 = o.o7 - totalRet7;
      const net30 = o.o30 - totalRet30;

      return {
        ...sm,
        o7: o.o7,
        o30: o.o30,
        r7: r.r7,
        fr7: fr.r7,
        totalRet7,
        totalRet30,
        net7,
        net30,
        freq7: Math.max(0, net7) / 7.0,
        freq30: Math.max(0, net30) / 30.0
      };
    });

    // 8. Product LEVEL Total Frequency (product_total CTE)
    const productTotalFreqMap = new Map<string, { total7: number; total30: number }>();
    skuResults.forEach(sku => {
      const key = `${sku.Product}|${sku.Platform}`;
      const entry = productTotalFreqMap.get(key) || { total7: 0, total30: 0 };
      entry.total7 += sku.freq7;
      entry.total30 += sku.freq30;
      productTotalFreqMap.set(key, entry);
    });

    // 9. Final Calculation & Join (final_calc CTE)
    const finalResults: StockPurchaseRow[] = skuResults.map(item => {
      const pFreq = productTotalFreqMap.get(`${item.Product}|${item.Platform}`)!;
      const curStock = stockMap.get(item.Product) || 0;
      const inward = inwardMap.get(item.Product) || { transit: 0, placed: 0 };

      const f120 = pFreq.total7 * 120;
      const f90 = pFreq.total7 * 90;
      const f45 = pFreq.total7 * 45;
      const f150 = pFreq.total7 * 150;
      const f180 = pFreq.total7 * 180;
      const f150_30 = pFreq.total30 * 150;
      const f180_30 = pFreq.total30 * 180;

      const minStockNeeded = Math.max(f120, f90, f45, f150, f180, f150_30, f180_30);
      const qtyNeeded = Math.max(0, minStockNeeded - curStock - inward.placed - inward.transit);

      const maxProductFreq = Math.max(pFreq.total7, pFreq.total30);
      const runoutDays = maxProductFreq > 0 ? curStock / maxProductFreq : 0;

      return {
        "Product": item.Product,
        "SKUID": item.SKUID,
        "Platform": item.Platform,
        "Total Orders in Last 7 days": item.o7,
        "Total Returns in Last 7 days": item.totalRet7,
        "Total net orders in last 7 days": item.net7,
        "Total orders in last 30 days": item.o30,
        "Total returns in last 30 days": item.totalRet30,
        "Total net orders in last 30 days": item.net30,
        "Order Frequency per day": Number(item.freq7.toFixed(2)),
        "Order Frequency per day (30 days)": Number(item.freq30.toFixed(2)),
        "Total Order Frequency for the product": Number(pFreq.total7.toFixed(2)),
        "Total Order Frequency for the product (30 days)": Number(pFreq.total30.toFixed(2)),
        "120 days forecast": Math.round(f120),
        "90 days order forecast": Math.round(f90),
        "45 days order forecast": Math.round(f45),
        "150 days order forecast": Math.round(f150),
        "180 days order forecast": Math.round(f180),
        "150 days order forecast with 30 days orders": Math.round(f150_30),
        "180 days order forecast with 30 days orders": Math.round(f180_30),
        "Minimum stock needed": Math.round(minStockNeeded),
        "Current stock in house and FBA": curStock,
        "Order Placed (Payment done and Stock kept in Shippings agents warehouse)": inward.placed,
        "Stock in Transit": inward.transit,
        "Quantity needed subproduct wise": Math.round(qtyNeeded),
        "Quantity needed product wise from suppliers": Math.round(qtyNeeded),
        "Quantity needed & to be ordered - Product wise": Math.round(qtyNeeded),
        "Stock running out of days": Number(runoutDays.toFixed(2)),
        "Peak orders data": "---",
        "Order placed with? (supplier name with contact details)": "---",
        "Order placed by": "---",
        "Date": normalizedAsOf.toISOString(),
        "ID": `${item.SKUID}-${item.Platform}`
      } as any;
    });

    return {
      data: finalResults.sort((a, b) => (String(a.Product || '')).localeCompare(String(b.Product || ''))),
      lastSync: new Date().toLocaleTimeString(),
      stats: {
        totalItems: finalResults.length,
        itemsToOrder: finalResults.filter(r => (r as any)["Quantity needed subproduct wise"] > 0).length,
        criticalStock: finalResults.filter(r => (r as any)["Stock running out of days"] < 15).length
      }
    };

  } catch (err) {
    console.error("Stock Engine Failure:", err);
    throw err;
  }
}
