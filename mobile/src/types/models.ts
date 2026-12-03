export type UserRole = 'owner' | 'admin' | 'staff' | 'technician';

export type PaymentMode =
  | 'cash'
  | 'upi'
  | 'bank_transfer'
  | 'credit'
  | 'partial';

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

export type InvoiceType = 'gst' | 'non_gst';

export type SaleStatus = 'draft' | 'finalized' | 'cancelled' | 'refunded';

export type RepairStatus =
  | 'received'
  | 'under_inspection'
  | 'waiting_for_parts'
  | 'in_repair'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export type ExpenseCategory =
  | 'shop_rent'
  | 'electricity'
  | 'salary'
  | 'transport'
  | 'repair_tools'
  | 'office_expenses'
  | 'other';

export type StockMovementType =
  | 'opening'
  | 'stock_in'
  | 'stock_out'
  | 'sale'
  | 'purchase'
  | 'repair_part'
  | 'adjustment'
  | 'sale_cancel'
  | 'purchase_cancel';

export type SyncState = 'pending' | 'synced' | 'failed' | 'conflict';

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'this_month'
  | 'previous_month'
  | 'this_year'
  | 'custom';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  avatarUrl?: string;
  role: UserRole;
  defaultBusinessId?: string;
}

export interface BusinessProfile {
  id: string;
  ownerId: string;
  name: string;
  ownerName: string;
  mobile: string;
  email: string;
  address: string;
  state: string;
  pinCode: string;
  gstin: string;
  logoUrl?: string;
  signatureUrl?: string;
  createdAt: string;
}

export interface BusinessSettings {
  businessId: string;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  repairJobPrefix: string;
  nextRepairJobNumber: number;
  invoiceFooter: string;
  termsAndConditions: string;
  defaultGstRate: number;
  defaultInvoiceType: InvoiceType;
  allowNegativeStock: boolean;
  currencyCode: string;
  dateFormat: string;
  printerPaperSize: '58mm' | '80mm' | 'a4';
  bluetoothPrinterName: string;
  bluetoothPrinterAddress: string;
  notificationsEnabled: boolean;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  mobile: string;
  email: string;
  address: string;
  gstin: string;
  businessName: string;
  openingBalance: number;
  currentBalance: number;
  notes: string;
  isArchived: boolean;
  createdAt: string;
  syncState: SyncState;
}

export interface Supplier {
  id: string;
  businessId: string;
  name: string;
  contactPerson: string;
  mobile: string;
  email: string;
  address: string;
  gstin: string;
  openingBalance: number;
  currentBalance: number;
  notes: string;
  isArchived: boolean;
  createdAt: string;
  syncState: SyncState;
}

export interface Product {
  id: string;
  businessId: string;
  category: string;
  supplierId?: string;
  name: string;
  sku: string;
  barcode: string;
  brand: string;
  model: string;
  purchasePrice: number;
  sellingPrice: number;
  gstRate: number;
  hsnCode: string;
  openingStock: number;
  currentStock: number;
  minStock: number;
  imageUrl?: string;
  isActive: boolean;
  createdAt: string;
  syncState: SyncState;
}

export interface StockMovement {
  id: string;
  businessId: string;
  productId: string;
  productName: string;
  movementType: StockMovementType;
  quantityChange: number;
  previousStock: number;
  newStock: number;
  unitCost: number;
  referenceType: string;
  referenceId?: string;
  note: string;
  createdAt: string;
}

export interface SaleLineItem {
  id: string;
  itemType: 'product' | 'service' | 'repair';
  productId?: string;
  repairJobId?: string;
  description: string;
  hsnSacCode: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  discountAmount: number;
  gstRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
}

export interface SaleInvoice {
  id: string;
  businessId: string;
  invoiceNumber: string;
  invoiceType: InvoiceType;
  customerId?: string;
  customerName: string;
  customerMobile: string;
  customerGstin: string;
  businessGstin: string;
  saleDate: string;
  isInterstate: boolean;
  items: SaleLineItem[];
  subtotal: number;
  itemDiscountTotal: number;
  invoiceDiscount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  additionalCharges: number;
  grandTotal: number;
  amountReceived: number;
  balanceDue: number;
  refundedAmount: number;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  status: SaleStatus;
  notes: string;
  terms: string;
  cancelReason?: string;
  idempotencyKey: string;
  createdAt: string;
  syncState: SyncState;
}

export interface Technician {
  id: string;
  businessId: string;
  name: string;
  mobile: string;
  email: string;
  specialization: string;
  isActive: boolean;
  createdAt: string;
}

export interface RepairPart {
  id: string;
  repairJobId: string;
  productId?: string;
  partName: string;
  quantity: number;
  unitCost: number;
  unitPrice: number;
  totalPrice: number;
  stockDeducted: boolean;
  createdAt: string;
}

export interface RepairStatusEntry {
  id: string;
  oldStatus?: RepairStatus;
  newStatus: RepairStatus;
  note: string;
  createdAt: string;
}

export interface RepairJob {
  id: string;
  businessId: string;
  jobNumber: string;
  customerId?: string;
  customerName: string;
  customerMobile: string;
  printerBrand: string;
  printerModel: string;
  serialNumber: string;
  printerType: string;
  printerCondition: string;
  complaint: string;
  problemDescription: string;
  accessoriesReceived: string;
  technicianId?: string;
  technicianName?: string;
  status: RepairStatus;
  estimatedCost: number;
  laborCharges: number;
  partsTotal: number;
  discountAmount: number;
  finalCost: number;
  advancePayment: number;
  remainingPayment: number;
  expectedDeliveryDate: string;
  deliveredAt?: string;
  notes: string;
  photos: string[];
  parts: RepairPart[];
  history: RepairStatusEntry[];
  idempotencyKey: string;
  createdAt: string;
  syncState: SyncState;
}

export interface PurchaseItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  gstRate: number;
  taxAmount: number;
  totalAmount: number;
}

export interface PurchaseRecord {
  id: string;
  businessId: string;
  supplierId: string;
  supplierName: string;
  purchaseInvoiceNumber: string;
  purchaseDate: string;
  items: PurchaseItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: PaymentStatus;
  status: 'draft' | 'finalized' | 'cancelled';
  notes: string;
  idempotencyKey: string;
  createdAt: string;
  syncState: SyncState;
}

export interface PaymentRecord {
  id: string;
  businessId: string;
  referenceNumber: string;
  partyType: 'customer' | 'supplier';
  partyId?: string;
  partyName: string;
  saleId?: string;
  purchaseId?: string;
  repairJobId?: string;
  direction: 'in' | 'out';
  amount: number;
  paymentMode: PaymentMode;
  paymentDate: string;
  referenceNote: string;
  status: 'completed' | 'reversed' | 'refunded';
  idempotencyKey: string;
  createdAt: string;
  syncState: SyncState;
}

export interface ExpenseRecord {
  id: string;
  businessId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMode: 'cash' | 'upi' | 'bank_transfer';
  expenseDate: string;
  description: string;
  attachmentUrl?: string;
  idempotencyKey: string;
  createdAt: string;
  syncState: SyncState;
}

export interface AppNotification {
  id: string;
  businessId: string;
  type:
    | 'repair_received'
    | 'repair_ready'
    | 'repair_delivered'
    | 'payment_received'
    | 'payment_pending'
    | 'low_stock'
    | 'sync_failure'
    | 'system';
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  idempotencyKey: string;
  entityType: string;
  entityId: string;
  operation: string;
  payload: Record<string, unknown>;
  status: SyncState;
  retryCount: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}
