import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type {
  AppNotification,
  BusinessSettings,
  Customer,
  ExpenseCategory,
  ExpenseRecord,
  InvoiceType,
  PaymentMode,
  PaymentRecord,
  Product,
  PurchaseItem,
  PurchaseRecord,
  RepairJob,
  RepairStatus,
  SaleInvoice,
  StockMovement,
  StockMovementType,
  Supplier,
  SyncQueueItem,
  Technician,
} from '../types/models';
import {
  calculateInvoiceTotals,
  type BillLineInput,
} from '../utils/billingCalculations';
import { formatDateISO, generateUuid, round2 } from '../utils/formatters';
import { processSyncQueue } from '../services/syncEngine';

export const PRODUCT_CATEGORIES = [
  'Printers',
  'Ink',
  'Toner',
  'Cartridges',
  'Printer Accessories',
  'Spare Parts',
  'Cables',
  'Paper',
  'Other Products',
] as const;

export const EXPENSE_CATEGORIES: Array<{
  key: ExpenseCategory;
  label: string;
}> = [
  { key: 'shop_rent', label: 'Shop Rent' },
  { key: 'electricity', label: 'Electricity' },
  { key: 'salary', label: 'Salary' },
  { key: 'transport', label: 'Transport' },
  { key: 'repair_tools', label: 'Repair Tools' },
  { key: 'office_expenses', label: 'Office Expenses' },
  { key: 'other', label: 'Other Expenses' },
];

