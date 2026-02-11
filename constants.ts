import { KPI, InventoryItem, ChartDataPoint, Order } from './types';

export const MOCK_KPIS: KPI[] = [
  { label: 'Total Revenue', value: '428,930', trend: 12.5, trendLabel: 'vs last month', isCurrency: true },
  { label: 'Total Orders', value: '3,450', trend: 8.2, trendLabel: 'vs last month', isCurrency: false },
  { label: 'Return Rate', value: '4.2%', trend: -1.1, trendLabel: 'improved', isCurrency: false }, // Negative trend here is good
  { label: 'Ad Spend (ACOS)', value: '24%', trend: 2.4, trendLabel: 'increase', isCurrency: false },
];

export const REVENUE_DATA: ChartDataPoint[] = [
  { name: 'Week 1', value: 45000, value2: 12000 },
  { name: 'Week 2', value: 52000, value2: 15000 },
  { name: 'Week 3', value: 49000, value2: 18000 },
  { name: 'Week 4', value: 61000, value2: 21000 },
  { name: 'Week 5', value: 58000, value2: 19000 },
  { name: 'Week 6', value: 72000, value2: 25000 },
];

export const INVENTORY_DATA: InventoryItem[] = [
  { sku: 'BA-SPLINT-001', name: 'Arm Splint Pro - Large', asin: 'B08X555123', total: 1200, available: 850, inbound: 200, reserved: 150, daysOfSupply: 45, status: 'Healthy' },
  { sku: 'BA-KNEE-BR-S', name: 'Knee Brace Support - Small', asin: 'B08X555789', total: 85, available: 40, inbound: 0, reserved: 45, daysOfSupply: 5, status: 'Low Stock' },
  { sku: 'BA-THERMO-DIG', name: 'Digital Thermometer', asin: 'B09Y222111', total: 5000, available: 4800, inbound: 0, reserved: 200, daysOfSupply: 120, status: 'Overstock' },
  { sku: 'BA-OXIMETER-V2', name: 'Pulse Oximeter V2', asin: 'B07Z333444', total: 320, available: 300, inbound: 20, reserved: 0, daysOfSupply: 22, status: 'Healthy' },
  { sku: 'BA-MASK-N95', name: 'N95 Surgical Mask (Pack 50)', asin: 'B06W111222', total: 45, available: 10, inbound: 0, reserved: 35, daysOfSupply: 2, status: 'Low Stock' },
];

export const ORDERS_DATA: Order[] = [
  { id: '1', date: '2023-10-25', orderId: '114-1234567-1234567', sku: 'BA-SPLINT-001', status: 'Shipped', amount: 24.99, channel: 'FBA' },
  { id: '2', date: '2023-10-25', orderId: '114-7654321-7654321', sku: 'BA-KNEE-BR-S', status: 'Pending', amount: 39.50, channel: 'FBA' },
  { id: '3', date: '2023-10-24', orderId: '112-9988776-5544332', sku: 'BA-THERMO-DIG', status: 'Delivered', amount: 12.99, channel: 'FBM' },
  { id: '4', date: '2023-10-24', orderId: '111-2233445-5566778', sku: 'BA-SPLINT-001', status: 'Shipped', amount: 24.99, channel: 'FBA' },
  { id: '5', date: '2023-10-23', orderId: '114-9998887-7776665', sku: 'BA-OXIMETER-V2', status: 'Returned', amount: 19.99, channel: 'FBA' },
];
