import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../src/store/useAuthStore';
import { useBusinessStore } from '../src/store/useBusinessStore';

describe('End-to-End Store Workflows (Auth, Billing, Stock, Repair, Purchase)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useAuthStore.setState({
      hydrated: true,
      isAuthenticated: false,
      user: null,
      business: null,
      loading: false,
      error: null,
    });
    useBusinessStore.getState().resetInMemory();
  });

  it('handles register, invalid login rejection, valid login, reset password, and logout', async () => {
    const reg = await useAuthStore.getState().register({
      fullName: 'Vikram Patel',
      email: 'vikram@printers.in',
      mobile: '9876543210',
      password: 'password123',
    });
    expect(reg.ok).toBe(true);

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);

    const badLogin = await useAuthStore.getState().login({
      email: 'vikram@printers.in',
      password: 'wrongpassword',
      rememberMe: true,
    });
    expect(badLogin.ok).toBe(false);

    const reset = await useAuthStore
      .getState()
      .resetPassword('vikram@printers.in', 'newpass999');
    expect(reset.ok).toBe(true);

    const goodLogin = await useAuthStore.getState().login({
      email: 'vikram@printers.in',
      password: 'newpass999',
      rememberMe: true,
    });
    expect(goodLogin.ok).toBe(true);
  });

  it('prevents negative stock, deducts on sale, restores on cancel, and tracks repair parts', async () => {
    const biz = useBusinessStore.getState();
    await biz.loadBusinessData('biz-qa-1');
    await useBusinessStore
      .getState()
      .updateSettings({ allowNegativeStock: false });

    const product = await useBusinessStore.getState().addProduct({
      name: 'HP 12A Toner Cartridge',
      sku: 'HP-12A',
      barcode: '890111222',
      brand: 'HP',
      model: 'Q2612A',
      category: 'Toner',
      purchasePrice: 450,
      sellingPrice: 850,
      gstRate: 18,
      hsnCode: '8443',
      openingStock: 3,
      minStock: 2,
    });

    // Negative stock blocked
    const badOut = await useBusinessStore.getState().adjustStock({
      productId: product.id,
      movementType: 'stock_out',
      quantity: 5,
      note: 'Too much',
    });
    expect(badOut.ok).toBe(false);

    // Finalize sale of 2 units => stock drops to 1 & low stock alert triggered
    const saleRes = await useBusinessStore.getState().finalizeSale({
      customerName: 'Quick Copy Center',
      customerMobile: '9988776655',
      customerGstin: '',
      businessGstin: '27ABCDE1234F1Z5',
      invoiceType: 'gst',
      isInterstate: false,
      items: [
        {
          id: 'line-1',
          itemType: 'product',
          productId: product.id,
          description: product.name,
          hsnSacCode: product.hsnCode,
          quantity: 2,
          unitPrice: 850,
          costPrice: 450,
          discountAmount: 0,
          gstRate: 18,
        },
      ],
      invoiceDiscount: 0,
      additionalCharges: 0,
      amountReceived: 2006,
      paymentMode: 'upi',
      notes: '',
      terms: '',
    });
    expect(saleRes.ok).toBe(true);
    expect(saleRes.invoice?.invoiceNumber).toBe('PBP-1001');
    expect(
      useBusinessStore.getState().products.find(p => p.id === product.id)
        ?.currentStock,
    ).toBe(1);
    expect(
      useBusinessStore
        .getState()
        .notifications.some(n => n.type === 'low_stock'),
    ).toBe(true);

    // Cancel sale => stock restored to 3
    const cancelRes = await useBusinessStore
      .getState()
      .cancelSale(saleRes.invoice!.id, 'Returned by customer', 2006);
    expect(cancelRes.ok).toBe(true);
    expect(
      useBusinessStore.getState().products.find(p => p.id === product.id)
        ?.currentStock,
    ).toBe(3);

    // Repair job + spare part stock deduction
    const job = await useBusinessStore.getState().createRepairJob({
      customerName: 'Meera Print Hub',
      customerMobile: '9123456789',
      printerBrand: 'Epson',
      printerModel: 'L3250',
      serialNumber: 'SN123',
      printerType: 'Inkjet',
      printerCondition: 'Good',
      complaint: 'Paper jam',
      problemDescription: 'Worn roller',
      accessoriesReceived: 'Power cord',
      estimatedCost: 500,
      advancePayment: 200,
      expectedDeliveryDate: '2026-12-05',
      notes: '',
    });
    expect(job.jobNumber).toBe('JOB-1001');

    const partRes = await useBusinessStore.getState().addRepairPart({
      jobId: job.id,
      productId: product.id,
      partName: product.name,
      quantity: 1,
      unitPrice: 850,
    });
    expect(partRes.ok).toBe(true);
    expect(
      useBusinessStore.getState().products.find(p => p.id === product.id)
        ?.currentStock,
    ).toBe(2);
    const updatedJob = useBusinessStore
      .getState()
      .repairs.find(r => r.id === job.id);
    expect(updatedJob?.partsTotal).toBe(850);
    expect(updatedJob?.finalCost).toBe(1350); // 500 labor + 850 part
    expect(updatedJob?.remainingPayment).toBe(1150); // 1350 - 200 advance
  });
});
