// Dành cho dữ liệu user nhận về từ API
export interface User {
  id: string;
  fullName: string;
  userName: string;
  email: string;
  emailConfirmed: boolean;
  phoneNumber: string | null;
  roles: string[];
}

// Dành cho form thêm mới user, tương đương với RegisterRequest DTO bên backend
export interface RegisterRequest {
  username: string;
  fullName: string;
  email: string;
  password: string;
  role: string;
}

export interface UpdateUserRequest {
  email: string;
  phoneNumber: string | null;
  role: string;
}

export interface MenuItemDto{
  menuItemId: number;
  name: string;
  price: number;
  isAvailable: boolean;
  categoryId: number;
  categoryName: string;
  stockQuantity: number;
}

export interface CategoryDto{
  categoryId: number;
  name: string;
  targetStation: number;
}

export interface CategoryCreateDto{
  name: string;
  targetStation: number;
}

export interface MenuItemDetailDto{
  menuItemId: number;
  name: string;
  description?: string;
  price: number;
  stockQuantity: number;
  isAvailable: boolean;
  categoryId: number;
  categoryName: string;
}

export interface MenuItemCreateDto {
  name: string;
  description?: string;
  price: number;
  stockQuantity: number;
  isAvailable: boolean;
  categoryId: number;
}

export interface MenuItemUpdateDto {
  name: string;
  description?: string;
  price: number;
  stockQuantity: number;
  isAvailable: boolean;
  categoryId: number;
}
//
export const TableStatus = {
    Available: 0,
    Occupied: 1,
    Reserved: 2 
} as const;
export type TableStatus = typeof TableStatus[keyof typeof TableStatus];

export interface TableDto{
  tableId: number;
  name: string;
  status: number;
  isAvailable: boolean;
  reservationName?: string;
  reservationPhone?: string;
  reservationTime?: string; 
  guestCount?: number;
}

export interface TableCreateDto{
  name:string;
}

export interface ShiftDto{
  shiftId: number;
  name: string;
  startTime: string;
  endTime: string;
}

export interface ShiftCreateDto{
  name: string;
  startTime: string;
  endTime: string;
}

export interface OrderItemDto{
  orderItemId: number;
  menuItemId: number;
  menuItemName: string;
  quantity: number;
  priceAtOrder: number;
  notes?: string;
}

export const OrderStatus = {
  Open: 0,
  Paid: 1,
  Cancelled: 2,
} as const;
export type OrderStatus = typeof OrderStatus[keyof typeof OrderStatus];

export interface OrderDto {
  orderId: number;
  tableId: number;
  tableName: string;
  orderTime: string; 
  status: OrderStatus;
  userName: string;
  customerId?: number;

  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  serviceChargeAmount: number;
  vatAmount: number;
  totalAmount: number;

  orderItems: OrderItemDto[];
}


export interface OrderItemCreateDto {
  menuItemId: number;
  quantity: number;
  notes?: string;
}

export interface OrderCreateDto {
  tableId: number;
  customerId?: number;
  discountPercent?: number;
  pointsToRedeem?: number;
  orderItems: OrderItemCreateDto[];
}

export const ProcessingStation = {
  Kitchen: 0,
  Bar: 1,
} as const;
export type ProcessingStation = typeof ProcessingStation[keyof typeof ProcessingStation];

export const OrderItemStatus = {
  Pending: 0,
  Processing: 1,
  Completed: 2,
} as const;

export type OrderItemStatus = typeof OrderItemStatus[keyof typeof OrderItemStatus];

export interface KdsItemDto {
  orderItemId: number;
  orderId: number;
  tableName: string;
  menuItemName: string;
  quantity: number;
  notes?: string;
  orderTime: string; 
  status: OrderItemStatus;
}

export interface UpdateOrderItemStatusDto {
    newStatus: OrderItemStatus;
}

export const PaymentMethod = {
  Cash: 0,
  QrTransfer: 1,
} as const;

export type PaymentMethod = typeof PaymentMethod[keyof typeof PaymentMethod];

// DTO dùng khi tạo thanh toán
export interface PaymentCreateDto {
  orderId: number;
  amount: number;
  paymentMethod: PaymentMethod;
}

export interface ShiftReportDto {
  cashierName: string;
  shiftName: string;
  clockInTime: string; // Sẽ là chuỗi ISO date time
  clockOutTime: string; // Sẽ là chuỗi ISO date time
  totalCash: number;
  totalQr: number;
  totalAmount: number;
  totalOrders: number;
}

export interface TopSellingItemDto {
  menuItemName: string;
  totalSold: number;
}

export interface DashboardStatsDto {
  totalRevenueToday: number;
  totalOrdersToday: number;
  occupiedTables: number;
  topSellingItemsToday: TopSellingItemDto[];
}

export interface RevenueByDayDto {
  date: string; // "dd/MM"
  revenue: number;
}

export interface VatInvoiceCreateDto {
  orderId: number;
  companyName: string;
  taxId: string; // Mã số thuế
  companyAddress: string;
  customerEmail: string;
}

export const InvoiceStatus = {
  Requested: 0,
  Sent: 1,
} as const;

export type InvoiceStatus = typeof InvoiceStatus[keyof typeof InvoiceStatus];

export interface VatInvoiceCreateDto {
  orderId: number;
  companyName: string;
  taxId: string;
  companyAddress: string;
  customerEmail: string;
}

export interface VatInvoiceDto {
  vatInvoiceId: number;
  companyName: string;
  taxId: string;
  companyAddress: string;
  customerEmail: string;
  createdAt: string; 
  status: InvoiceStatus;
  orderId: number;
  
  order: {
      totalAmount: number; 
      tableName: string; 
      user: {
          userName: string; 
      } | null;
  } | null;
}

export interface CustomerDto {
  customerId: number;
  fullName: string;
  phoneNumber?: string;
  email?: string;
  loyaltyPoints: number;
}

export interface CustomerCreateUpdateDto {
  fullName: string;
  phoneNumber?: string;
  email?: string;
}

export interface QrCodeDto {
  qrString: string; // Chuỗi data để vẽ QR
  orderId: number;
  amount: number;
}

export interface StockUpdateDto { 
  menuItemId: number; 
  stockQuantity: number; 
}

export interface UserProfileDto {
    username: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    role: string;
}

export interface SystemNotificationDto {
    id: number;
    message: string;
    createdAt: string; // ISO Date
    isRead: boolean;
    type: string;
}