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
import { ArrowDownCircle, ArrowUpCircle, Plus } from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  PrimaryButton,
  ProductCard,
  SearchBar,
  SecondaryButton,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import {
  PRODUCT_CATEGORIES,
  useBusinessStore,
} from '../../store/useBusinessStore';
import type { Product } from '../../types/models';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import type { MainTabParamList } from '../../navigation/types';

export function StockScreen() {
  const { colors } = useAppTheme();
  const route = useRoute<RouteProp<MainTabParamList, 'Stock'>>();
  const {
    products,
    stockMovements,
    addProduct,
    adjustStock,
  } = useBusinessStore();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [addOpen, setAddOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );

  // Add Product fields
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [gstRate, setGstRate] = useState('18');
  const [hsnCode, setHsnCode] = useState('8443');
  const [openingStock, setOpeningStock] = useState('0');
  const [minStock, setMinStock] = useState('5');

  // Stock adjustment state
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustNote, setAdjustNote] = useState('');

  useEffect(() => {
    if (route.params?.openAddProduct) {
      setAddOpen(true);
    }
  }, [route.params?.openAddProduct]);

  const selectedProduct: Product | null = useMemo(
    () => products.find(p => p.id === selectedProductId) ?? null,
    [products, selectedProductId],
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(p => {
      if (!p.isActive) {
        return false;
      }
      if (categoryFilter !== 'All' && p.category !== categoryFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [products, query, categoryFilter]);

  const valuation = useMemo(() => {
    let totalUnits = 0;
    let totalCostValue = 0;
    let lowStockCount = 0;
    for (const p of products) {
      if (!p.isActive) {
        continue;
      }
      totalUnits += p.currentStock;
      totalCostValue += p.currentStock * p.purchasePrice;
      if (p.currentStock <= p.minStock) {
        lowStockCount += 1;
      }
    }
    return { totalUnits, totalCostValue, lowStockCount };
  }, [products]);

  const productHistory = useMemo(
    () =>
      selectedProduct
        ? stockMovements.filter(m => m.productId === selectedProduct.id)
        : [],
    [stockMovements, selectedProduct],
  );

  const handleAddProduct = async () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Product name is required.');
      return;
    }
    await addProduct({
      name: name.trim(),
      sku: sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      barcode: barcode.trim(),
      brand: brand.trim(),
      model: model.trim(),
      category,
      purchasePrice: Number(purchasePrice) || 0,
      sellingPrice: Number(sellingPrice) || 0,
      gstRate: Number(gstRate) || 0,
      hsnCode: hsnCode.trim(),
      openingStock: Number(openingStock) || 0,
      minStock: Number(minStock) || 5,
    });
    setName('');
    setSku('');
    setBarcode('');
    setBrand('');
    setModel('');
    setPurchasePrice('');
    setSellingPrice('');
    setOpeningStock('0');
    setAddOpen(false);
  };

  const handleStockMove = async (type: 'stock_in' | 'stock_out') => {
    if (!selectedProduct) {
      return;
    }
    const qty = Number(adjustQty);
    if (!qty || qty <= 0) {
      Alert.alert('Invalid Quantity', 'Enter a positive quantity.');
      return;
    }
    const res = await adjustStock({
      productId: selectedProduct.id,
      movementType: type,
      quantity: qty,
      note: adjustNote,
    });
    if (!res.ok) {
      Alert.alert('Stock Restriction', res.error ?? 'Adjustment failed.');
      return;
    }
    setAdjustQty('');
    setAdjustNote('');
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Inventory & Stock"
        subtitle={`${products.length} SKU(s) • Value ${formatINR(valuation.totalCostValue)}`}
        rightAccessory={
          <TouchableOpacity
            onPress={() => setAddOpen(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add Item</Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.controls}>
        {/* Stock Summary Strip */}
        <View
          style={[
            styles.valCard,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.valCol}>
            <Text style={[styles.valLabel, { color: colors.textSecondary }]}>
              Total Stock
            </Text>
            <Text style={[styles.valNum, { color: colors.textPrimary }]}>
              {valuation.totalUnits}
            </Text>
          </View>
          <View style={styles.valCol}>
            <Text style={[styles.valLabel, { color: colors.textSecondary }]}>
              Valuation
            </Text>
            <Text style={[styles.valNum, { color: colors.primary }]}>
              {formatINR(valuation.totalCostValue)}
            </Text>
          </View>
          <View style={styles.valCol}>
            <Text style={[styles.valLabel, { color: colors.textSecondary }]}>
              Low Stock
            </Text>
            <Text
              style={[
                styles.valNum,
                {
                  color:
                    valuation.lowStockCount > 0
                      ? colors.warning
                      : colors.success,
                },
              ]}
            >
              {valuation.lowStockCount}
            </Text>
          </View>
        </View>

        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search product, SKU, barcode, brand..."
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {['All', ...PRODUCT_CATEGORIES].map(cat => {
            const active = categoryFilter === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategoryFilter(cat)}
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
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {filteredProducts.length === 0 ? (
          <EmptyState
            title="No Products in Inventory"
            description="Add printers, ink bottles, toners, cartridges, cables, and spare parts to track real-time stock."
            actionLabel="Add First Product"
            onAction={() => setAddOpen(true)}
          />
        ) : (
          filteredProducts.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              onPress={() => setSelectedProductId(product.id)}
            />
          ))
        )}
      </ScrollView>

      {/* Add Product Modal */}
      <CustomModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Product"
        subtitle="Printers, consumables & spare parts"
        footer={<PrimaryButton title="Save Product" onPress={handleAddProduct} />}
      >
        <CustomInput
          label="Product Name"
          required
          value={name}
          onChangeText={setName}
          placeholder="Epson EcoTank L3250 / HP 12A Toner"
        />

        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
          Category
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {PRODUCT_CATEGORIES.map(cat => (
            <TouchableOpacity
              key={cat}
              onPress={() => setCategory(cat)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    category === cat ? colors.primary : colors.background,
                  borderColor:
                    category === cat ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: category === cat ? colors.textInverse : colors.textPrimary },
                ]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Brand"
              value={brand}
              onChangeText={setBrand}
              placeholder="HP / Epson / Canon"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Model"
              value={model}
              onChangeText={setModel}
              placeholder="L3250 / Q2612A"
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="SKU"
              value={sku}
              onChangeText={setSku}
              placeholder="EPS-L3250"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Barcode"
              value={barcode}
              onChangeText={setBarcode}
              placeholder="8901234567890"
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Purchase Price (₹)"
              value={purchasePrice}
              onChangeText={setPurchasePrice}
              keyboardType="numeric"
              placeholder="12500"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Selling Price (₹)"
              value={sellingPrice}
              onChangeText={setSellingPrice}
              keyboardType="numeric"
              placeholder="14999"
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="GST Rate (%)"
              value={gstRate}
              onChangeText={setGstRate}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="HSN Code"
              value={hsnCode}
              onChangeText={setHsnCode}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Opening Stock"
              value={openingStock}
              onChangeText={setOpeningStock}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Minimum Stock Alert"
              value={minStock}
              onChangeText={setMinStock}
              keyboardType="numeric"
            />
          </View>
        </View>
      </CustomModal>

      {/* Product Detail & Stock Movements Modal */}
      <CustomModal
        visible={Boolean(selectedProduct)}
        onClose={() => setSelectedProductId(null)}
        title={selectedProduct?.name ?? 'Product'}
        subtitle={
          selectedProduct
            ? `Current Stock: ${selectedProduct.currentStock} • Selling: ${formatINR(selectedProduct.sellingPrice)}`
            : undefined
        }
      >
        {selectedProduct ? (
          <View style={styles.detailWrap}>
            <View
              style={[
                styles.infoBox,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                SKU: {selectedProduct.sku} • HSN: {selectedProduct.hsnCode} •
                GST {selectedProduct.gstRate}%
              </Text>
              <Text style={[styles.meta, { color: colors.textPrimary }]}>
                Purchase: {formatINR(selectedProduct.purchasePrice)} | Selling:{' '}
                {formatINR(selectedProduct.sellingPrice)}
              </Text>
            </View>

            <CustomInput
              label="Quantity for Stock In / Stock Out"
              value={adjustQty}
              onChangeText={setAdjustQty}
              keyboardType="numeric"
              placeholder="5"
            />
            <CustomInput
              label="Reason / Note"
              value={adjustNote}
              onChangeText={setAdjustNote}
              placeholder="New shipment received / damaged item"
            />

            <View style={styles.row}>
              <View style={styles.flex}>
                <PrimaryButton
                  title="Stock In (+)"
                  variant="success"
                  leftIcon={<ArrowUpCircle size={16} color="#FFFFFF" />}
                  onPress={() => handleStockMove('stock_in')}
                />
              </View>
              <View style={styles.flex}>
                <SecondaryButton
                  title="Stock Out (-)"
                  tone="danger"
                  leftIcon={<ArrowDownCircle size={16} color={colors.danger} />}
                  onPress={() => handleStockMove('stock_out')}
                />
              </View>
            </View>

            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Stock Movement History ({productHistory.length})
            </Text>
            {productHistory.length === 0 ? (
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                No stock movements recorded yet.
              </Text>
            ) : (
              productHistory.slice(0, 15).map(m => (
                <View
                  key={m.id}
                  style={[
                    styles.moveRow,
                    { borderBottomColor: colors.borderSubtle },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.meta, { color: colors.textPrimary }]}>
                      {m.movementType.replace(/_/g, ' ').toUpperCase()} —{' '}
                      {m.note}
                    </Text>
                    <Text style={[styles.metaSmall, { color: colors.textMuted }]}>
                      {formatDisplayDate(m.createdAt)} • {m.previousStock} →{' '}
                      {m.newStock}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.delta,
                      {
                        color:
                          m.quantityChange >= 0
                            ? colors.success
                            : colors.danger,
                      },
                    ]}
                  >
                    {m.quantityChange >= 0
                      ? `+${m.quantityChange}`
                      : m.quantityChange}
                  </Text>
                </View>
              ))
            )}
          </View>
        ) : null}
      </CustomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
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
    color: '#FFFFFF',
    fontWeight: '700',
  },
  controls: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  valCard: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  valCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  valLabel: { ...typography.micro },
  valNum: { ...typography.subtitle, fontWeight: '700' },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: { ...typography.micro },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sectionLabel: {
    ...typography.caption,
    fontWeight: '700',
  },
  detailWrap: { gap: spacing.md },
  infoBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: 4,
  },
  meta: { ...typography.caption, fontWeight: '600' },
  metaSmall: { ...typography.micro },
  moveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  delta: {
    ...typography.subtitle,
    fontWeight: '700',
  },
});
