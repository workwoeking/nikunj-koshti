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
  Plus,
  Printer,
  Share2,
  Wrench,
} from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  PrimaryButton,
  SearchBar,
  SecondaryButton,
  StatusBadge,
  type BadgeVariant,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import {
  REPAIR_STATUSES,
  useBusinessStore,
} from '../../store/useBusinessStore';
import type { RepairJob, RepairStatus } from '../../types/models';
import {
  formatDateISO,
  formatDisplayDate,
  formatINR,
} from '../../utils/formatters';
import { buildRepairJobCardText } from '../../services/invoiceTemplates';
import { sharePrintableDocument } from '../../services/bluetoothPrinter';
import type { MainTabParamList } from '../../navigation/types';

function statusVariant(status: RepairStatus): BadgeVariant {
  switch (status) {
    case 'received':
      return 'primary';
    case 'under_inspection':
      return 'purple';
    case 'waiting_for_parts':
      return 'warning';
    case 'in_repair':
      return 'primary';
    case 'ready':
      return 'success';
    case 'delivered':
      return 'success';
    case 'cancelled':
      return 'danger';
  }
}

export function RepairScreen() {
  const { colors } = useAppTheme();
  const route = useRoute<RouteProp<MainTabParamList, 'Repair'>>();
  const { business } = useAuthStore();
  const {
    repairs,
    products,
    technicians,
    customers,
    settings,
    createRepairJob,
    updateRepairStatus,
    updateRepairJobDetails,
    addRepairPart,
    recordPayment,
  } = useBusinessStore();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  // Create Job state
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [printerBrand, setPrinterBrand] = useState('');
  const [printerModel, setPrinterModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [printerType, setPrinterType] = useState('Inkjet');
  const [printerCondition, setPrinterCondition] = useState('Good');
  const [complaint, setComplaint] = useState('');
  const [problemDescription, setProblemDescription] = useState('');
  const [accessoriesReceived, setAccessoriesReceived] = useState('Power Cable');
  const [technicianId, setTechnicianId] = useState<string | undefined>();
  const [estimatedCost, setEstimatedCost] = useState('');
  const [advancePayment, setAdvancePayment] = useState('0');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(
    formatDateISO(),
  );
  const [notes, setNotes] = useState('');

  // Spare part form inside detail modal
  const [partName, setPartName] = useState('');
  const [partQty, setPartQty] = useState('1');
  const [partPrice, setPartPrice] = useState('');
  const [selectedPartProductId, setSelectedPartProductId] = useState<
    string | undefined
  >();
  const [laborEdit, setLaborEdit] = useState('');

  useEffect(() => {
    if (route.params?.openNewJob) {
      setCreateOpen(true);
    }
  }, [route.params?.openNewJob]);

  const selectedJob: RepairJob | null = useMemo(
    () => repairs.find(r => r.id === selectedJobId) ?? null,
    [repairs, selectedJobId],
  );

  const filteredRepairs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return repairs.filter(job => {
      if (statusFilter !== 'all' && job.status !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        job.jobNumber.toLowerCase().includes(q) ||
        job.customerName.toLowerCase().includes(q) ||
        job.printerBrand.toLowerCase().includes(q) ||
        job.printerModel.toLowerCase().includes(q) ||
        job.serialNumber.toLowerCase().includes(q)
      );
    });
  }, [repairs, query, statusFilter]);

  const handleCreateJob = async () => {
    if (!customerName.trim() || !customerMobile.trim()) {
      Alert.alert('Required', 'Customer name and mobile number are required.');
      return;
    }
    if (!printerBrand.trim() || !printerModel.trim() || !complaint.trim()) {
      Alert.alert(
        'Required',
        'Printer brand, model, and customer complaint are required.',
      );
      return;
    }

    const job = await createRepairJob({
      customerId,
      customerName,
      customerMobile,
      printerBrand,
      printerModel,
      serialNumber,
      printerType,
      printerCondition,
      complaint,
      problemDescription,
      accessoriesReceived,
      technicianId,
      estimatedCost: Number(estimatedCost) || 0,
      advancePayment: Number(advancePayment) || 0,
      expectedDeliveryDate,
      notes,
    });

    setCustomerId(undefined);
    setCustomerName('');
    setCustomerMobile('');
    setPrinterBrand('');
    setPrinterModel('');
    setSerialNumber('');
    setComplaint('');
    setProblemDescription('');
    setEstimatedCost('');
    setAdvancePayment('0');
    setNotes('');
    setCreateOpen(false);
    setSelectedJobId(job.id);
  };

  const handleAddSparePart = async () => {
    if (!selectedJob) {
      return;
    }
    const qty = Number(partQty) || 1;
    const price = Number(partPrice) || 0;
    if (!partName.trim() || price <= 0) {
      Alert.alert('Spare Part', 'Enter part name and valid price.');
      return;
    }
    const res = await addRepairPart({
      jobId: selectedJob.id,
      productId: selectedPartProductId,
      partName,
      quantity: qty,
      unitPrice: price,
    });
    if (!res.ok) {
      Alert.alert('Stock Error', res.error ?? 'Could not add spare part.');
      return;
    }
    setPartName('');
    setPartQty('1');
    setPartPrice('');
    setSelectedPartProductId(undefined);
  };

  const handleSaveLabor = async () => {
    if (!selectedJob) {
      return;
    }
    await updateRepairJobDetails(selectedJob.id, {
      laborCharges: Number(laborEdit) || 0,
    });
    Alert.alert('Updated', 'Labor charges recalculated.');
  };

  const handleCollectRemaining = async () => {
    if (!selectedJob || selectedJob.remainingPayment <= 0) {
      return;
    }
    await recordPayment({
      partyType: 'customer',
      partyId: selectedJob.customerId,
      partyName: selectedJob.customerName,
      repairJobId: selectedJob.id,
      amount: selectedJob.remainingPayment,
      paymentMode: 'cash',
      referenceNote: `Repair balance for ${selectedJob.jobNumber}`,
    });
    Alert.alert('Payment Recorded', 'Remaining repair payment settled.');
  };

  const handleShareJobCard = async () => {
    if (!selectedJob || !business) {
      return;
    }
    const text = buildRepairJobCardText(selectedJob, business);
    await sharePrintableDocument(`Job Card ${selectedJob.jobNumber}`, text);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Printer Repair Jobs"
        subtitle={`${repairs.length} total job(s)`}
        rightAccessory={
          <TouchableOpacity
            onPress={() => setCreateOpen(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>New Job</Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search Job ID, customer, brand, model..."
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            onPress={() => setStatusFilter('all')}
            style={[
              styles.chip,
              {
                backgroundColor:
                  statusFilter === 'all' ? colors.primary : colors.surface,
                borderColor:
                  statusFilter === 'all' ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    statusFilter === 'all' ? colors.textInverse : colors.textSecondary,
                },
              ]}
            >
              All ({repairs.length})
            </Text>
          </TouchableOpacity>
          {REPAIR_STATUSES.map(st => {
            const active = statusFilter === st.key;
            return (
              <TouchableOpacity
                key={st.key}
                onPress={() => setStatusFilter(st.key)}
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
                  {st.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {filteredRepairs.length === 0 ? (
          <EmptyState
            title="No Repair Jobs Yet"
            description="Create a repair job card to track printer intake, spare parts, technician assignment, and delivery."
            icon={<Wrench size={26} color={colors.primary} />}
            actionLabel="Create Repair Job"
            onAction={() => setCreateOpen(true)}
          />
        ) : (
          filteredRepairs.map(job => (
            <TouchableOpacity
              key={job.id}
              activeOpacity={0.85}
              onPress={() => {
                setSelectedJobId(job.id);
                setLaborEdit(String(job.laborCharges));
              }}
              style={[
                styles.jobCard,
                shadows.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.jobHeader}>
                <View style={styles.flex}>
                  <Text style={[styles.jobNo, { color: colors.primary }]}>
                    {job.jobNumber}
                  </Text>
                  <Text style={[styles.jobPrinter, { color: colors.textPrimary }]}>
                    {job.printerBrand} {job.printerModel} ({job.printerType})
                  </Text>
                </View>
                <StatusBadge
                  label={
                    REPAIR_STATUSES.find(s => s.key === job.status)?.label ??
                    job.status
                  }
                  variant={statusVariant(job.status)}
                />
              </View>

              <Text
                numberOfLines={2}
                style={[styles.complaint, { color: colors.textSecondary }]}
              >
                Complaint: {job.complaint}
              </Text>

              <View
                style={[styles.divider, { backgroundColor: colors.borderSubtle }]}
              />

              <View style={styles.jobFooter}>
                <View>
                  <Text style={[styles.meta, { color: colors.textPrimary }]}>
                    {job.customerName} • {job.customerMobile}
                  </Text>
                  <Text style={[styles.metaSmall, { color: colors.textMuted }]}>
                    Tech: {job.technicianName || 'Unassigned'} • Due:{' '}
                    {formatDisplayDate(job.expectedDeliveryDate)}
                  </Text>
                </View>
                <View style={styles.costCol}>
                  <Text style={[styles.costText, { color: colors.textPrimary }]}>
                    {formatINR(job.finalCost)}
                  </Text>
                  {job.remainingPayment > 0 ? (
                    <Text style={[styles.dueText, { color: colors.danger }]}>
                      Bal: {formatINR(job.remainingPayment)}
                    </Text>
                  ) : null}
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* New Repair Job Modal */}
      <CustomModal
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Repair Job Card"
        subtitle={`Auto Job ID: ${settings.repairJobPrefix}${String(settings.nextRepairJobNumber).padStart(4, '0')}`}
        footer={<PrimaryButton title="Create Job Card" onPress={handleCreateJob} />}
      >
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
                    setCustomerId(c.id);
                    setCustomerName(c.name);
                    setCustomerMobile(c.mobile);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        customerId === c.id
                          ? colors.primarySoft
                          : colors.background,
                      borderColor:
                        customerId === c.id ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: colors.primary }]}>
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
          placeholder="Amit Verma"
        />
        <CustomInput
          label="Mobile Number"
          required
          value={customerMobile}
          onChangeText={setCustomerMobile}
          keyboardType="phone-pad"
          placeholder="9876543210"
        />

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Printer Brand"
              required
              value={printerBrand}
              onChangeText={setPrinterBrand}
              placeholder="HP / Epson / Canon"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Printer Model"
              required
              value={printerModel}
              onChangeText={setPrinterModel}
              placeholder="L3250 / LaserJet 1020"
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Serial Number"
              value={serialNumber}
              onChangeText={setSerialNumber}
              placeholder="SN-883492"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Printer Type"
              value={printerType}
              onChangeText={setPrinterType}
              placeholder="Inkjet / Laser / Thermal"
            />
          </View>
        </View>

        <CustomInput
          label="Printer Condition"
          value={printerCondition}
          onChangeText={setPrinterCondition}
          placeholder="Minor scratches, tray intact"
        />
        <CustomInput
          label="Customer Complaint"
          required
          value={complaint}
          onChangeText={setComplaint}
          placeholder="Paper jam & blank page printing"
        />
        <CustomInput
          label="Problem Description"
          multiline
          value={problemDescription}
          onChangeText={setProblemDescription}
          placeholder="Detailed technician inspection notes"
        />
        <CustomInput
          label="Accessories Received"
          value={accessoriesReceived}
          onChangeText={setAccessoriesReceived}
          placeholder="Power cable, USB cable, Toner cartridge"
        />

        {technicians.length > 0 ? (
          <View style={styles.sectionGap}>
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Assign Technician
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {technicians.map(t => (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTechnicianId(t.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        technicianId === t.id
                          ? colors.purpleSoft
                          : colors.background,
                      borderColor:
                        technicianId === t.id ? colors.purple : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: colors.purple }]}>
                    {t.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Estimated Cost (₹)"
              value={estimatedCost}
              onChangeText={setEstimatedCost}
              keyboardType="numeric"
              placeholder="1200"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Advance Payment (₹)"
              value={advancePayment}
              onChangeText={setAdvancePayment}
              keyboardType="numeric"
              placeholder="300"
            />
          </View>
        </View>

        <CustomInput
          label="Expected Delivery Date (YYYY-MM-DD)"
          value={expectedDeliveryDate}
          onChangeText={setExpectedDeliveryDate}
        />
        <CustomInput
          label="Job Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Call customer before replacing printhead"
        />
      </CustomModal>

      {/* Repair Job Detail Modal */}
      <CustomModal
        visible={Boolean(selectedJob)}
        onClose={() => setSelectedJobId(null)}
        title={selectedJob?.jobNumber ?? 'Repair Job'}
        subtitle={
          selectedJob
            ? `${selectedJob.printerBrand} ${selectedJob.printerModel} • ${selectedJob.customerName}`
            : undefined
        }
      >
        {selectedJob ? (
          <View style={styles.detailWrap}>
            {/* Status Stepper Buttons */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Update Job Status
            </Text>
            <View style={styles.statusGrid}>
              {REPAIR_STATUSES.map(st => {
                const active = selectedJob.status === st.key;
                return (
                  <TouchableOpacity
                    key={st.key}
                    onPress={() => updateRepairStatus(selectedJob.id, st.key)}
                    style={[
                      styles.chip,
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
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Cost Summary */}
            <View
              style={[
                styles.costBox,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                Parts: {formatINR(selectedJob.partsTotal)} • Labor:{' '}
                {formatINR(selectedJob.laborCharges)}
              </Text>
              <Text style={[styles.costBig, { color: colors.primary }]}>
                Final Cost: {formatINR(selectedJob.finalCost)}
              </Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                Advance: {formatINR(selectedJob.advancePayment)} • Remaining:{' '}
                {formatINR(selectedJob.remainingPayment)}
              </Text>
            </View>

            {/* Labor Charges Editor */}
            <View style={styles.row}>
              <View style={styles.flex}>
                <CustomInput
                  label="Labor Charges (₹)"
                  value={laborEdit}
                  onChangeText={setLaborEdit}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.saveLaborBtn}>
                <SecondaryButton
                  title="Update"
                  onPress={handleSaveLabor}
                  fullWidth={false}
                />
              </View>
            </View>

            {/* Add Spare Parts */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Spare Parts Used ({selectedJob.parts.length})
            </Text>
            {selectedJob.parts.map(pt => (
              <View
                key={pt.id}
                style={[
                  styles.partRow,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <Text style={[styles.meta, { color: colors.textPrimary }]}>
                  {pt.partName} × {pt.quantity}
                </Text>
                <Text style={[styles.meta, { color: colors.primary }]}>
                  {formatINR(pt.totalPrice)}
                </Text>
              </View>
            ))}

            {products.filter(p => p.currentStock > 0).length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {products
                  .filter(p => p.currentStock > 0)
                  .slice(0, 8)
                  .map(p => (
                    <TouchableOpacity
                      key={p.id}
                      onPress={() => {
                        setSelectedPartProductId(p.id);
                        setPartName(p.name);
                        setPartPrice(String(p.sellingPrice));
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor:
                            selectedPartProductId === p.id
                              ? colors.primarySoft
                              : colors.background,
                          borderColor:
                            selectedPartProductId === p.id
                              ? colors.primary
                              : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: colors.primary }]}>
                        {p.name} ({p.currentStock})
                      </Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            ) : null}

            <CustomInput
              label="Spare Part Name"
              value={partName}
              onChangeText={setPartName}
              placeholder="Pickup roller / Fuser film"
            />
            <View style={styles.row}>
              <View style={styles.flex}>
                <CustomInput
                  label="Qty"
                  value={partQty}
                  onChangeText={setPartQty}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.flex}>
                <CustomInput
                  label="Price (₹)"
                  value={partPrice}
                  onChangeText={setPartPrice}
                  keyboardType="numeric"
                />
              </View>
            </View>
            <SecondaryButton
              title="+ Add Spare Part (Auto-Deduct Stock)"
              onPress={handleAddSparePart}
            />

            {/* Status History Timeline */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Repair Timeline ({selectedJob.history.length})
            </Text>
            {selectedJob.history.map(h => (
              <View key={h.id} style={styles.historyRow}>
                <View
                  style={[styles.dot, { backgroundColor: colors.primary }]}
                />
                <View style={styles.flex}>
                  <Text style={[styles.meta, { color: colors.textPrimary }]}>
                    {h.newStatus.replace(/_/g, ' ').toUpperCase()} — {h.note}
                  </Text>
                  <Text style={[styles.metaSmall, { color: colors.textMuted }]}>
                    {formatDisplayDate(h.createdAt)}
                  </Text>
                </View>
              </View>
            ))}

            {selectedJob.remainingPayment > 0 ? (
              <PrimaryButton
                title={`Collect Remaining ${formatINR(selectedJob.remainingPayment)}`}
                variant="success"
                onPress={handleCollectRemaining}
              />
            ) : null}

            <SecondaryButton
              title="Share / Print Repair Job Card"
              leftIcon={<Share2 size={16} color={colors.primary} />}
              onPress={handleShareJobCard}
            />
            <SecondaryButton
              title="Mark Delivered"
              leftIcon={<Printer size={16} color={colors.primary} />}
              onPress={() =>
                updateRepairStatus(
                  selectedJob.id,
                  'delivered',
                  'Delivered to customer',
                )
              }
            />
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
  jobCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  jobHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  jobNo: {
    ...typography.caption,
    fontWeight: '700',
  },
  jobPrinter: {
    ...typography.subtitle,
  },
  complaint: {
    ...typography.body,
  },
  divider: { height: 1 },
  jobFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  meta: {
    ...typography.caption,
    fontWeight: '600',
  },
  metaSmall: {
    ...typography.micro,
  },
  costCol: {
    alignItems: 'flex-end',
  },
  costText: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  dueText: {
    ...typography.micro,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sectionGap: { gap: spacing.xs },
  sectionLabel: {
    ...typography.caption,
    fontWeight: '700',
  },
  detailWrap: { gap: spacing.md },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  costBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: 4,
  },
  costBig: {
    ...typography.h3,
    fontWeight: '700',
  },
  saveLaborBtn: {
    justifyContent: 'flex-end',
  },
  partRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.sm + 2,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 5,
  },
});
