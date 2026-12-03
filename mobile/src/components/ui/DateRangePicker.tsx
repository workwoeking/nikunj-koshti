import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar } from 'lucide-react-native';
import type { DateRangePreset } from '../../types/models';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing, typography } from '../../theme/tokens';
import {
  getDateRangeForPreset,
  type DateRange,
} from '../../utils/dateFilters';
import { CustomInput } from './CustomInput';
import { CustomModal } from './CustomModal';
import { PrimaryButton } from './PrimaryButton';

const PRESETS: Array<{ key: DateRangePreset; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'this_week', label: 'This Week' },
  { key: 'this_month', label: 'This Month' },
  { key: 'previous_month', label: 'Prev Month' },
  { key: 'this_year', label: 'This Year' },
  { key: 'custom', label: 'Custom' },
];

export interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  presets?: DateRangePreset[];
}

export function DateRangePicker({
  value,
  onChange,
  presets,
}: DateRangePickerProps) {
  const { colors } = useAppTheme();
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [startInput, setStartInput] = useState(value.startDate);
  const [endInput, setEndInput] = useState(value.endDate);

  const visiblePresets = presets
    ? PRESETS.filter(p => presets.includes(p.key))
    : PRESETS;

  const handleSelect = (preset: DateRangePreset) => {
    if (preset === 'custom') {
      setStartInput(value.startDate);
      setEndInput(value.endDate);
      setCustomModalOpen(true);
      return;
    }
    onChange(getDateRangeForPreset(preset));
  };

  const applyCustomRange = () => {
    const start = /^\d{4}-\d{2}-\d{2}$/.test(startInput.trim())
      ? startInput.trim()
      : value.startDate;
    const end = /^\d{4}-\d{2}-\d{2}$/.test(endInput.trim())
      ? endInput.trim()
      : value.endDate;

    onChange(
      getDateRangeForPreset('custom', {
        startDate: start <= end ? start : end,
        endDate: start <= end ? end : start,
      }),
    );
    setCustomModalOpen(false);
  };

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {visiblePresets.map(item => {
          const active = value.preset === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.85}
              onPress={() => handleSelect(item.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              {item.key === 'custom' ? (
                <Calendar
                  size={13}
                  color={active ? colors.textInverse : colors.textSecondary}
                />
              ) : null}
              <Text
                style={[
                  styles.chipText,
                  {
                    color: active ? colors.textInverse : colors.textSecondary,
                  },
                ]}
              >
                {item.key === 'custom' && active
                  ? `${value.startDate} → ${value.endDate}`
                  : item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <CustomModal
        visible={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        title="Custom Date Range"
        subtitle="Enter dates in YYYY-MM-DD format"
        variant="dialog"
        footer={
          <PrimaryButton title="Apply Date Range" onPress={applyCustomRange} />
        }
      >
        <CustomInput
          label="Start Date (YYYY-MM-DD)"
          value={startInput}
          onChangeText={setStartInput}
          placeholder="2026-01-01"
        />
        <CustomInput
          label="End Date (YYYY-MM-DD)"
          value={endInput}
          onChangeText={setEndInput}
          placeholder="2026-12-31"
        />
      </CustomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: {
    ...typography.caption,
    fontWeight: '600',
  },
});
