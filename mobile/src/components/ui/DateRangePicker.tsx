import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ArrowLeft, Calendar, ChevronRight } from 'lucide-react-native';
import type { DateRangePreset } from '../../types/models';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing, typography } from '../../theme/tokens';
import {
  getDateRangeForPreset,
  type DateRange,
} from '../../utils/dateFilters';
import { formatDateISO, formatDisplayDate } from '../../utils/formatters';
import { CustomInput } from './CustomInput';
import { CustomModal } from './CustomModal';
import { PrimaryButton } from './PrimaryButton';

const PRESETS: Array<{ key: DateRangePreset; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'this_week', label: 'This Week' },
  { key: 'this_month', label: 'This Month' },
  { key: 'custom', label: 'Pick Date' },
];

function shiftIsoDate(iso: string, deltaDays: number): string {
  const parts = iso.split('-').map(Number);
  const base =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  base.setDate(base.getDate() + deltaDays);
  return formatDateISO(base);
}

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
  const [singleDateMode, setSingleDateMode] = useState(true);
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
    const validStart = /^\d{4}-\d{2}-\d{2}$/.test(startInput.trim())
      ? startInput.trim()
      : formatDateISO();

    if (singleDateMode) {
      onChange(
        getDateRangeForPreset('custom', {
          startDate: validStart,
          endDate: validStart,
        }),
      );
      setCustomModalOpen(false);
      return;
    }

    const validEnd = /^\d{4}-\d{2}-\d{2}$/.test(endInput.trim())
      ? endInput.trim()
      : validStart;

    onChange(
      getDateRangeForPreset('custom', {
        startDate: validStart <= validEnd ? validStart : validEnd,
        endDate: validStart <= validEnd ? validEnd : validStart,
      }),
    );
    setCustomModalOpen(false);
  };

  const customLabel =
    value.preset === 'custom'
      ? value.startDate === value.endDate
        ? formatDisplayDate(value.startDate)
        : `${formatDisplayDate(value.startDate)} - ${formatDisplayDate(value.endDate)}`
      : 'Pick Date';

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
                numberOfLines={1}
                style={[
                  styles.chipText,
                  {
                    color: active ? colors.textInverse : colors.textSecondary,
                  },
                ]}
              >
                {item.key === 'custom' ? customLabel : item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <CustomModal
        visible={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        title="Select Date"
        subtitle="Filter bills & sales by specific date or range"
        variant="dialog"
        footer={
          <PrimaryButton title="Apply Date Filter" onPress={applyCustomRange} />
        }
      >
        <View style={styles.modeSwitch}>
          <TouchableOpacity
            onPress={() => setSingleDateMode(true)}
            style={[
              styles.modeBtn,
              {
                backgroundColor: singleDateMode
                  ? colors.primary
                  : colors.background,
                borderColor: singleDateMode ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color: singleDateMode
                    ? colors.textInverse
                    : colors.textPrimary,
                },
              ]}
            >
              Single Date
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setSingleDateMode(false)}
            style={[
              styles.modeBtn,
              {
                backgroundColor: !singleDateMode
                  ? colors.primary
                  : colors.background,
                borderColor: !singleDateMode ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color: !singleDateMode
                    ? colors.textInverse
                    : colors.textPrimary,
                },
              ]}
            >
              Date Range
            </Text>
          </TouchableOpacity>
        </View>

        {/* Quick 1-Tap Date Stepper */}
        <View
          style={[
            styles.stepperBox,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => setStartInput(prev => shiftIsoDate(prev, -1))}
            style={[styles.stepBtn, { backgroundColor: colors.surface }]}
          >
            <ArrowLeft size={16} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.stepDate, { color: colors.textPrimary }]}>
            {formatDisplayDate(startInput)}
          </Text>
          <TouchableOpacity
            onPress={() => setStartInput(prev => shiftIsoDate(prev, 1))}
            style={[styles.stepBtn, { backgroundColor: colors.surface }]}
          >
            <ChevronRight size={16} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <CustomInput
          label={singleDateMode ? 'Date (YYYY-MM-DD)' : 'From Date (YYYY-MM-DD)'}
          value={startInput}
          onChangeText={setStartInput}
          placeholder="2026-12-04"
        />

        {!singleDateMode ? (
          <CustomInput
            label="To Date (YYYY-MM-DD)"
            value={endInput}
            onChangeText={setEndInput}
            placeholder="2026-12-31"
          />
        ) : null}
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
    flexShrink: 0,
  },
  chipText: {
    ...typography.caption,
    fontWeight: '600',
    flexShrink: 0,
  },
  modeSwitch: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDate: {
    ...typography.subtitle,
    fontWeight: '700',
  },
});
