import type { DateRangePreset } from '../types/models';
import { formatDateISO } from './formatters';

export interface DateRange {
  startDate: string;
  endDate: string;
  preset: DateRangePreset;
}

export function getDateRangeForPreset(
  preset: DateRangePreset,
  custom?: { startDate: string; endDate: string },
  referenceDate: Date = new Date(),
): DateRange {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );

  switch (preset) {
    case 'today': {
      const iso = formatDateISO(today);
      return { startDate: iso, endDate: iso, preset };
    }
    case 'yesterday': {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const iso = formatDateISO(y);
      return { startDate: iso, endDate: iso, preset };
    }
    case 'this_week': {
      const start = new Date(today);
      const day = start.getDay();
      const diff = day === 0 ? 6 : day - 1; // Monday start
      start.setDate(start.getDate() - diff);
      return {
        startDate: formatDateISO(start),
        endDate: formatDateISO(today),
        preset,
      };
    }
    case 'this_month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return {
        startDate: formatDateISO(start),
        endDate: formatDateISO(today),
        preset,
      };
    }
    case 'previous_month': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        startDate: formatDateISO(start),
        endDate: formatDateISO(end),
        preset,
      };
    }
    case 'this_year': {
      const start = new Date(today.getFullYear(), 0, 1);
      return {
        startDate: formatDateISO(start),
        endDate: formatDateISO(today),
        preset,
      };
    }
    case 'custom': {
      const fallback = formatDateISO(today);
      return {
        startDate: custom?.startDate || fallback,
        endDate: custom?.endDate || fallback,
        preset: 'custom',
      };
    }
  }
}

export function isDateWithinRange(dateStr: string, range: DateRange): boolean {
  if (!dateStr) {
    return false;
  }
  const iso = dateStr.slice(0, 10);
  return iso >= range.startDate && iso <= range.endDate;
}
