export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number; // in NPR
  categoryId: string;
  image: string;
  isAvailable: boolean;
  stockQuantity: number; // manual stock tracking
  prepTime?: number; // in minutes
}

export interface Category {
  id: string;
  name: string;
  icon: string; // Lucide icon name
}

export interface Table {
  id: string;
  number: number; // e.g. 1 to 20
  name: string; // e.g. "Table 1"
  qrUrl: string;
  createdAt: number;
  status: 'Active' | 'Inactive';
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
}

export type OrderStatus = 'Pending' | 'Accepted' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled';
export type OrderType = 'Table' | 'Delivery';
export type PaymentMethod = 'COD' | 'Cash';
export type PaymentStatus = 'Unpaid' | 'Paid' | 'Cancelled';

export interface DeliveryDetails {
  name: string;
  phone: string;
  address: string;
  location: string;
  deliveryNote?: string;
}

export interface PickupDetails {
  name: string;
  phone: string;
  pickupTime: string;
}

export interface Order {
  id: string;
  orderType: OrderType;
  tableId?: string; // Empty for Delivery/Pickup
  tableName?: string; // e.g. "Table 5"
  deliveryDetails?: DeliveryDetails;
  pickupDetails?: PickupDetails;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number; // Rs. 100 for Delivery, 0 otherwise
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentTxnId?: string;
  invoiceNumber: string; // e.g. "KH-2026-XXXX"
  createdAt: number;
  specialInstructions?: string;
  customerName?: string;
}

export interface SalesReport {
  date: string;
  totalSales: number;
  totalOrders: number;
  ordersByStatus: Record<OrderStatus, number>;
  popularItems: { name: string; count: number; sales: number }[];
}

