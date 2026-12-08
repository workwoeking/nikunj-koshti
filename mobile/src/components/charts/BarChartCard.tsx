import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { formatINR } from '../../utils/formatters';

export interface BarDatum {
  label: string;
  value: number;
  color?: string;
}

export interface BarChartCardProps {
  title: string;
  subtitle?: string;
  data: BarDatum[];
  emptyMessage?: string;
}

export function BarChartCard({
  title,
  subtitle,
  data,
  emptyMessage = 'No records in this period yet.',
}: BarChartCardProps) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const maxVal = Math.max(...data.map(d => d.value), 0);
  const chartHeight = 140;
  const chartWidth = Math.max(240, Math.min(540, width - 72));
  const barSlot = data.length > 0 ? chartWidth / data.length : 40;
  const barWidth = Math.min(28, Math.max(12, barSlot * 0.55));

  return (
    <View
      style={[
        styles.card,
        shadows.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {maxVal <= 0 ? (
        <View
          style={[
            styles.emptyBox,
            { backgroundColor: colors.background, borderColor: colors.borderSubtle },
          ]}
        >
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            {emptyMessage}
          </Text>
        </View>
      ) : (
        <View style={styles.svgWrap}>
          <Svg width="100%" height={chartHeight + 28} viewBox={`0 0 ${chartWidth} ${chartHeight + 28}`}>
            {data.map((item, idx) => {
              const barH = Math.max(4, Math.round((item.value / maxVal) * (chartHeight - 20)));
              const x = idx * barSlot + (barSlot - barWidth) / 2;
              const y = chartHeight - barH;
              return (
                <React.Fragment key={`${item.label}-${idx}`}>
                  <Rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barH}
                    rx={6}
                    fill={item.color ?? colors.primary}
                  />
                  <SvgText
                    x={x + barWidth / 2}
                    y={chartHeight + 18}
                    fontSize={10}
                    fill={colors.textSecondary}
                    textAnchor="middle"
                  >
                    {item.label}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
          <View style={styles.legendRow}>
            {data.map((d, i) => (
              <Text
                key={`${d.label}-val-${i}`}
                style={[styles.legendItem, { color: colors.textSecondary }]}
              >
                {d.label}: {formatINR(d.value)}
              </Text>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    gap: 2,
  },
  title: {
    ...typography.h3,
  },
  subtitle: {
    ...typography.caption,
  },
  emptyBox: {
    height: 110,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  emptyText: {
    ...typography.caption,
    textAlign: 'center',
  },
  svgWrap: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    width: '100%',
  },
  legendItem: {
    ...typography.micro,
  },
});