export const REPAIR_STATUSES: Array<{ key: RepairStatus; label: string }> = [
  { key: 'received', label: 'Received' },
  { key: 'under_inspection', label: 'Under Inspection' },
  { key: 'waiting_for_parts', label: 'Waiting for Parts' },
  { key: 'in_repair', label: 'In Repair' },
  { key: 'ready', label: 'Ready' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
];

function getStorageKey(businessId: string): string {
  return `@pbp_business_data_${businessId}`;
}

function defaultSettings(businessId: string): BusinessSettings {
  return {
    businessId,
    invoicePrefix: 'PBP-',
    nextInvoiceNumber: 1001,
    repairJobPrefix: 'JOB-',
    nextRepairJobNumber: 1001,
    invoiceFooter: 'Thank you for choosing Printer Business Pro!',
    termsAndConditions:
      'Goods once sold will not be taken back. Repair warranty applies to replaced parts only.',
    defaultGstRate: 18,
    defaultInvoiceType: 'gst',
    allowNegativeStock: true,
    currencyCode: 'INR',
    dateFormat: 'DD/MM/YYYY',
    printerPaperSize: '80mm',
    bluetoothPrinterName: '',
    bluetoothPrinterAddress: '',
    notificationsEnabled: true,
  };
}

interface PersistedBusinessData {
  settings: BusinessSettings;
  customers: Customer[];
  suppliers: Supplier[];
  products: Product[];
  stockMovements: StockMovement[];
  sales: SaleInvoice[];
  repairs: RepairJob[];
  purchases: PurchaseRecord[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  technicians: Technician[];
  notifications: AppNotification[];
  syncQueue: SyncQueueItem[];
  lastSyncAt: string | null;
}

export interface BusinessState extends PersistedBusinessData {
  businessId: string | null;
  loaded: boolean;
  isSyncing: boolean;

  loadBusinessData: (businessId: string) => Promise<void>;
  resetInMemory: () => void;

  // Settings
  updateSettings: (patch: Partial<BusinessSettings>) => Promise<void>;

  // Customers
  addCustomer: (
    input: Omit<
      Customer,
      'id' | 'businessId' | 'currentBalance' | 'isArchived' | 'createdAt' | 'syncState'
    >,
  ) => Promise<Customer>;
  updateCustomer: (id: string, patch: Partial<Customer>) => Promise<void>;
  archiveCustomer: (id: string) => Promise<void>;

  // Suppliers
  addSupplier: (
    input: Omit<
      Supplier,
      'id' | 'businessId' | 'currentBalance' | 'isArchived' | 'createdAt' | 'syncState'
    >,
  ) => Promise<Supplier>;
  updateSupplier: (id: string, patch: Partial<Supplier>) => Promise<void>;

  // Products & Inventory
  addProduct: (
    input: Omit<
      Product,
      'id' | 'businessId' | 'currentStock' | 'isActive' | 'createdAt' | 'syncState'
    >,
  ) => Promise<Product>;
  updateProduct: (id: string, patch: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustStock: (params: {
    productId: string;
    movementType: Extract<
      StockMovementType,
      'stock_in' | 'stock_out' | 'adjustment'
    >;
    quantity: number;
    note: string;
  }) => Promise<{ ok: boolean; error?: string }>;

  // Sales & Billing
  finalizeSale: (params: {
    customerId?: string;
    customerName: string;
    customerMobile: string;
    customerGstin: string;
    businessGstin: string;
    invoiceType: InvoiceType;
    saleDate?: string;
    isInterstate: boolean;
    items: BillLineInput[];
    invoiceDiscount: number;
    additionalCharges: number;
    amountReceived: number;
    paymentMode: PaymentMode;
    notes: string;
    terms: string;
  }) => Promise<{ ok: boolean; invoice?: SaleInvoice; error?: string }>;
  cancelSale: (
    saleId: string,
    reason: string,
    refundAmount?: number,
  ) => Promise<{ ok: boolean; error?: string }>;

  // Repair Jobs
  createRepairJob: (input: {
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
    estimatedCost: number;
    advancePayment: number;
    expectedDeliveryDate: string;
    notes: string;
    photos?: string[];
  }) => Promise<RepairJob>;
  updateRepairStatus: (
    jobId: string,
    newStatus: RepairStatus,
    note?: string,
  ) => Promise<void>;
  updateRepairJobDetails: (
    jobId: string,
    patch: Partial<
      Pick<
        RepairJob,
        | 'technicianId'
        | 'technicianName'
        | 'laborCharges'
        | 'discountAmount'
        | 'notes'
        | 'expectedDeliveryDate'
        | 'problemDescription'
      >
    >,
  ) => Promise<void>;
  addRepairPart: (params: {
    jobId: string;
    productId?: string;
    partName: string;
    quantity: number;
    unitPrice: number;
  }) => Promise<{ ok: boolean; error?: string }>;

  // Purchases
  createPurchase: (params: {
    supplierId: string;
    purchaseInvoiceNumber: string;
    purchaseDate: string;
    items: Array<{
      productId: string;
      quantity: number;
      unitPrice: number;
      discountAmount: number;
      gstRate: number;
    }>;
    paidAmount: number;
    paymentMode: PaymentMode;
    notes: string;
  }) => Promise<{ ok: boolean; purchase?: PurchaseRecord; error?: string }>;

  // Payments
  recordPayment: (params: {
    partyType: 'customer' | 'supplier';
    partyId?: string;
    partyName: string;
    saleId?: string;
    purchaseId?: string;
    repairJobId?: string;
    amount: number;
    paymentMode: PaymentMode;
    paymentDate?: string;
    referenceNote: string;
  }) => Promise<PaymentRecord>;

  // Expenses
  addExpense: (params: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    paymentMode: 'cash' | 'upi' | 'bank_transfer';
    expenseDate?: string;
    description: string;
  }) => Promise<ExpenseRecord>;
  updateExpense: (id: string, patch: Partial<ExpenseRecord>) => Promise<void>;

  // Technicians
  addTechnician: (params: {
    name: string;
    mobile: string;
    email: string;
    specialization: string;
  }) => Promise<Technician>;

  // Notifications
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  // Sync
  syncNow: () => Promise<{ synced: number; failed: number; offline: boolean }>;
  retryFailedSync: () => Promise<{
    synced: number;
    failed: number;
    offline: boolean;
  }>;
}

const emptyBusinessState = (businessId = ''): PersistedBusinessData => ({
  settings: defaultSettings(businessId),
  customers: [],
  suppliers: [],
  products: [],
  stockMovements: [],
  sales: [],
  repairs: [],
  purchases: [],
  payments: [],
  expenses: [],
  technicians: [],
  notifications: [],
  syncQueue: [],
  lastSyncAt: null,
});

async function persistCurrent(state: BusinessState): Promise<void> {
  if (!state.businessId) {
    return;
  }
  const snapshot: PersistedBusinessData = {
    settings: state.settings,
    customers: state.customers,
    suppliers: state.suppliers,
    products: state.products,
    stockMovements: state.stockMovements,
    sales: state.sales,
    repairs: state.repairs,
    purchases: state.purchases,
    payments: state.payments,
    expenses: state.expenses,
    technicians: state.technicians,
    notifications: state.notifications,
    syncQueue: state.syncQueue,
    lastSyncAt: state.lastSyncAt,
  };
  await AsyncStorage.setItem(
    getStorageKey(state.businessId),
    JSON.stringify(snapshot),
  );
}

function makeQueueItem(
  entityType: string,
  entityId: string,
  operation: string,
  payload: Record<string, unknown>,
  idempotencyKey = generateUuid(),
): SyncQueueItem {
  const now = new Date().toISOString();
  return {
    id: generateUuid(),
    idempotencyKey,
    entityType,
    entityId,
    operation,
    payload,
    status: 'pending',
    retryCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export const useBusinessStore = create<BusinessState>((set, get) => ({
  ...emptyBusinessState(),
  businessId: null,
  loaded: false,
  isSyncing: false,

  loadBusinessData: async businessId => {
    try {
      const raw = await AsyncStorage.getItem(getStorageKey(businessId));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedBusinessData>;
        set({
          ...emptyBusinessState(businessId),
          ...parsed,
          settings: {
            ...defaultSettings(businessId),
            ...(parsed.settings ?? {}),
            businessId,
          },
          businessId,
          loaded: true,
        });
        return;
      }
    } catch {
      // Fall back to fresh empty state for this business
    }
    const fresh = emptyBusinessState(businessId);
    set({ ...fresh, businessId, loaded: true });
    await persistCurrent(get());
  },

  resetInMemory: () =>
    set({ ...emptyBusinessState(), businessId: null, loaded: false }),

  updateSettings: async patch => {
    set(state => ({
      settings: { ...state.settings, ...patch },
    }));
    await persistCurrent(get());
  },

  addCustomer: async input => {
    const businessId = get().businessId ?? 'local';
    const customer: Customer = {
      ...input,
      id: generateUuid(),
      businessId,
      openingBalance: round2(input.openingBalance),
      currentBalance: round2(input.openingBalance),
      isArchived: false,
      createdAt: new Date().toISOString(),
      syncState: 'pending',
    };
    const q = makeQueueItem('customers', customer.id, 'upsert', {
      id: customer.id,
      name: customer.name,
      mobile: customer.mobile,
      email: customer.email,
      address: customer.address,
      gstin: customer.gstin,
      business_name: customer.businessName,
      opening_balance: customer.openingBalance,
      current_balance: customer.currentBalance,
      notes: customer.notes,
    });
    set(state => ({
      customers: [customer, ...state.customers],
      syncQueue: [q, ...state.syncQueue],
    }));
    await persistCurrent(get());
    return customer;
  },

  updateCustomer: async (id, patch) => {
    set(state => ({
      customers: state.customers.map(c =>
        c.id === id ? { ...c, ...patch, syncState: 'pending' } : c,
      ),
    }));
    await persistCurrent(get());
  },

  archiveCustomer: async id => {
    set(state => ({
      customers: state.customers.map(c =>
        c.id === id ? { ...c, isArchived: true, syncState: 'pending' } : c,
      ),
    }));
    await persistCurrent(get());
  },

  addSupplier: async input => {
    const businessId = get().businessId ?? 'local';
    const supplier: Supplier = {
      ...input,
      id: generateUuid(),
      businessId,
      openingBalance: round2(input.openingBalance),
      currentBalance: round2(input.openingBalance),
      isArchived: false,
      createdAt: new Date().toISOString(),
      syncState: 'pending',
    };
    const q = makeQueueItem('suppliers', supplier.id, 'upsert', {
      id: supplier.id,
      name: supplier.name,
      contact_person: supplier.contactPerson,
      mobile: supplier.mobile,
      email: supplier.email,
      address: supplier.address,
      gstin: supplier.gstin,
      opening_balance: supplier.openingBalance,
      current_balance: supplier.currentBalance,
      notes: supplier.notes,
    });
    set(state => ({
      suppliers: [supplier, ...state.suppliers],
      syncQueue: [q, ...state.syncQueue],
    }));
    await persistCurrent(get());
    return supplier;
  },

  updateSupplier: async (id, patch) => {
    set(state => ({
      suppliers: state.suppliers.map(s =>
        s.id === id ? { ...s, ...patch, syncState: 'pending' } : s,
      ),
    }));
    await persistCurrent(get());
  },

  addProduct: async input => {
    const businessId = get().businessId ?? 'local';
    const now = new Date().toISOString();
    const product: Product = {
      ...input,
      id: generateUuid(),
      businessId,
      purchasePrice: round2(input.purchasePrice),
      sellingPrice: round2(input.sellingPrice),
      currentStock: input.openingStock,
      isActive: true,
      createdAt: now,
      syncState: 'pending',
    };

    const openingMovement: StockMovement[] =
      product.openingStock > 0
        ? [
            {
              id: generateUuid(),
              businessId,
              productId: product.id,
              productName: product.name,
              movementType: 'opening',
              quantityChange: product.openingStock,
              previousStock: 0,
              newStock: product.openingStock,
              unitCost: product.purchasePrice,
              referenceType: 'product',
              referenceId: product.id,
              note: 'Opening stock',
              createdAt: now,
            },
          ]
        : [];

    const q = makeQueueItem('products', product.id, 'upsert', {
      id: product.id,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      brand: product.brand,
      model: product.model,
      purchase_price: product.purchasePrice,
      selling_price: product.sellingPrice,
      gst_rate: product.gstRate,
      hsn_code: product.hsnCode,
      opening_stock: product.openingStock,
      current_stock: product.currentStock,
      min_stock: product.minStock,
    });

    set(state => ({
      products: [product, ...state.products],
      stockMovements: [...openingMovement, ...state.stockMovements],
      syncQueue: [q, ...state.syncQueue],
    }));
    await persistCurrent(get());
    return product;
  },

  updateProduct: async (id, patch) => {
    set(state => ({
      products: state.products.map(p =>
        p.id === id ? { ...p, ...patch, syncState: 'pending' } : p,
      ),
    }));
    await persistCurrent(get());
  },

  deleteProduct: async id => {
    set(state => ({
      products: state.products.map(p =>
        p.id === id ? { ...p, isActive: false, syncState: 'pending' } : p,
      ),
    }));
    await persistCurrent(get());
  },

  adjustStock: async ({ productId, movementType, quantity, note }) => {
    const state = get();
    const product = state.products.find(p => p.id === productId);
    if (!product) {
      return { ok: false, error: 'Product not found.' };
    }
    if (quantity === 0) {
      return { ok: false, error: 'Quantity must be non-zero.' };
    }

    const delta =
      movementType === 'stock_in'
        ? Math.abs(quantity)
        : movementType === 'stock_out'
        ? -Math.abs(quantity)
        : quantity;

    const newStock = round2(product.currentStock + delta);
    if (newStock < 0 && !state.settings.allowNegativeStock) {
      return {
        ok: false,
        error: `Cannot reduce stock below 0 (available: ${product.currentStock}). Enable negative stock in Settings if explicitly permitted.`,
      };
    }

    const now = new Date().toISOString();
    const movement: StockMovement = {
      id: generateUuid(),
      businessId: state.businessId ?? 'local',
      productId: product.id,
      productName: product.name,
      movementType,
      quantityChange: delta,
      previousStock: product.currentStock,
      newStock,
      unitCost: product.purchasePrice,
      referenceType: 'manual',
      note: note.trim() || `Manual ${movementType.replace('_', ' ')}`,
      createdAt: now,
    };

    const lowStockAlert: AppNotification[] =
      newStock <= product.minStock
        ? [
            {
              id: generateUuid(),
              businessId: state.businessId ?? 'local',
              type: 'low_stock',
              title: 'Low Stock Alert',
              body: `${product.name} stock is ${newStock} (minimum: ${product.minStock}).`,
              isRead: false,
              createdAt: now,
            },
          ]
        : [];

    set(prev => ({
      products: prev.products.map(p =>
        p.id === productId ? { ...p, currentStock: newStock, syncState: 'pending' } : p,
      ),
      stockMovements: [movement, ...prev.stockMovements],
      notifications: [...lowStockAlert, ...prev.notifications],
    }));
    await persistCurrent(get());
    return { ok: true };
  },

  finalizeSale: async params => {
    const state = get();
    const businessId = state.businessId ?? 'local';

    if (params.items.length === 0) {
      return { ok: false, error: 'Add at least one product or repair service item.' };
    }

    // Validate stock availability before committing
    const requestedByProduct = new Map<string, number>();
    for (const item of params.items) {
      if (item.itemType === 'product' && item.productId) {
        requestedByProduct.set(
          item.productId,
          (requestedByProduct.get(item.productId) ?? 0) + item.quantity,
        );
      }
    }

    for (const [productId, reqQty] of requestedByProduct.entries()) {
      const product = state.products.find(p => p.id === productId);
      if (!product) {
        return { ok: false, error: 'Selected product no longer exists.' };
      }
      if (
        product.currentStock - reqQty < 0 &&
        !state.settings.allowNegativeStock
      ) {
        return {
          ok: false,
          error: `Insufficient stock for ${product.name} (Available: ${product.currentStock}, Requested: ${reqQty}).`,
        };
      }
    }

    // Unique sequential invoice number (prevent duplicates)
    let nextNum = state.settings.nextInvoiceNumber;
    let invoiceNumber = `${state.settings.invoicePrefix}${String(nextNum).padStart(4, '0')}`;
    while (state.sales.some(s => s.invoiceNumber === invoiceNumber)) {
      nextNum += 1;
      invoiceNumber = `${state.settings.invoicePrefix}${String(nextNum).padStart(4, '0')}`;
    }

    const calc = calculateInvoiceTotals({
      items: params.items,
      invoiceType: params.invoiceType,
      isInterstate: params.isInterstate,
      invoiceDiscount: params.invoiceDiscount,
      additionalCharges: params.additionalCharges,
      amountReceived: params.amountReceived,
    });

    const now = new Date().toISOString();
    const saleDate = params.saleDate || formatDateISO();
    const idempotencyKey = generateUuid();
    const paymentStatus =
      calc.balanceDue <= 0
        ? 'paid'
        : calc.amountReceived > 0
        ? 'partial'
        : 'unpaid';

    const invoice: SaleInvoice = {
      id: generateUuid(),
      businessId,
      invoiceNumber,
      invoiceType: params.invoiceType,
      customerId: params.customerId,
      customerName: params.customerName.trim() || 'Walk-in Customer',
      customerMobile: params.customerMobile.trim(),
      customerGstin: params.customerGstin.trim().toUpperCase(),
      businessGstin: params.businessGstin.trim().toUpperCase(),
      saleDate,
      isInterstate: params.isInterstate,
      items: calc.items,
      subtotal: calc.subtotal,
      itemDiscountTotal: calc.itemDiscountTotal,
      invoiceDiscount: calc.invoiceDiscount,
      taxableAmount: calc.taxableAmount,
      cgstAmount: calc.cgstAmount,
      sgstAmount: calc.sgstAmount,
      igstAmount: calc.igstAmount,
      totalTax: calc.totalTax,
      additionalCharges: calc.additionalCharges,
      grandTotal: calc.grandTotal,
      amountReceived: calc.amountReceived,
      balanceDue: calc.balanceDue,
      refundedAmount: 0,
      paymentMode: params.paymentMode,
      paymentStatus,
      status: 'finalized',
      notes: params.notes.trim(),
      terms: params.terms.trim() || state.settings.termsAndConditions,
      idempotencyKey,
      createdAt: now,
      syncState: 'pending',
    };

    // Deduct stock + generate stock movements & low stock alerts
    const newMovements: StockMovement[] = [];
    const newAlerts: AppNotification[] = [];
    const updatedProducts = state.products.map(p => {
      const deducted = requestedByProduct.get(p.id);
      if (!deducted) {
        return p;
      }
      const nextStock = round2(p.currentStock - deducted);
      newMovements.push({
        id: generateUuid(),
        businessId,
        productId: p.id,
        productName: p.name,
        movementType: 'sale',
        quantityChange: -deducted,
        previousStock: p.currentStock,
        newStock: nextStock,
        unitCost: p.purchasePrice,
        referenceType: 'sale',
        referenceId: invoice.id,
        note: `Sold on ${invoice.invoiceNumber}`,
        createdAt: now,
      });
      if (nextStock <= p.minStock) {
        newAlerts.push({
          id: generateUuid(),
          businessId,
          type: 'low_stock',
          title: 'Low Stock Alert',
          body: `${p.name} dropped to ${nextStock} units after ${invoice.invoiceNumber}.`,
          isRead: false,
          createdAt: now,
        });
      }
      return { ...p, currentStock: nextStock, syncState: 'pending' as const };
    });

    const newPayments: PaymentRecord[] =
      calc.amountReceived > 0
        ? [
            {
              id: generateUuid(),
              businessId,
              referenceNumber: `PAY-${invoiceNumber}`,
              partyType: 'customer',
              partyId: params.customerId,
              partyName: invoice.customerName,
              saleId: invoice.id,
              direction: 'in',
              amount: calc.amountReceived,
              paymentMode: params.paymentMode,
              paymentDate: saleDate,
              referenceNote: `Payment against ${invoiceNumber}`,
              status: 'completed',
              idempotencyKey: generateUuid(),
              createdAt: now,
              syncState: 'pending',
            },
          ]
        : [];

    if (calc.amountReceived > 0) {
      newAlerts.push({
        id: generateUuid(),
        businessId,
        type: 'payment_received',
        title: 'Payment Received',
        body: `Received ₹${calc.amountReceived.toLocaleString('en-IN')} for ${invoiceNumber}.`,
        isRead: false,
        createdAt: now,
      });
    }

    if (calc.balanceDue > 0) {
      newAlerts.push({
        id: generateUuid(),
        businessId,
        type: 'payment_pending',
        title: `Payment Pending • ${invoice.customerName}`,
        body: `₹${calc.balanceDue.toLocaleString('en-IN')} baki hai on Bill ${invoiceNumber}.`,
        isRead: false,
        createdAt: now,
      });
    }

    const updatedCustomers =
      params.customerId && calc.balanceDue > 0
        ? state.customers.map(c =>
            c.id === params.customerId
              ? {
                  ...c,
                  currentBalance: round2(c.currentBalance + calc.balanceDue),
                }
              : c,
          )
        : state.customers;

    const q = makeQueueItem(
      'sales',
      invoice.id,
      'finalize_sale',
      {
        invoice_number: invoice.invoiceNumber,
        invoice_type: invoice.invoiceType,
        customer_id: invoice.customerId ?? '',
        customer_name: invoice.customerName,
        customer_mobile: invoice.customerMobile,
        customer_gstin: invoice.customerGstin,
        business_gstin: invoice.businessGstin,
        sale_date: invoice.saleDate,
        is_interstate: invoice.isInterstate,
        subtotal: invoice.subtotal,
        item_discount_total: invoice.itemDiscountTotal,
        invoice_discount: invoice.invoiceDiscount,
        taxable_amount: invoice.taxableAmount,
        cgst_amount: invoice.cgstAmount,
        sgst_amount: invoice.sgstAmount,
        igst_amount: invoice.igstAmount,
        total_tax: invoice.totalTax,
        additional_charges: invoice.additionalCharges,
        grand_total: invoice.grandTotal,
        amount_received: invoice.amountReceived,
        payment_mode: invoice.paymentMode,
        notes: invoice.notes,
        terms: invoice.terms,
        items: invoice.items.map(i => ({
          item_type: i.itemType,
          product_id: i.productId ?? '',
          repair_job_id: i.repairJobId ?? '',
          description: i.description,
          hsn_sac_code: i.hsnSacCode,
          quantity: i.quantity,
          unit_price: i.unitPrice,
          cost_price: i.costPrice,
          discount_amount: i.discountAmount,
          gst_rate: i.gstRate,
          taxable_amount: i.taxableAmount,
          cgst_amount: i.cgstAmount,
          sgst_amount: i.sgstAmount,
          igst_amount: i.igstAmount,
          line_total: i.lineTotal,
        })),
      },
      idempotencyKey,
    );

    set(prev => ({
      sales: [invoice, ...prev.sales],
      products: updatedProducts,
      customers: updatedCustomers,
      stockMovements: [...newMovements, ...prev.stockMovements],
      payments: [...newPayments, ...prev.payments],
      notifications: [...newAlerts, ...prev.notifications],
      settings: {
        ...prev.settings,
        nextInvoiceNumber: nextNum + 1,
      },
      syncQueue: [q, ...prev.syncQueue],
    }));

    await persistCurrent(get());
    return { ok: true, invoice };
  },

  cancelSale: async (saleId, reason, refundAmount = 0) => {
    const state = get();
    const sale = state.sales.find(s => s.id === saleId);
    if (!sale) {
      return { ok: false, error: 'Invoice not found.' };
    }
    if (sale.status !== 'finalized') {
      return { ok: false, error: 'Only finalized invoices can be cancelled.' };
    }

    const now = new Date().toISOString();
    const restoreMovements: StockMovement[] = [];
    const restoreMap = new Map<string, number>();

    for (const item of sale.items) {
      if (item.itemType === 'product' && item.productId) {
        restoreMap.set(
          item.productId,
          (restoreMap.get(item.productId) ?? 0) + item.quantity,
        );
      }
    }

    const updatedProducts = state.products.map(p => {
      const qty = restoreMap.get(p.id);
      if (!qty) {
        return p;
      }
      const nextStock = round2(p.currentStock + qty);
      restoreMovements.push({
        id: generateUuid(),
        businessId: state.businessId ?? 'local',
        productId: p.id,
        productName: p.name,
        movementType: 'sale_cancel',
        quantityChange: qty,
        previousStock: p.currentStock,
        newStock: nextStock,
        unitCost: p.purchasePrice,
        referenceType: 'sale_cancel',
        referenceId: sale.id,
        note: `Restored from cancelled ${sale.invoiceNumber}`,
        createdAt: now,
      });
      return { ...p, currentStock: nextStock };
    });

    const safeRefund = Math.min(sale.amountReceived, Math.max(0, round2(refundAmount)));
    const nextStatus = safeRefund > 0 ? 'refunded' : 'cancelled';

    const updatedCustomers =
      sale.customerId && sale.balanceDue > 0
        ? state.customers.map(c =>
            c.id === sale.customerId
              ? {
                  ...c,
                  currentBalance: round2(
                    Math.max(0, c.currentBalance - sale.balanceDue),
                  ),
                }
              : c,
          )
        : state.customers;

    set(prev => ({
      sales: prev.sales.map(s =>
        s.id === saleId
          ? {
              ...s,
              status: nextStatus,
              refundedAmount: safeRefund,
              cancelReason: reason.trim() || 'Cancelled',
              syncState: 'pending',
            }
          : s,
      ),
      products: updatedProducts,
      customers: updatedCustomers,
      stockMovements: [...restoreMovements, ...prev.stockMovements],
    }));

    await persistCurrent(get());
    return { ok: true };
  },

  createRepairJob: async input => {
    const state = get();
    const businessId = state.businessId ?? 'local';
    let nextNum = state.settings.nextRepairJobNumber;
    let jobNumber = `${state.settings.repairJobPrefix}${String(nextNum).padStart(4, '0')}`;
    while (state.repairs.some(r => r.jobNumber === jobNumber)) {
      nextNum += 1;
      jobNumber = `${state.settings.repairJobPrefix}${String(nextNum).padStart(4, '0')}`;
    }

    const tech = state.technicians.find(t => t.id === input.technicianId);
    const now = new Date().toISOString();
    const estimated = round2(Math.max(0, input.estimatedCost));
    const advance = round2(Math.max(0, input.advancePayment));
    const remaining = round2(Math.max(0, estimated - advance));
    const idempotencyKey = generateUuid();

    const job: RepairJob = {
      id: generateUuid(),
      businessId,
      jobNumber,
      customerId: input.customerId,
      customerName: input.customerName.trim(),
      customerMobile: input.customerMobile.trim(),
      printerBrand: input.printerBrand.trim(),
      printerModel: input.printerModel.trim(),
      serialNumber: input.serialNumber.trim(),
      printerType: input.printerType.trim() || 'Inkjet',
      printerCondition: input.printerCondition.trim(),
      complaint: input.complaint.trim(),
      problemDescription: input.problemDescription.trim(),
      accessoriesReceived: input.accessoriesReceived.trim(),
      technicianId: tech?.id,
      technicianName: tech?.name,
      status: 'received',
      estimatedCost: estimated,
      laborCharges: estimated,
      partsTotal: 0,
      discountAmount: 0,
      finalCost: estimated,
      advancePayment: advance,
      remainingPayment: remaining,
      expectedDeliveryDate: input.expectedDeliveryDate || formatDateISO(),
      notes: input.notes.trim(),
      photos: input.photos ?? [],
      parts: [],
      history: [
        {
          id: generateUuid(),
          newStatus: 'received',
          note: 'Printer received & job card generated',
          createdAt: now,
        },
      ],
      idempotencyKey,
      createdAt: now,
      syncState: 'pending',
    };

    const advancePaymentRec: PaymentRecord[] =
      advance > 0
        ? [
            {
              id: generateUuid(),
              businessId,
              referenceNumber: `ADV-${jobNumber}`,
              partyType: 'customer',
              partyId: input.customerId,
              partyName: job.customerName,
              repairJobId: job.id,
              direction: 'in',
              amount: advance,
              paymentMode: 'cash',
              paymentDate: formatDateISO(),
              referenceNote: `Repair advance for ${jobNumber}`,
              status: 'completed',
              idempotencyKey: generateUuid(),
              createdAt: now,
              syncState: 'pending',
            },
          ]
        : [];

    const jobAlerts: AppNotification[] = [
      {
        id: generateUuid(),
        businessId,
        type: 'repair_received',
        title: `Repair Job ${jobNumber} Created`,
        body: `${job.printerBrand} ${job.printerModel} received from ${job.customerName}.`,
        isRead: false,
        createdAt: now,
      },
      ...(remaining > 0
        ? [
            {
              id: generateUuid(),
              businessId,
              type: 'payment_pending' as const,
              title: `Repair Payment Pending • ${job.customerName}`,
              body: `₹${remaining.toLocaleString('en-IN')} baki hai for ${jobNumber}.`,
              isRead: false,
              createdAt: now,
            },
          ]
        : []),
    ];

    const q = makeQueueItem(
      'repair_jobs',
      job.id,
      'create_repair_job',
      {
        job_number: job.jobNumber,
        customer_id: job.customerId ?? '',
        customer_name: job.customerName,
        customer_mobile: job.customerMobile,
        printer_brand: job.printerBrand,
        printer_model: job.printerModel,
        serial_number: job.serialNumber,
        printer_type: job.printerType,
        printer_condition: job.printerCondition,
        complaint: job.complaint,
        problem_description: job.problemDescription,
        accessories_received: job.accessoriesReceived,
        technician_id: job.technicianId ?? '',
        estimated_cost: job.estimatedCost,
        advance_payment: job.advancePayment,
        expected_delivery_date: job.expectedDeliveryDate,
        notes: job.notes,
      },
      idempotencyKey,
    );

    set(prev => ({
      repairs: [job, ...prev.repairs],
      payments: [...advancePaymentRec, ...prev.payments],
      notifications: [...jobAlerts, ...prev.notifications],
      settings: { ...prev.settings, nextRepairJobNumber: nextNum + 1 },
      syncQueue: [q, ...prev.syncQueue],
    }));

    await persistCurrent(get());
    return job;
  },

  updateRepairStatus: async (jobId, newStatus, note = '') => {
    const state = get();
    const job = state.repairs.find(r => r.id === jobId);
    if (!job || job.status === newStatus) {
      return;
    }
    const now = new Date().toISOString();
    const extraNotif: AppNotification[] =
      newStatus === 'ready' || newStatus === 'delivered'
        ? [
            {
              id: generateUuid(),
              businessId: state.businessId ?? 'local',
              type: newStatus === 'ready' ? 'repair_ready' : 'repair_delivered',
              title:
                newStatus === 'ready'
                  ? `${job.jobNumber} Ready for Delivery`
                  : `${job.jobNumber} Delivered`,
              body: `${job.printerBrand} ${job.printerModel} (${job.customerName}) marked ${newStatus}.`,
              isRead: false,
              createdAt: now,
            },
          ]
        : [];

    set(prev => ({
      repairs: prev.repairs.map(r =>
        r.id === jobId
          ? {
              ...r,
              status: newStatus,
              deliveredAt: newStatus === 'delivered' ? now : r.deliveredAt,
              history: [
                {
                  id: generateUuid(),
                  oldStatus: r.status,
                  newStatus,
                  note: note.trim() || `Status updated to ${newStatus.replace(/_/g, ' ')}`,
                  createdAt: now,
                },
                ...r.history,
              ],
              syncState: 'pending',
            }
          : r,
      ),
      notifications: [...extraNotif, ...prev.notifications],
    }));
    await persistCurrent(get());
  },

  updateRepairJobDetails: async (jobId, patch) => {
    set(prev => ({
      repairs: prev.repairs.map(r => {
        if (r.id !== jobId) {
          return r;
        }
        const labor =
          patch.laborCharges !== undefined
            ? round2(Math.max(0, patch.laborCharges))
            : r.laborCharges;
        const discount =
          patch.discountAmount !== undefined
            ? round2(Math.max(0, patch.discountAmount))
            : r.discountAmount;
        const finalCost = round2(Math.max(0, r.partsTotal + labor - discount));
        const remainingPayment = round2(
          Math.max(0, finalCost - r.advancePayment),
        );
        return {
          ...r,
          ...patch,
          laborCharges: labor,
          discountAmount: discount,
          finalCost,
          remainingPayment,
          syncState: 'pending',
        };
      }),
    }));
    await persistCurrent(get());
  },

  addRepairPart: async ({ jobId, productId, partName, quantity, unitPrice }) => {
    const state = get();
    const job = state.repairs.find(r => r.id === jobId);
    if (!job) {
      return { ok: false, error: 'Repair job not found.' };
    }
    if (quantity <= 0) {
      return { ok: false, error: 'Quantity must be greater than 0.' };
    }

    let unitCost = 0;
    let updatedProducts = state.products;
    const movements: StockMovement[] = [];
    const now = new Date().toISOString();

    if (productId) {
      const product = state.products.find(p => p.id === productId);
      if (!product) {
        return { ok: false, error: 'Selected spare part not found in inventory.' };
      }
      const nextStock = round2(product.currentStock - quantity);
      if (nextStock < 0 && !state.settings.allowNegativeStock) {
        return {
          ok: false,
          error: `Insufficient stock for ${product.name} (Available: ${product.currentStock}).`,
        };
      }
      unitCost = product.purchasePrice;
      updatedProducts = state.products.map(p =>
        p.id === productId ? { ...p, currentStock: nextStock } : p,
      );
      movements.push({
        id: generateUuid(),
        businessId: state.businessId ?? 'local',
        productId: product.id,
        productName: product.name,
        movementType: 'repair_part',
        quantityChange: -quantity,
        previousStock: product.currentStock,
        newStock: nextStock,
        unitCost,
        referenceType: 'repair_job',
        referenceId: job.id,
        note: `Spare part used in ${job.jobNumber}`,
        createdAt: now,
      });
    }

    const totalPrice = round2(quantity * unitPrice);
    const newPart = {
      id: generateUuid(),
      repairJobId: job.id,
      productId,
      partName: partName.trim(),
      quantity,
      unitCost,
      unitPrice: round2(unitPrice),
      totalPrice,
      stockDeducted: Boolean(productId),
      createdAt: now,
    };

    const nextPartsTotal = round2(job.partsTotal + totalPrice);
    const nextFinalCost = round2(
      Math.max(0, nextPartsTotal + job.laborCharges - job.discountAmount),
    );
    const nextRemaining = round2(
      Math.max(0, nextFinalCost - job.advancePayment),
    );

    set(prev => ({
      products: updatedProducts,
      stockMovements: [...movements, ...prev.stockMovements],
      repairs: prev.repairs.map(r =>
        r.id === jobId
          ? {
              ...r,
              parts: [...r.parts, newPart],
              partsTotal: nextPartsTotal,
              finalCost: nextFinalCost,
              remainingPayment: nextRemaining,
              syncState: 'pending',
            }
          : r,
      ),
    }));

    await persistCurrent(get());
    return { ok: true };
  },

  createPurchase: async params => {
    const state = get();
    const businessId = state.businessId ?? 'local';
    const supplier = state.suppliers.find(s => s.id === params.supplierId);
    if (!supplier) {
      return { ok: false, error: 'Please select a supplier.' };
    }
    if (params.items.length === 0) {
      return { ok: false, error: 'Add at least one product to purchase.' };
    }

    const now = new Date().toISOString();
    const purchaseItems: PurchaseItem[] = [];
    let subtotal = 0;
    let discountAmount = 0;
    let taxAmount = 0;

    for (const raw of params.items) {
      const product = state.products.find(p => p.id === raw.productId);
      if (!product) {
        return { ok: false, error: 'One of the selected products does not exist.' };
      }
      const lineGross = round2(raw.quantity * raw.unitPrice);
      const lineDisc = Math.min(lineGross, Math.max(0, round2(raw.discountAmount)));
      const taxable = round2(lineGross - lineDisc);
      const tax = round2((taxable * raw.gstRate) / 100);
      const total = round2(taxable + tax);

      subtotal = round2(subtotal + lineGross);
      discountAmount = round2(discountAmount + lineDisc);
      taxAmount = round2(taxAmount + tax);

      purchaseItems.push({
        id: generateUuid(),
        productId: product.id,
        productName: product.name,
        quantity: raw.quantity,
        unitPrice: round2(raw.unitPrice),
        discountAmount: lineDisc,
        gstRate: raw.gstRate,
        taxAmount: tax,
        totalAmount: total,
      });
    }

    const totalAmount = round2(subtotal - discountAmount + taxAmount);
    const paidAmount = Math.min(totalAmount, Math.max(0, round2(params.paidAmount)));
    const dueAmount = round2(Math.max(0, totalAmount - paidAmount));
    const paymentStatus =
      dueAmount <= 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';
    const idempotencyKey = generateUuid();

    const purchase: PurchaseRecord = {
      id: generateUuid(),
      businessId,
      supplierId: supplier.id,
      supplierName: supplier.name,
      purchaseInvoiceNumber:
        params.purchaseInvoiceNumber.trim() || `PUR-${Date.now().toString().slice(-5)}`,
      purchaseDate: params.purchaseDate || formatDateISO(),
      items: purchaseItems,
      subtotal,
      discountAmount,
      taxAmount,
      totalAmount,
      paidAmount,
      dueAmount,
      paymentStatus,
      status: 'finalized',
      notes: params.notes.trim(),
      idempotencyKey,
      createdAt: now,
      syncState: 'pending',
    };

    // Increase product stock automatically
    const addMap = new Map<string, { qty: number; cost: number }>();
    for (const item of purchaseItems) {
      const prev = addMap.get(item.productId);
      addMap.set(item.productId, {
        qty: (prev?.qty ?? 0) + item.quantity,
        cost: item.unitPrice,
      });
    }

    const newMovements: StockMovement[] = [];
    const updatedProducts = state.products.map(p => {
      const entry = addMap.get(p.id);
      if (!entry) {
        return p;
      }
      const nextStock = round2(p.currentStock + entry.qty);
      newMovements.push({
        id: generateUuid(),
        businessId,
        productId: p.id,
        productName: p.name,
        movementType: 'purchase',
        quantityChange: entry.qty,
        previousStock: p.currentStock,
        newStock: nextStock,
        unitCost: entry.cost,
        referenceType: 'purchase',
        referenceId: purchase.id,
        note: `Purchased via ${purchase.purchaseInvoiceNumber}`,
        createdAt: now,
      });
      return {
        ...p,
        currentStock: nextStock,
        purchasePrice: entry.cost,
        syncState: 'pending' as const,
      };
    });

    const updatedSuppliers =
      dueAmount > 0
        ? state.suppliers.map(s =>
            s.id === supplier.id
              ? { ...s, currentBalance: round2(s.currentBalance + dueAmount) }
              : s,
          )
        : state.suppliers;

    const newPayments: PaymentRecord[] =
      paidAmount > 0
        ? [
            {
              id: generateUuid(),
              businessId,
              referenceNumber: `SUP-${purchase.purchaseInvoiceNumber}`,
              partyType: 'supplier',
              partyId: supplier.id,
              partyName: supplier.name,
              purchaseId: purchase.id,
              direction: 'out',
              amount: paidAmount,
              paymentMode: params.paymentMode,
              paymentDate: purchase.purchaseDate,
              referenceNote: `Purchase payment ${purchase.purchaseInvoiceNumber}`,
              status: 'completed',
              idempotencyKey: generateUuid(),
              createdAt: now,
              syncState: 'pending',
            },
          ]
        : [];

    const q = makeQueueItem(
      'purchases',
      purchase.id,
      'finalize_purchase',
      {
        supplier_id: purchase.supplierId,
        purchase_invoice_number: purchase.purchaseInvoiceNumber,
        purchase_date: purchase.purchaseDate,
        subtotal: purchase.subtotal,
        discount_amount: purchase.discountAmount,
        tax_amount: purchase.taxAmount,
        total_amount: purchase.totalAmount,
        paid_amount: purchase.paidAmount,
        payment_mode: params.paymentMode,
        notes: purchase.notes,
        items: purchase.items.map(i => ({
          product_id: i.productId,
          product_name: i.productName,
          quantity: i.quantity,
          unit_price: i.unitPrice,
          discount_amount: i.discountAmount,
          gst_rate: i.gstRate,
          tax_amount: i.taxAmount,
          total_amount: i.totalAmount,
        })),
      },
      idempotencyKey,
    );

    set(prev => ({
      purchases: [purchase, ...prev.purchases],
      products: updatedProducts,
      suppliers: updatedSuppliers,
      stockMovements: [...newMovements, ...prev.stockMovements],
      payments: [...newPayments, ...prev.payments],
      syncQueue: [q, ...prev.syncQueue],
    }));

    await persistCurrent(get());
    return { ok: true, purchase };
  },

  recordPayment: async params => {
    const state = get();
    const businessId = state.businessId ?? 'local';
    const now = new Date().toISOString();
    const amount = round2(Math.max(0, params.amount));
    const direction = params.partyType === 'customer' ? 'in' : 'out';
    const refNo = `${direction === 'in' ? 'RCPT' : 'PYMT'}-${String(
      state.payments.length + 1001,
    )}`;

    const payment: PaymentRecord = {
      id: generateUuid(),
      businessId,
      referenceNumber: refNo,
      partyType: params.partyType,
      partyId: params.partyId,
      partyName: params.partyName.trim(),
      saleId: params.saleId,
      purchaseId: params.purchaseId,
      repairJobId: params.repairJobId,
      direction,
      amount,
      paymentMode: params.paymentMode,
      paymentDate: params.paymentDate || formatDateISO(),
      referenceNote: params.referenceNote.trim(),
      status: 'completed',
      idempotencyKey: generateUuid(),
      createdAt: now,
      syncState: 'pending',
    };

    const updatedCustomers =
      params.partyType === 'customer' && params.partyId
        ? state.customers.map(c =>
            c.id === params.partyId
              ? {
                  ...c,
                  currentBalance: round2(Math.max(0, c.currentBalance - amount)),
                }
              : c,
          )
        : state.customers;

    const updatedSuppliers =
      params.partyType === 'supplier' && params.partyId
        ? state.suppliers.map(s =>
            s.id === params.partyId
              ? {
                  ...s,
                  currentBalance: round2(Math.max(0, s.currentBalance - amount)),
                }
              : s,
          )
        : state.suppliers;

    const updatedSales = params.saleId
      ? state.sales.map(s => {
          if (s.id !== params.saleId) {
            return s;
          }
          const received = round2(Math.min(s.grandTotal, s.amountReceived + amount));
          const due = round2(Math.max(0, s.grandTotal - received));
          return {
            ...s,
            amountReceived: received,
            balanceDue: due,
            paymentStatus: (due <= 0 ? 'paid' : 'partial') as 'paid' | 'partial',
          };
        })
      : state.sales;

    const updatedRepairs = params.repairJobId
      ? state.repairs.map(r => {
          if (r.id !== params.repairJobId) {
            return r;
          }
          const nextAdv = round2(r.advancePayment + amount);
          const nextRem = round2(Math.max(0, r.finalCost - nextAdv));
          return { ...r, advancePayment: nextAdv, remainingPayment: nextRem };
        })
      : state.repairs;

    const notif: AppNotification = {
      id: generateUuid(),
      businessId,
      type: 'payment_received',
      title: direction === 'in' ? 'Customer Payment Recorded' : 'Supplier Payment Recorded',
      body: `${refNo}: ₹${amount.toLocaleString('en-IN')} (${params.partyName})`,
      isRead: false,
      createdAt: now,
    };

    set(prev => ({
      payments: [payment, ...prev.payments],
      customers: updatedCustomers,
      suppliers: updatedSuppliers,
      sales: updatedSales,
      repairs: updatedRepairs,
      notifications: [notif, ...prev.notifications],
    }));

    await persistCurrent(get());
    return payment;
  },

  addExpense: async params => {
    const businessId = get().businessId ?? 'local';
    const expense: ExpenseRecord = {
      id: generateUuid(),
      businessId,
      title: params.title.trim(),
      category: params.category,
      amount: round2(Math.max(0, params.amount)),
      paymentMode: params.paymentMode,
      expenseDate: params.expenseDate || formatDateISO(),
      description: params.description.trim(),
      idempotencyKey: generateUuid(),
      createdAt: new Date().toISOString(),
      syncState: 'pending',
    };
    const q = makeQueueItem(
      'expenses',
      expense.id,
      'upsert',
      {
        id: expense.id,
        title: expense.title,
        category: expense.category,
        amount: expense.amount,
        payment_mode: expense.paymentMode,
        expense_date: expense.expenseDate,
        description: expense.description,
      },
      expense.idempotencyKey,
    );
    set(prev => ({
      expenses: [expense, ...prev.expenses],
      syncQueue: [q, ...prev.syncQueue],
    }));
    await persistCurrent(get());
    return expense;
  },

  updateExpense: async (id, patch) => {
    set(prev => ({
      expenses: prev.expenses.map(e =>
        e.id === id ? { ...e, ...patch, syncState: 'pending' } : e,
      ),
    }));
    await persistCurrent(get());
  },

  addTechnician: async params => {
    const businessId = get().businessId ?? 'local';
    const tech: Technician = {
      id: generateUuid(),
      businessId,
      name: params.name.trim(),
      mobile: params.mobile.trim(),
      email: params.email.trim(),
      specialization: params.specialization.trim() || 'Printer Repair Specialist',
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    set(prev => ({ technicians: [tech, ...prev.technicians] }));
    await persistCurrent(get());
    return tech;
  },

  markNotificationRead: async id => {
    set(prev => ({
      notifications: prev.notifications.map(n =>
        n.id === id ? { ...n, isRead: true } : n,
      ),
    }));
    await persistCurrent(get());
  },

  markAllNotificationsRead: async () => {
    set(prev => ({
      notifications: prev.notifications.map(n => ({ ...n, isRead: true })),
    }));
    await persistCurrent(get());
  },

  syncNow: async () => {
    const state = get();
    if (!state.businessId || state.isSyncing) {
      return { synced: 0, failed: 0, offline: true };
    }
    set({ isSyncing: true });
    try {
      const result = await processSyncQueue(state.businessId, state.syncQueue);
      if (result.skippedOffline) {
        set({ isSyncing: false });
        return { synced: 0, failed: 0, offline: true };
      }

      const failedMap = new Map(result.failedItems.map(f => [f.id, f.error]));
      const syncedSet = new Set(result.syncedIds);

      const updatedQueue = state.syncQueue.map(item => {
        if (syncedSet.has(item.id)) {
          return {
            ...item,
            status: 'synced' as const,
            lastError: undefined,
            updatedAt: result.syncedAt,
          };
        }
        if (failedMap.has(item.id)) {
          return {
            ...item,
            status: 'failed' as const,
            retryCount: item.retryCount + 1,
            lastError: failedMap.get(item.id),
            updatedAt: result.syncedAt,
          };
        }
        return item;
      });

      const syncFailNotif: AppNotification[] =
        result.failedItems.length > 0
          ? [
              {
                id: generateUuid(),
                businessId: state.businessId,
                type: 'sync_failure',
                title: 'Cloud Sync Warning',
                body: `${result.failedItems.length} item(s) failed to sync. Tap Sync Status to retry.`,
                isRead: false,
                createdAt: result.syncedAt,
              },
            ]
          : [];

      set(prev => ({
        syncQueue: updatedQueue,
        lastSyncAt: result.syncedAt,
        notifications: [...syncFailNotif, ...prev.notifications],
        isSyncing: false,
      }));
      await persistCurrent(get());
      return {
        synced: result.syncedIds.length,
        failed: result.failedItems.length,
        offline: false,
      };
    } catch {
      set({ isSyncing: false });
      return { synced: 0, failed: 1, offline: false };
    }
  },

  retryFailedSync: async () => {
    set(prev => ({
      syncQueue: prev.syncQueue.map(item =>
        item.status === 'failed' ? { ...item, status: 'pending' } : item,
      ),
    }));
    await persistCurrent(get());
    return get().syncNow();
  },
}));
