
// --- UI Interfaces ---

export interface KPI {
  label: string;
  value: string;
  trend: number; // percentage
  trendLabel: string;
  isCurrency?: boolean;
}

export interface InventoryItem {
  sku: string;
  name: string;
  asin: string;
  total: number;
  available: number;
  inbound: number;
  reserved: number;
  daysOfSupply: number;
  status: 'Healthy' | 'Low Stock' | 'Overstock';
}

export interface Order {
  id: string;
  date: string;
  orderId: string;
  sku: string;
  status: string;
  amount: number;
  channel: 'FBA' | 'FBM';
}

export interface StockPurchaseRow {
  "Product": string;
  "SKUID": string;
  "Platform": string;
  "Total Orders in Last 7 days": number;
  "Total Returns in Last 7 days": number;
  "Total net orders in last 7 days": number;
  "Total orders in last 30 days": number;
  "Total returns in last 30 days": number;
  "Total net orders in last 30 days": number;
  "Order Frequency per day": number;
  "Order Frequency per day (30 days)": number;
  "Total Order Frequency for the product": number;
  "Total Order Frequency for the product (30 days)": number;
  "120 days forecast": number;
  "90 days order forecast": number;
  "45 days order forecast": number;
  "150 days order forecast": number;
  "180 days order forecast": number;
  "150 days order forecast with 30 days orders": number;
  "180 days order forecast with 30 days orders": number;
  "Minimum stock needed": number;
  "Current stock in house and FBA": number;
  "Order Placed (Payment done and Stock kept in Shippings agents warehouse)": number;
  "Stock in Transit": number;
  "Quantity needed subproduct wise": number;
  "Quantity needed product wise from suppliers": number;
  "Quantity needed & to be ordered - Product wise": number;
  "Stock running out of days": number;
  "Peak orders data": string;
  "Order placed with? (supplier name with contact details)": string;
  "Order placed by": string;
  "Date": string;
  "ID": string | number;
}

export interface MasterSheetRow {
  id?: string;
  Product: string;
  SKUID: string;
  Platforms: string; 
}

export interface BrandAdsMasterRow {
  id?: string;
  "Campaign Name": string;
  "ASIN": string;
  "SKU ID": string;
}

export enum Page {
  OVERVIEW = 'overview',
  ORDERS = 'orders',
  RETURNS = 'returns',
  RETURNS_FBA = 'returns_fba',
  PRICE = 'price',
  INVENTORY_FBA = 'inventory_fba',
  INVENTORY_MERCHANT = 'inventory_merchant',
  AD_SPEND = 'ad_spend',
  SEARCH_TERMS = 'search_terms',
  UPLOAD = 'upload',
  STOCK_PURCHASE = 'stock_purchase',
  CURRENT_STOCK = 'current_stock',
  INWARD_INVENTORY = 'inward_inventory',
  MASTER_SHEET = 'master_sheet',
  BRAND_ADS_MASTER = 'brand_ads_master'
}

export interface ChartDataPoint {
  name: string;
  value: number;
  value2?: number;
}

// --- Database Schema Interfaces (Supabase) ---
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      import_jobs: {
        Row: {
          id: string
          label: string
          status: 'queued' | 'processing' | 'completed' | 'failed'
          file_path: string
          marketplace: string | null
          error_summary: string | null
          stats_json: Json | null
          created_at: string
          updated_at?: string
        }
        Insert: {
          id?: string
          label: string
          status: 'queued' | 'processing' | 'completed' | 'failed'
          file_path: string
          marketplace?: string | null
          error_summary?: string | null
          stats_json?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          label?: string
          status?: 'queued' | 'processing' | 'completed' | 'failed'
          file_path?: string
          marketplace?: string | null
          error_summary?: string | null
          stats_json?: Json | null
          created_at?: string
          updated_at?: string
        }
      }
      Orders: {
        Row: {
          "amazon-order-id": string
          "merchant-order-id": string | null
          "purchase-date": string | null
          "order-status": string | null
          "sku": string | null
          "quantity": string | null
          "item-price": string | null
          "product-name": string | null
        }
      }
      "Amazon FBA inventory sheet": {
        Row: {
            "FNSKU": string | null
            "ASIN": string | null
            "MSKU": string | null
            "Title": string | null
            "Ending Warehouse Balance": number | null
            "Date": string | null
        }
      }
      "Current Stock": {
        Row: {
            "Product": string | null
            "Current stock": number | null
            "Stock intransit": number | null
            "Order placed": number | null
            "Current stock_2": number | null
        }
      }
      "Inward Inventory Sheet": {
        Row: {
            "Product Name": string | null
            "Quantity": number | null
            "Quantity actually received": number | null
            "Supplier Name": string | null
            "Person who handled the purchase": string | null
            "Order placed date": string | null
        }
      }
      "Returns": {
          Row: {
              "Merchant SKU": string | null
              "Return quantity": number | null
              "Return reason": string | null
          }
      }
      "FBA Return": {
          Row: {
              "sku": string | null
              "quantity": number | null
              "detailed-disposition": string | null
          }
      }
      "Master Sheet": {
        Row: {
          id: string
          Product: string | null
          SKUID: string | null
          Platforms: string | null
        }
      }
      brand_ads_master_sheet: {
        Row: {
          id: string
          "Campaign Name": string | null
          "ASIN": string | null
          "SKU ID": string | null
          created_at: string
        }
      }
    }
  }
}
