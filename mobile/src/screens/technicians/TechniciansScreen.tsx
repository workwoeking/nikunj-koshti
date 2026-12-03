import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Plus, Wrench } from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  PrimaryButton,
  StatusBadge,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';

export function TechniciansScreen() {
  const { colors } = useAppTheme();
  const navigation = useNavigation();
  const { technicians, repairs, addTechnician } = useBusinessStore();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [specialization, setSpecialization] = useState(
    'Laser & Inkjet Printer Repair',
  );

  const handleSave = async () => {
    if (!name.trim() || !mobile.trim()) {
      Alert.alert('Required', 'Technician name and mobile are required.');
      return;
    }
    await addTechnician({ name, mobile, email, specialization });
    setName('');
    setMobile('');
    setEmail('');
    setOpen(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Technicians"
        subtitle={`${technicians.length} active technician(s)`}
        onBack={() => navigation.goBack()}
        rightAccessory={
          <TouchableOpacity
            onPress={() => setOpen(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.listContent}>
        {technicians.length === 0 ? (
          <EmptyState
            title="No Technicians Added"
            description="Add your repair technicians so you can assign jobs and track repair workload."
            icon={<Wrench size={26} color={colors.purple} />}
            actionLabel="Add Technician"
            onAction={() => setOpen(true)}
          />
        ) : (
          technicians.map(t => {
            const assigned = repairs.filter(r => r.technicianId === t.id);
            const active = assigned.filter(
              r => !['delivered', 'cancelled'].includes(r.status),
            ).length;
            return (
              <View
                key={t.id}
                style={[
                  styles.card,
                  shadows.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flex}>
                    <Text style={[styles.title, { color: colors.textPrimary }]}>
                      {t.name}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>
                      {t.specialization} • {t.mobile}
                    </Text>
                  </View>
                  <StatusBadge
                    label={`${active} Active / ${assigned.length} Total`}
                    variant="purple"
                  />
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <CustomModal
        visible={open}
        onClose={() => setOpen(false)}
        title="Add Technician"
        footer={<PrimaryButton title="Save Technician" onPress={handleSave} />}
      >
        <CustomInput label="Full Name" required value={name} onChangeText={setName} placeholder="Suresh Nair" />
        <CustomInput label="Mobile Number" required value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
        <CustomInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <CustomInput label="Specialization" value={specialization} onChangeText={setSpecialization} />
      </CustomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  addBtnText: { ...typography.caption, color: '#FFFFFF', fontWeight: '700' },
  listContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.subtitle },
  meta: { ...typography.caption, marginTop: 2 },
});
