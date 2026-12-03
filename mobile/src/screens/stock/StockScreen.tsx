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
import { Plus, Trash2 } from 'lucide-react-native';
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
import { radius, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';
import type { Product } from '../../types/models';
import type { MainTabParamList } from '../../navigation/types';

const MENU_CATEGORIES = [
  'Printers',
  'Toner & Ink',
  'Cartridges',
  'Repair Service',
  'Accessories',
  'Spare Parts',
  'Cables',
  'Paper',
  'Other',
] as const;

const GST_OPTIONS = ['0', '5', '12', '18', '28'];

export function MenuScreen() {
  const { colors } = useAppTheme();
  const route = useRoute<RouteProp<MainTabParamList, 'Menu'>>();
  const { products, addProduct, updateProduct, deleteProduct } =
    useBusinessStore();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Product | null>(null);

  // Simple Item Create / Edit Form
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<string>(MENU_CATEGORIES[0]);
  const [gstRate, setGstRate] = useState('18');
  const [code, setCode] = useState('');

  useEffect(() => {
    if (route.params?.openCreateItem) {
      openCreateModal();
    }
  }, [route.params?.openCreateItem]);

  const activeItems = useMemo(
    () => products.filter(p => p.isActive),
    [products],
  );

  const dynamicCategories = useMemo(() => {
    const customCats = activeItems
      .map(i => i.category)
      .filter(Boolean)
      .filter(c => !(MENU_CATEGORIES as readonly string[]).includes(c));
    return ['All', ...MENU_CATEGORIES, ...Array.from(new Set(customCats))];
  }, [activeItems]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeItems.filter(item => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q)
      );
    });
  }, [activeItems, query, categoryFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setPrice('');
    setCategory(MENU_CATEGORIES[0]);
    setGstRate('18');
    setCode('');
    setModalOpen(true);
  };

  const openEditModal = (item: Product) => {
    setEditingItem(item);
    setName(item.name);
    setPrice(String(item.sellingPrice));
    setCategory(item.category || MENU_CATEGORIES[0]);
    setGstRate(String(item.gstRate));
    setCode(item.sku);
    setModalOpen(true);
  };

  const handleSaveItem = async () => {
    const trimmedName = name.trim();
    const numericPrice = Number(price);

    if (!trimmedName) {
      Alert.alert('Required', 'Please enter item name.');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice < 0 || price.trim() === '') {
      Alert.alert('Required', 'Please enter a valid item price.');
      return;
    }

    if (editingItem) {
      await updateProduct(editingItem.id, {
        name: trimmedName,
        sellingPrice: numericPrice,
        category: category.trim() || 'General',
        gstRate: Number(gstRate) || 0,
        sku: code.trim() || editingItem.sku,
      });
    } else {
      await addProduct({
        name: trimmedName,
        sku: code.trim() || `ITM-${Date.now().toString().slice(-4)}`,
        barcode: '',
        brand: '',
        model: '',
        category: category.trim() || 'General',
        purchasePrice: 0,
        sellingPrice: numericPrice,
        gstRate: Number(gstRate) || 0,
        hsnCode: '',
        openingStock: 999999,
        minStock: 0,
      });
    }

    setModalOpen(false);
    setEditingItem(null);
  };

  const handleDeleteItem = async () => {
    if (!editingItem) {
      return;
    }
    await deleteProduct(editingItem.id);
    setModalOpen(false);
    setEditingItem(null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Items Menu"
        subtitle={`${activeItems.length} item(s) in menu`}
        rightAccessory={
          <TouchableOpacity
            onPress={openCreateModal}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color={colors.textInverse} />
            <Text style={[styles.addBtnText, { color: colors.textInverse }]}>
              Create Item
            </Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search menu item or category..."
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {dynamicCategories.map(cat => {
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
                    {
                      color: active ? colors.textInverse : colors.textSecondary,
                    },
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
        {filteredItems.length === 0 ? (
          <EmptyState
            title="Menu is Empty"
            description="Create your products & repair service items here so you can add them to bills in one tap."
            actionLabel="+ Create First Item"
            onAction={openCreateModal}
          />
        ) : (
          filteredItems.map(item => (
            <ProductCard
              key={item.id}
              product={item}
              onPress={() => openEditModal(item)}
            />
          ))
        )}
      </ScrollView>

      {/* Clean Item Create / Edit Modal */}
      <CustomModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Menu Item' : 'Create Menu Item'}
        subtitle="Add product or service to your billing menu"
        footer={
          <View style={styles.footerStack}>
            <PrimaryButton
              title={editingItem ? 'Update Item' : 'Save Item to Menu'}
              onPress={handleSaveItem}
            />
            {editingItem ? (
              <SecondaryButton
                title="Remove Item"
                tone="danger"
                leftIcon={<Trash2 size={16} color={colors.danger} />}
                onPress={handleDeleteItem}
              />
            ) : null}
          </View>
        }
      >
        <CustomInput
          label="Item / Service Name"
          required
          value={name}
          onChangeText={setName}
          placeholder="e.g. HP 12A Toner Refill / Epson L3250"
        />

        <CustomInput
          label="Price (₹)"
          required
          value={price}
          onChangeText={setPrice}
          keyboardType="numeric"
          placeholder="e.g. 450"
        />

        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
          Select Category
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {MENU_CATEGORIES.map(cat => {
            const selected = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategory(cat)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected
                      ? colors.primary
                      : colors.background,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: selected ? colors.textInverse : colors.textPrimary,
                    },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <CustomInput
          label="Or Custom Category"
          value={category}
          onChangeText={setCategory}
          placeholder="Type category name"
        />

        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
          GST Rate (%)
        </Text>
        <View style={styles.gstRow}>
          {GST_OPTIONS.map(rate => {
            const active = gstRate === rate;
            return (
              <TouchableOpacity
                key={rate}
                onPress={() => setGstRate(rate)}
                style={[
                  styles.gstChip,
                  {
                    backgroundColor: active
                      ? colors.primary
                      : colors.background,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? colors.textInverse : colors.textPrimary },
                  ]}
                >
                  {rate}%
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <CustomInput
          label="Item Code (Optional)"
          value={code}
          onChangeText={setCode}
          placeholder="e.g. TNR-12A"
        />
      </CustomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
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
  sectionLabel: {
    ...typography.caption,
    fontWeight: '700',
  },
  gstRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  gstChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  footerStack: {
    gap: spacing.sm,
  },
});
