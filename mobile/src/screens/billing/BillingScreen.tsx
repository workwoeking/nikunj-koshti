import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import {
  Ban,
  Clock,
  CreditCard,
  IndianRupee,
  Plus,
  Printer,
  Share2,
  Trash2,
  Wrench,
} from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  InvoiceCard,
  PrimaryButton,
  SearchBar,
  SecondaryButton,
  StatusBadge,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useBusinessStore } from '../../store/useBusinessStore';
import type {
  InvoiceType,
  PaymentMode,
  SaleInvoice,
} from '../../types/models';
import {
  calculateInvoiceTotals,
  type BillLineInput,
} from '../../utils/billingCalculations';
import {
  formatDisplayDate,
  formatINR,
  generateUuid,
} from '../../utils/formatters';
import {
  buildA4InvoiceHtml,
  buildThermalReceiptText,
} from '../../services/invoiceTemplates';
import {
  printThermalText,
  sharePrintableDocument,
} from '../../services/bluetoothPrinter';
import type { MainTabParamList } from '../../navigation/types';

export function BillingScreen() {
  const { colors } = useAppTheme();
  const route = useRoute<RouteProp<MainTabParamList, 'Billing'>>();
  const { business } = useAuthStore();
  const {
    sales,
    products,
    customers,
    repairs,
    settings,
    finalizeSale,
    cancelSale,
    recordPayment,
  } = useBusinessStore();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [newBillOpen, setNewBillOpen] = useState(false);
  const [paymentAskOpen, setPaymentAskOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<SaleInvoice | null>(
    null,
  );

  // New Bill form state
  const [selectedCustomerId, setSelectedCustomerId] = useState<
    string | undefined
  >(undefined);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [invoiceType, setInvoiceType] = useState<InvoiceType>(
    settings.defaultInvoiceType,
  );
  const [isInterstate, setIsInterstate] = useState(false);
  const [items, setItems] = useState<BillLineInput[]>([]);
  const [invoiceDiscount, setInvoiceDiscount] = useState('0');
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [notes, setNotes] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [serviceDesc, setServiceDesc] = useState('');
  const [servicePrice, setServicePrice] = useState('');
  const [billError, setBillError] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  useEffect(() => {
    if (route.params?.openNewBill) {
      setNewBillOpen(true);
    }
  }, [route.params?.openNewBill]);

  const filteredSales = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sales.filter(inv => {
      if (statusFilter !== 'all') {
        if (statusFilter === 'cash' && inv.paymentMode !== 'cash') {
          return false;
        }
        if (statusFilter === 'upi' && inv.paymentMode !== 'upi') {
          return false;
        }
        if (statusFilter === 'pending' && inv.balanceDue <= 0) {
          return false;
        }
      }
      if (!q) {
        return true;
      }
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.customerMobile.includes(q)
      );
    });
  }, [sales, query, statusFilter]);

  const calc = useMemo(() => {
    return calculateInvoiceTotals({
      items,
      invoiceType,
      isInterstate,
      invoiceDiscount: Number(invoiceDiscount) || 0,
      additionalCharges: Number(additionalCharges) || 0,
      amountReceived: Number.MAX_SAFE_INTEGER,
    });
  }, [items, invoiceType, isInterstate, invoiceDiscount, additionalCharges]);

  const matchingProducts = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return products
      .filter(p => p.isActive)
      .filter(p =>
        !q
          ? true
          : p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [products, itemSearch]);

  const readyRepairs = useMemo(
    () => repairs.filter(r => r.status === 'ready' || r.status === 'in_repair'),
    [repairs],
  );

  const addProductLine = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) {
      return;
    }
    setItems(prev => {
      const existing = prev.find(
        i => i.itemType === 'product' && i.productId === productId,
      );
      if (existing) {
        return prev.map(i =>
          i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [
        ...prev,
        {
          id: generateUuid(),
          itemType: 'product',
          productId: product.id,
          description: product.name,
          hsnSacCode: product.hsnCode,
          quantity: 1,
          unitPrice: product.sellingPrice,
          costPrice: product.purchasePrice,
          discountAmount: 0,
          gstRate: product.gstRate,
        },
      ];
    });
  };

  const addCustomServiceLine = () => {
    const price = Number(servicePrice) || 0;
    if (!serviceDesc.trim() || price <= 0) {
      Alert.alert('Invalid Service', 'Enter service description and price.');
      return;
    }
    setItems(prev => [
      ...prev,
      {
        id: generateUuid(),
        itemType: 'service',
        description: serviceDesc.trim(),
        hsnSacCode: '998716',
        quantity: 1,
        unitPrice: price,
        costPrice: 0,
        discountAmount: 0,
        gstRate: settings.defaultGstRate,
      },
    ]);
    setServiceDesc('');
    setServicePrice('');
  };

  const addRepairJobToBill = (jobId: string) => {
    const job = repairs.find(r => r.id === jobId);
    if (!job || items.some(i => i.repairJobId === job.id)) {
      return;
    }
    setItems(prev => [
      ...prev,
      {
        id: generateUuid(),
        itemType: 'repair',
        repairJobId: job.id,
        description: `Repair ${job.jobNumber} (${job.printerBrand} ${job.printerModel})`,
        hsnSacCode: '998716',
        quantity: 1,
        unitPrice:
          job.remainingPayment > 0 ? job.remainingPayment : job.finalCost,
        costPrice: 0,
        discountAmount: 0,
        gstRate: settings.defaultGstRate,
      },
    ]);
    if (!selectedCustomerId && job.customerName) {
      setSelectedCustomerId(job.customerId);
      setCustomerName(job.customerName);
      setCustomerMobile(job.customerMobile);
    }
  };

  const resetBillForm = () => {
    setSelectedCustomerId(undefined);
    setCustomerName('Walk-in Customer');
    setCustomerMobile('');
    setCustomerGstin('');
    setInvoiceType(settings.defaultInvoiceType);
    setIsInterstate(false);
    setItems([]);
    setInvoiceDiscount('0');
    setAdditionalCharges('0');
    setNotes('');
    setBillError(null);
  };

  // Step 1: Validate items & open "Cash / UPI / Pending" prompt!
  const handleProceedToPaymentAsk = () => {
    setBillError(null);
    if (items.length === 0) {
      setBillError('Please select at least one item or service from menu.');
      return;
    }
    setPaymentAskOpen(true);
  };

  // Step 2: Finalize with chosen Cash, UPI, or Pending!
  const handleCompleteWithChoice = async (
    choice: 'cash' | 'upi' | 'pending',
  ) => {
    const mode: PaymentMode = choice === 'pending' ? 'credit' : choice;
    const received = choice === 'pending' ? 0 : calc.grandTotal;

    const res = await finalizeSale({
      customerId: selectedCustomerId,
      customerName,
      customerMobile,
      customerGstin,
      businessGstin: business?.gstin ?? '',
      invoiceType,
      isInterstate,
      items,
      invoiceDiscount: Number(invoiceDiscount) || 0,
      additionalCharges: Number(additionalCharges) || 0,
      amountReceived: received,
      paymentMode: mode,
      notes,
      terms: settings.termsAndConditions,
    });

    setPaymentAskOpen(false);

    if (!res.ok) {
      setBillError(res.error ?? 'Could not create bill.');
      return;
    }

    resetBillForm();
    setNewBillOpen(false);
    if (res.invoice) {
      setSelectedInvoice(res.invoice);
    }
  };

  const handleShareThermal = async (inv: SaleInvoice) => {
    if (!business) {
      return;
    }
    const text = buildThermalReceiptText(
      inv,
      business,
      settings,
      settings.printerPaperSize === '58mm' ? '58mm' : '80mm',
    );
    await sharePrintableDocument(`Receipt ${inv.invoiceNumber}`, text);
  };

  const handleThermalPrint = async (inv: SaleInvoice) => {
    if (!business) {
      return;
    }
    const text = buildThermalReceiptText(
      inv,
      business,
      settings,
      settings.printerPaperSize === '58mm' ? '58mm' : '80mm',
    );
    const res = await printThermalText(settings.bluetoothPrinterAddress, text);
    if (!res.ok) {
      Alert.alert('Thermal Printer', res.error ?? 'Printing failed.');
      return;
    }
    Alert.alert('Printed', `Invoice ${inv.invoiceNumber} sent to printer.`);
  };

  const handleShareA4 = async (inv: SaleInvoice) => {
    if (!business) {
      return;
    }
    const html = buildA4InvoiceHtml(inv, business, settings);
    await sharePrintableDocument(`A4 Tax Invoice ${inv.invoiceNumber}`, html);
  };

  const handleCollectDue = async (
    inv: SaleInvoice,
    collectMode: 'cash' | 'upi',
  ) => {
    if (inv.balanceDue <= 0) {
      return;
    }
    await recordPayment({
      partyType: 'customer',
      partyId: inv.customerId,
      partyName: inv.customerName,
      saleId: inv.id,
      amount: inv.balanceDue,
      paymentMode: collectMode,
      referenceNote: `Balance settlement for ${inv.invoiceNumber}`,
    });
    const updated = useBusinessStore
      .getState()
      .sales.find(s => s.id === inv.id);
    setSelectedInvoice(updated ?? null);
  };

  const handleConfirmCancel = async () => {
    if (!selectedInvoice) {
      return;
    }
    const res = await cancelSale(
      selectedInvoice.id,
      cancelReason || 'Cancelled by owner',
      selectedInvoice.amountReceived,
    );
    if (!res.ok) {
      Alert.alert('Cancel Failed', res.error ?? 'Error cancelling invoice');
      return;
    }
    setCancelReason('');
    setCancelModalOpen(false);
    const updated = useBusinessStore
      .getState()
      .sales.find(s => s.id === selectedInvoice.id);
    setSelectedInvoice(updated ?? null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Billing"
        subtitle={`${sales.length} total bill(s)`}
        rightAccessory={
          <TouchableOpacity
            onPress={() => {
              resetBillForm();
              setNewBillOpen(true);
            }}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color={colors.textInverse} />
            <Text style={[styles.addBtnText, { color: colors.textInverse }]}>
              New Bill
            </Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search bill no, customer, mobile..."
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {[
            { key: 'all', label: 'ALL' },
            { key: 'cash', label: 'CASH' },
            { key: 'upi', label: 'UPI' },
            { key: 'pending', label: 'PENDING' },
          ].map(tab => {
            const active = statusFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setStatusFilter(tab.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? colors.textInverse : colors.textSecondary },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {filteredSales.length === 0 ? (
          <EmptyState
            title="No Bills Found"
            description="Create a bill and choose Cash, UPI, or Pending."
            actionLabel="Create New Bill"
            onAction={() => {
              resetBillForm();
              setNewBillOpen(true);
            }}
          />
        ) : (
          filteredSales.map(inv => (
            <InvoiceCard
              key={inv.id}
              invoice={inv}
              onPress={() => setSelectedInvoice(inv)}
            />
          ))
        )}
      </ScrollView>

      {/* New Bill Modal */}
      <CustomModal
        visible={newBillOpen}
        onClose={() => setNewBillOpen(false)}
        title="Create New Bill"
        subtitle={`Bill No: ${settings.invoicePrefix}${String(settings.nextInvoiceNumber).padStart(4, '0')}`}
        footer={
          <PrimaryButton
            title={`Create Bill • ${formatINR(calc.grandTotal)}`}
            onPress={handleProceedToPaymentAsk}
          />
        }
      >
        {billError ? (
          <View style={[styles.errBox, { backgroundColor: colors.dangerSoft }]}>
            <Text style={[styles.errText, { color: colors.danger }]}>
              {billError}
            </Text>
          </View>
        ) : null}

        {/* GST vs Non-GST */}
        <View style={styles.toggleRow}>
          {(['gst', 'non_gst'] as InvoiceType[]).map(t => (
            <TouchableOpacity
              key={t}
              onPress={() => setInvoiceType(t)}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor:
                    invoiceType === t ? colors.primary : colors.background,
                  borderColor:
                    invoiceType === t ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.toggleText,
                  {
                    color:
                      invoiceType === t ? colors.textInverse : colors.textPrimary,
                  },
                ]}
              >
                {t === 'gst' ? 'GST Bill' : 'Non-GST Bill'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Quick Customer Picker */}
        {customers.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {customers
              .filter(c => !c.isArchived)
              .slice(0, 8)
              .map(c => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => {
                    setSelectedCustomerId(c.id);
                    setCustomerName(c.name);
                    setCustomerMobile(c.mobile);
                    setCustomerGstin(c.gstin);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        selectedCustomerId === c.id
                          ? colors.primarySoft
                          : colors.background,
                      borderColor:
                        selectedCustomerId === c.id
                          ? colors.primary
                          : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color:
                          selectedCustomerId === c.id
                            ? colors.primary
                            : colors.textPrimary,
                      },
                    ]}
                  >
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
          </ScrollView>
        ) : null}

        <CustomInput
          label="Customer Name"
          required
          value={customerName}
          onChangeText={setCustomerName}
        />
        <CustomInput
          label="Mobile Number"
          value={customerMobile}
          onChangeText={setCustomerMobile}
          keyboardType="phone-pad"
          placeholder="9876543210"
        />

        {/* Select Item from Menu */}
        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
          Select from Menu
        </Text>
        <SearchBar
          value={itemSearch}
          onChangeText={setItemSearch}
          placeholder="Search menu item..."
        />
        <View style={styles.pickerList}>
          {matchingProducts.map(p => (
            <TouchableOpacity
              key={p.id}
              onPress={() => addProductLine(p.id)}
              style={[
                styles.pickRow,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.flex}>
                <Text style={[styles.pickName, { color: colors.textPrimary }]}>
                  {p.name}
                </Text>
                <Text style={[styles.pickMeta, { color: colors.textSecondary }]}>
                  {formatINR(p.sellingPrice)} • {p.category || 'Menu'} • GST{' '}
                  {p.gstRate}%
                </Text>
              </View>
              <Plus size={18} color={colors.primary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Attach Repair Job */}
        {readyRepairs.length > 0 ? (
          <View style={styles.sectionGap}>
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Attach Repair Job
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {readyRepairs.map(job => (
                <TouchableOpacity
                  key={job.id}
                  onPress={() => addRepairJobToBill(job.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: colors.purpleSoft,
                      borderColor: colors.purple,
                    },
                  ]}
                >
                  <Wrench size={12} color={colors.purple} />
                  <Text style={[styles.chipText, { color: colors.purple }]}>
                    {job.jobNumber} •{' '}
                    {formatINR(job.remainingPayment || job.finalCost)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Quick Custom Item / Service */}
        <View style={styles.row}>
          <View style={styles.flexWide}>
            <CustomInput
              label="Custom Item / Service"
              value={serviceDesc}
              onChangeText={setServiceDesc}
              placeholder="Service / Refill"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Price (₹)"
              value={servicePrice}
              onChangeText={setServicePrice}
              keyboardType="numeric"
              placeholder="500"
            />
          </View>
        </View>
        <SecondaryButton
          title="+ Add Custom Item"
          onPress={addCustomServiceLine}
        />

        {/* Selected Bill Items */}
        {items.length > 0 ? (
          <View style={styles.cartBox}>
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Selected Items ({items.length})
            </Text>
            {calc.items.map(line => (
              <View
                key={line.id}
                style={[
                  styles.cartRow,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.flex}>
                  <Text style={[styles.pickName, { color: colors.textPrimary }]}>
                    {line.description}
                  </Text>
                  <Text
                    style={[styles.pickMeta, { color: colors.textSecondary }]}
                  >
                    {line.quantity} × {formatINR(line.unitPrice)} ={' '}
                    {formatINR(line.lineTotal)}
                  </Text>
                </View>
                <View style={styles.qtyActions}>
                  <TouchableOpacity
                    onPress={() =>
                      setItems(prev =>
                        prev
                          .map(i =>
                            i.id === line.id
                              ? { ...i, quantity: i.quantity - 1 }
                              : i,
                          )
                          .filter(i => i.quantity > 0),
                      )
                    }
                    style={[styles.qtyBtn, { borderColor: colors.border }]}
                  >
                    <Text style={{ color: colors.textPrimary }}>-</Text>
                  </TouchableOpacity>
                  <Text style={[styles.qtyText, { color: colors.textPrimary }]}>
                    {line.quantity}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setItems(prev =>
                        prev.map(i =>
                          i.id === line.id
                            ? { ...i, quantity: i.quantity + 1 }
                            : i,
                        ),
                      )
                    }
                    style={[styles.qtyBtn, { borderColor: colors.border }]}
                  >
                    <Text style={{ color: colors.textPrimary }}>+</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      setItems(prev => prev.filter(i => i.id !== line.id))
                    }
                  >
                    <Trash2 size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Discount (₹)"
              value={invoiceDiscount}
              onChangeText={setInvoiceDiscount}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Extra Charges (₹)"
              value={additionalCharges}
              onChangeText={setAdditionalCharges}
              keyboardType="numeric"
            />
          </View>
        </View>

        <View
          style={[
            styles.summaryBox,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <SummaryLine label="Subtotal" value={formatINR(calc.subtotal)} />
          {calc.invoiceDiscount > 0 ? (
            <SummaryLine
              label="Discount"
              value={`-${formatINR(calc.invoiceDiscount)}`}
            />
          ) : null}
          {invoiceType === 'gst' ? (
            <SummaryLine label="Total GST" value={formatINR(calc.totalTax)} />
          ) : null}
          <SummaryLine
            label="Grand Total"
            value={formatINR(calc.grandTotal)}
            bold
          />
        </View>
      </CustomModal>

      {/* CASH / UPI / PENDING SELECTION PROMPT ON BILL CREATE */}
      <CustomModal
        visible={paymentAskOpen}
        onClose={() => setPaymentAskOpen(false)}
        title="Select Payment Mode"
        subtitle={`Bill Total: ${formatINR(calc.grandTotal)} • ${customerName}`}
        variant="dialog"
      >
        <Text style={[styles.askHint, { color: colors.textSecondary }]}>
          Customer ne payment kaise kiya?
        </Text>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => handleCompleteWithChoice('cash')}
          style={[
            styles.choiceCard,
            {
              backgroundColor: colors.successSoft,
              borderColor: colors.success,
            },
          ]}
        >
          <View style={[styles.choiceIcon, { backgroundColor: colors.success }]}>
            <IndianRupee size={20} color={colors.textInverse} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.choiceTitle, { color: colors.textPrimary }]}>
              Cash Received
            </Text>
            <Text style={[styles.choiceSub, { color: colors.textSecondary }]}>
              Full {formatINR(calc.grandTotal)} paid in Cash
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => handleCompleteWithChoice('upi')}
          style={[
            styles.choiceCard,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primary,
            },
          ]}
        >
          <View style={[styles.choiceIcon, { backgroundColor: colors.primary }]}>
            <CreditCard size={20} color={colors.textInverse} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.choiceTitle, { color: colors.textPrimary }]}>
              UPI Received
            </Text>
            <Text style={[styles.choiceSub, { color: colors.textSecondary }]}>
              Full {formatINR(calc.grandTotal)} paid via UPI / QR
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => handleCompleteWithChoice('pending')}
          style={[
            styles.choiceCard,
            {
              backgroundColor: colors.dangerSoft,
              borderColor: colors.danger,
            },
          ]}
        >
          <View style={[styles.choiceIcon, { backgroundColor: colors.danger }]}>
            <Clock size={20} color={colors.textInverse} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.choiceTitle, { color: colors.danger }]}>
              Pending (Baki)
            </Text>
            <Text style={[styles.choiceSub, { color: colors.textSecondary }]}>
              Add {formatINR(calc.grandTotal)} to Customer Pending List
            </Text>
          </View>
        </TouchableOpacity>
      </CustomModal>

      {/* Invoice Detail Modal */}
      <CustomModal
        visible={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice?.invoiceNumber ?? 'Invoice'}
        subtitle={
          selectedInvoice
            ? `${selectedInvoice.customerName} • ${formatDisplayDate(selectedInvoice.saleDate)}`
            : undefined
        }
      >
        {selectedInvoice ? (
          <View style={styles.detailWrap}>
            <View style={styles.detailBadges}>
              <StatusBadge
                label={
                  selectedInvoice.status === 'cancelled' ||
                  selectedInvoice.status === 'refunded'
                    ? selectedInvoice.status.toUpperCase()
                    : selectedInvoice.balanceDue > 0
                    ? 'PENDING (BAKI)'
                    : selectedInvoice.paymentMode.toUpperCase()
                }
                variant={
                  selectedInvoice.balanceDue > 0 ||
                  selectedInvoice.status !== 'finalized'
                    ? 'danger'
                    : selectedInvoice.paymentMode === 'upi'
                    ? 'primary'
                    : 'success'
                }
              />
              <StatusBadge
                label={
                  selectedInvoice.invoiceType === 'gst' ? 'GST Bill' : 'Non-GST'
                }
                variant="neutral"
              />
            </View>

            {selectedInvoice.items.map(line => (
              <View
                key={line.id}
                style={[
                  styles.detailItem,
                  { borderBottomColor: colors.borderSubtle },
                ]}
              >
                <View style={styles.flex}>
                  <Text style={[styles.pickName, { color: colors.textPrimary }]}>
                    {line.description}
                  </Text>
                  <Text
                    style={[styles.pickMeta, { color: colors.textSecondary }]}
                  >
                    Qty {line.quantity} × {formatINR(line.unitPrice)}
                  </Text>
                </View>
                <Text style={[styles.pickName, { color: colors.textPrimary }]}>
                  {formatINR(line.lineTotal)}
                </Text>
              </View>
            ))}

            <View
              style={[
                styles.summaryBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <SummaryLine
                label="Grand Total"
                value={formatINR(selectedInvoice.grandTotal)}
                bold
              />
              <SummaryLine
                label="Received"
                value={formatINR(selectedInvoice.amountReceived)}
              />
              <SummaryLine
                label="Pending Due"
                value={formatINR(selectedInvoice.balanceDue)}
                highlightDanger={selectedInvoice.balanceDue > 0}
              />
            </View>

            <View style={styles.actionStack}>
              {selectedInvoice.status === 'finalized' &&
              selectedInvoice.balanceDue > 0 ? (
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <PrimaryButton
                      title="Mark Paid (Cash)"
                      variant="success"
                      onPress={() => handleCollectDue(selectedInvoice, 'cash')}
                    />
                  </View>
                  <View style={styles.flex}>
                    <PrimaryButton
                      title="Mark Paid (UPI)"
                      onPress={() => handleCollectDue(selectedInvoice, 'upi')}
                    />
                  </View>
                </View>
              ) : null}

              <PrimaryButton
                title="Print Receipt"
                leftIcon={<Printer size={17} color={colors.textInverse} />}
                onPress={() => handleThermalPrint(selectedInvoice)}
              />
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SecondaryButton
                    title="Share Receipt"
                    leftIcon={<Share2 size={16} color={colors.primary} />}
                    onPress={() => handleShareThermal(selectedInvoice)}
                  />
                </View>
                <View style={styles.flex}>
                  <SecondaryButton
                    title="Share A4 Bill"
                    onPress={() => handleShareA4(selectedInvoice)}
                  />
                </View>
              </View>

              {selectedInvoice.status === 'finalized' ? (
                <SecondaryButton
                  title="Cancel Bill"
                  tone="danger"
                  leftIcon={<Ban size={16} color={colors.danger} />}
                  onPress={() => setCancelModalOpen(true)}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </CustomModal>

      <CustomModal
        visible={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Bill"
        variant="dialog"
        footer={
          <PrimaryButton
            title="Confirm Cancel"
            variant="danger"
            onPress={handleConfirmCancel}
          />
        }
      >
        <CustomInput
          label="Cancel Reason"
          required
          value={cancelReason}
          onChangeText={setCancelReason}
          placeholder="Billing mistake / returned"
        />
      </CustomModal>
    </View>
  );
}

function SummaryLine({
  label,
  value,
  bold,
  highlightDanger,
}: {
  label: string;
  value: string;
  bold?: boolean;
  highlightDanger?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.sumRow}>
      <Text
        style={[
          bold ? styles.sumBold : styles.sumText,
          { color: bold ? colors.textPrimary : colors.textSecondary },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          bold ? styles.sumBold : styles.sumText,
          {
            color: highlightDanger
              ? colors.danger
              : bold
              ? colors.primary
              : colors.textPrimary,
          },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  flexWide: { flex: 1.6 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  addBtnText: {
    ...typography.caption,
    fontWeight: '700',
  },
  controls: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: {
    ...typography.micro,
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: 115,
  },
  errBox: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
  errText: { ...typography.caption },
  toggleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  toggleText: {
    ...typography.caption,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sectionLabel: {
    ...typography.caption,
    fontWeight: '700',
  },
  sectionGap: {
    gap: spacing.xs,
  },
  pickerList: {
    gap: spacing.xs,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  pickName: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  pickMeta: {
    ...typography.caption,
  },
  cartBox: {
    gap: spacing.sm,
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.sm,
  },
  qtyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    ...typography.bodyMedium,
    minWidth: 18,
    textAlign: 'center',
  },
  summaryBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xs + 2,
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sumText: {
    ...typography.body,
  },
  sumBold: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  askHint: {
    ...typography.bodyMedium,
    marginBottom: 2,
  },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  choiceIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceTitle: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  choiceSub: {
    ...typography.caption,
    marginTop: 2,
  },
  detailWrap: {
    gap: spacing.md,
  },
  detailBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  detailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  actionStack: {
    gap: spacing.sm,
    ...shadows.card,
  },
});
