
import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";
import { supabase } from "./supabase";

/**
 * Leo Intelligence Node - V9.0
 * Multi-Marketplace Ecosystem: Amazon + Flipkart + Meesho support.
 * Optimized for revised Meesho (B-Arm & MW) schemas.
 */

const queryBusinessData: FunctionDeclaration = {
  name: "queryBusinessData",
  parameters: {
    type: Type.OBJECT,
    description: "Queries the production database for Amazon, Flipkart, or Meesho business metrics.",
    properties: {
      category: {
        type: Type.STRING,
        enum: [
          "amazon_orders", "amazon_returns", "amazon_fba_returns", "amazon_spend",
          "fk_orders", "fk_returns", "fk_dailyreport_adspend", "fk_fsnreport_adspend",
          "meesho_barm_ord", "meesho_mw_ord", "meesho_barm_ads", 
          "meesho_barm_return_delivered", "meesho_mw_return_delivered"
        ],
        description: "The data domain to query."
      },
      startDate: { type: Type.STRING, description: "Start date in YYYY-MM-DD format." },
      endDate: { type: Type.STRING, description: "End date in YYYY-MM-DD format." },
      sku: { type: Type.STRING, description: "Specific SKU, FSN, or Product name filter." }
    },
    required: ["category"]
  }
};

const getSafeNum = (val: any) => {
  if (val === null || val === undefined || val === '') return 0;
  const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
  return isNaN(num) ? 0 : num;
};

async function executeDataTool(args: any) {
  const { category, startDate, endDate, sku } = args;
  console.debug(`[LEO_NODE] Syncing with ${category}...`);
  
  try {
    let query = supabase.from(category).select('*', { count: 'exact' });
    
    // Schema-Specific Logic
    if (category.startsWith('meesho')) {
       if (startDate) query = query.gte(category.includes('ads') ? 'Date' : 'Order Date', startDate);
       if (endDate) query = query.lte(category.includes('ads') ? 'Date' : 'Order Date', endDate);
       if (sku) query = query.ilike('Product Name', `%${sku}%`);
    } else if (category === 'amazon_orders') {
      if (startDate) query = query.gte('purchase-date', startDate);
      if (endDate) query = query.lte('purchase-date', endDate);
      if (sku) query = query.ilike('product-name', `%${sku}%`);
    } else if (category === 'fk_orders') {
      if (startDate) query = query.gte('order_date', startDate);
      if (endDate) query = query.lte('order_date', endDate);
      if (sku) query = query.ilike('sku', `%${sku}%`);
    }

    const { data, count, error } = await query.limit(500);
    if (error) throw error;

    if (!data || data.length === 0) return `DATA_MISSING: No records found for this query in ${category}`;

    // Intelligent Synthesis
    if (category.includes('_ord')) {
       const rev = data.reduce((acc, curr) => {
         let price = 0;
         if (category === 'meesho_barm_ord' || category === 'meesho_mw_ord') {
            price = getSafeNum(curr['Supplier Discounted Price (Incl GST and Commision)'] || curr['Supplier Listed Price (Incl. GST + Commission)'] || 0);
         } else {
            price = getSafeNum(curr['item-price'] || curr.item_price || 0);
         }
         const qty = getSafeNum(curr.Quantity || curr.quantity || 0);
         return acc + (price * qty);
       }, 0);
       
       return JSON.stringify({ 
         status: "SUCCESS", 
         channel: category, 
         total_orders: count, 
         approx_revenue: rev, 
         sample: data.slice(0, 3).map(d => d['Product Name'] || d['product-name'] || d.product_title) 
       });
    }

    return JSON.stringify({ status: "SUCCESS", total_records: count, data_snapshot: data.slice(0, 5) });
    
  } catch (e) {
    console.error("[LEO_TOOL_ERROR]", e);
    return "ERROR: Fault in database transmission link.";
  }
}

export class OracleChat {
  private contents: any[] = [];
  private modelName = "gemini-3-flash-preview";

  async sendMessage(message: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const today = new Date().toISOString().split('T')[0];
    
    const systemInstruction = `You are 'Leo', the AI Business Intelligence Analyst.
    Today's Date: ${today}.
    
    ECOSYSTEM TABLES:
    - Amazon: amazon_orders, amazon_spend, amazon_returns
    - Flipkart: fk_orders, fk_dailyreport_adspend
    - Meesho (B-Arm): meesho_barm_ord, meesho_barm_ads, meesho_barm_return_delivered
    - Meesho (MW): meesho_mw_ord, meesho_mw_return_delivered
    
    PROTOCOL:
    1. Use 'queryBusinessData' for all data requests.
    2. Synthesize results and provide professional, data-backed insights.`;

    this.contents.push({ role: 'user', parts: [{ text: message }] });

    try {
      let turnLimit = 3;
      while (turnLimit > 0) {
        const response = await ai.models.generateContent({
          model: this.modelName,
          contents: this.contents,
          config: { systemInstruction, tools: [{ functionDeclarations: [queryBusinessData] }] }
        });

        const candidate = response.candidates?.[0];
        if (!candidate) break;
        this.contents.push(candidate.content);
        
        if (candidate.content.parts.some(p => p.functionCall)) {
          const toolResponses = [];
          for (const part of candidate.content.parts) {
            if (part.functionCall) {
              const result = await executeDataTool(part.functionCall.args);
              toolResponses.push({
                functionResponse: { name: part.functionCall.name, id: part.functionCall.id, response: { result } }
              });
            }
          }
          this.contents.push({ role: 'user', parts: toolResponses });
          turnLimit--;
          continue;
        }

        const text = candidate.content.parts.map(p => p.text).filter(Boolean).join('\n');
        if (text) return text;
        break;
      }
      return "The multi-channel data nodes have been analyzed. Please specify which marketplace (Amazon/Flipkart/Meesho) or account (B-Arm/MW) you need detail for.";
    } catch (err) {
      return "CRITICAL: Global intelligence link interrupted.";
    }
  }
}
