import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Phone } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import type {
  BusinessProfile,
  BusinessSettings,
  SaleInvoice,
} from '../../types/models';
import {
  amountInWordsINR,
  formatDisplayDate,
  formatINR,
} from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';

export interface BillSlipPreviewProps {
  invoice: SaleInvoice;
  business: BusinessProfile;
  settings: BusinessSettings;
}

const ROYAL_BLUE = '#0B4EA2';
const NAVY = '#0F2D6B';
const INK_BLUE = '#0D2B7A';
const CRIMSON = '#D91E18';
const SKY_BLUE = '#2B8BE6';
const SOFT_ICE = '#EEF4FC';
const RULE_BLUE = '#6B8CC7';
const SLATE = '#1E293B';
const MUTED = '#475569';
const WHITE = '#FFFFFF';
const DANGER_RED = '#B42318';
const DANGER_BG = '#FEF2F2';
const PAID_BG = '#ECFDF3';
const PAID_GREEN = '#027A48';

interface TableDisplayRow {
  key: string;
  sr: string;
  description: string;
  qty: string;
  rate: string;
  amount: string;
  isSummary?: boolean;
}

function fmtPlain(n: number): string {
  const num = Number.isFinite(n) ? n : 0;
  return num % 1 === 0 ? String(num) : num.toFixed(2);
}

function splitPhoneLines(mobile: string): string[] {
  const parts = mobile
    .split(/[/,\n|]+/)
    .map(p => p.trim())
    .filter(Boolean);
  if (parts.length > 0) {
    return parts.slice(0, 2);
  }
  return ['63519 62294', '84011 89346'];
}

export function BillSlipPreview({
  invoice,
  business,
  settings,
}: BillSlipPreviewProps) {
  const layout = useResponsiveLayout();
  const formattedDate = formatDisplayDate(invoice.saleDate);
  const phones = splitPhoneLines(business.mobile);
  const rawName = (business.name || 'N.K TECHNOLOGIES').trim();
  const nkMatch = /^(N\.K)\s+(.+)$/i.exec(rawName);

  const addressLine = [business.address, business.pinCode]
    .filter(Boolean)
    .join(' - ')
    .replace(/,\s*-\s*/, ' - ');

  const jurisdictionText = business.address.toLowerCase().includes('ahmedabad')
    ? 'Subject to Ahmedabad Jurisdiction'
    : business.state
    ? `Subject to ${business.state} Jurisdiction`
    : settings.invoiceFooter || 'Subject to Jurisdiction';

  const isPendingOrCancelled =
    invoice.status === 'cancelled' ||
    invoice.status === 'refunded' ||
    invoice.balanceDue > 0;

  const statusLabel =
    invoice.status === 'cancelled' || invoice.status === 'refunded'
      ? invoice.status.toUpperCase()
      : invoice.balanceDue > 0
      ? `PENDING: ${formatINR(invoice.balanceDue)}`
      : `PAID (${invoice.paymentMode.toUpperCase()})`;

  const displayRows: TableDisplayRow[] = invoice.items.map((item, idx) => ({
    key: item.id,
    sr: String(idx + 1).padStart(2, '0'),
    description: item.description,
    qty: String(item.quantity).padStart(2, '0'),
    rate: fmtPlain(item.unitPrice),
    amount: fmtPlain(item.lineTotal),
  }));

  const totalDiscount = invoice.itemDiscountTotal + invoice.invoiceDiscount;
  if (totalDiscount > 0) {
    displayRows.push({
      key: 'summary-discount',
      sr: '',
      description: 'Discount',
      qty: '',
      rate: '',
      amount: `-${fmtPlain(totalDiscount)}`,
      isSummary: true,
    });
  }
  if (invoice.invoiceType === 'gst' && invoice.totalTax > 0) {
    displayRows.push({
      key: 'summary-gst',
      sr: '',
      description: invoice.isInterstate ? 'IGST' : 'CGST + SGST',
      qty: '',
      rate: '',
      amount: fmtPlain(invoice.totalTax),
      isSummary: true,
    });
  }
  if (invoice.additionalCharges > 0) {
    displayRows.push({
      key: 'summary-extra',
      sr: '',
      description: 'Extra Charges',
      qty: '',
      rate: '',
      amount: fmtPlain(invoice.additionalCharges),
      isSummary: true,
    });
  }

  const totalSlots = Math.max(9, displayRows.length);
  while (displayRows.length < totalSlots) {
    displayRows.push({
      key: `blank-${displayRows.length}`,
      sr: '',
      description: '',
      qty: '',
      rate: '',
      amount: '',
    });
  }

  return (
    <View style={styles.card}>
      <View
        style={[
          styles.innerPad,
          layout.isSmallPhone && styles.innerPadCompact,
        ]}
      >
        {/* Header: Brand Title + Phone Box */}
        <View style={styles.headerTopRow}>
          <View style={styles.titleBlock}>
            {nkMatch ? (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={[
                  styles.brandTitle,
                  { fontSize: layout.scaleFont(16.5) },
                ]}
              >
                <Text style={styles.brandBlue}>{nkMatch[1]} </Text>
                <Text style={styles.brandRed}>
                  {nkMatch[2].toUpperCase()}
                </Text>
              </Text>
            ) : (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={[
                  styles.brandTitle,
                  styles.brandBlue,
                  { fontSize: layout.scaleFont(16.5) },
                ]}
              >
                {rawName.toUpperCase()}
              </Text>
            )}
            {business.ownerName ? (
              <Text numberOfLines={1} style={styles.ownerText}>
                Prop: {business.ownerName}
              </Text>
            ) : null}
          </View>

          <View style={styles.phoneBadge}>
            <View style={styles.phoneIconCircle}>
              <Phone size={11} color={WHITE} />
            </View>
            <View>
              {phones.map(ph => (
                <Text key={ph} style={styles.phoneText}>
                  {ph}
                </Text>
              ))}
            </View>
          </View>
        </View>

        {/* Sub-header & Address */}
        <Text style={styles.taglineText}>
          Cartridge Refilling, Printer Sales & Service
        </Text>
        <Text style={styles.addressText}>{addressLine}</Text>

        {/* Supported Printer Brands Strip */}
        <View style={styles.brandStrip}>
          <Text style={styles.bToshiba}>TOSHIBA</Text>
          <View style={styles.bSamsungPill}>
            <Text style={styles.bSamsungText}>SAMSUNG</Text>
          </View>
          <Text style={styles.bCanon}>Canon</Text>
          <Text style={styles.bPantum}>PANTUM</Text>
          <Text style={styles.bXerox}>xerox</Text>
          <Text style={styles.bBrother}>brother</Text>
          <Text style={styles.bEpson}>EPSON</Text>
          <View style={styles.bHpCircle}>
            <Text style={styles.bHpText}>hp</Text>
          </View>
        </View>

        {/* Party & Bill Meta Row */}
        <View style={styles.metaRow}>
          <View style={styles.partyBox}>
            <View style={styles.fieldLineRow}>
              <Text style={styles.fieldLabel}>M/s. :</Text>
              <View style={styles.fieldValueWrap}>
                <Text numberOfLines={1} style={styles.fieldValueText}>
                  {invoice.customerName}
                </Text>
              </View>
            </View>
            <View style={styles.fieldLineRow}>
              <Text style={styles.fieldLabel}>Mob. :</Text>
              <View style={styles.fieldValueWrap}>
                <Text numberOfLines={1} style={styles.fieldValueText}>
                  {invoice.customerMobile || '—'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.billBox}>
            <View style={styles.fieldLineRow}>
              <Text style={styles.fieldLabel}>Bill No.:</Text>
              <Text numberOfLines={1} style={styles.billNoValue}>
                {invoice.invoiceNumber}
              </Text>
            </View>
            <View style={styles.fieldLineRow}>
              <Text style={styles.fieldLabel}>Date :</Text>
              <View style={styles.fieldValueWrap}>
                <Text numberOfLines={1} style={styles.dateValue}>
                  {formattedDate}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Crisp Items Table */}
        <View style={styles.tableBox}>
          <View style={styles.tableHeader}>
            <Text style={[styles.thText, styles.colSr, styles.thDivRight]}>
              Sr.No
            </Text>
            <Text style={[styles.thText, styles.colDesc, styles.thDivRight]}>
              Description
            </Text>
            <Text style={[styles.thText, styles.colQty, styles.thDivRight]}>
              Qty.
            </Text>
            <Text style={[styles.thText, styles.colRate, styles.thDivRight]}>
              Rate
            </Text>
            <Text style={[styles.thText, styles.colAmt]}>Amount</Text>
          </View>

          {displayRows.map((row, index) => {
            const isLast = index === displayRows.length - 1;
            return (
              <View
                key={row.key}
                style={[styles.tRow, !isLast && styles.tRowBorder]}
              >
                <Text style={[styles.tdCenter, styles.colSr, styles.tdDivRight]}>
                  {row.sr}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    row.isSummary ? styles.tdSummaryDesc : styles.tdDesc,
                    styles.colDesc,
                    styles.tdDivRight,
                  ]}
                >
                  {row.description}
                </Text>
                <Text
                  style={[styles.tdCenter, styles.colQty, styles.tdDivRight]}
                >
                  {row.qty}
                </Text>
                <Text
                  style={[styles.tdCenter, styles.colRate, styles.tdDivRight]}
                >
                  {row.rate}
                </Text>
                <Text style={[styles.tdAmt, styles.colAmt]}>{row.amount}</Text>
              </View>
            );
          })}

          {/* Total Bar */}
          <View style={styles.totalFooterRow}>
            <View style={styles.totalLeftEmpty}>
              <View
                style={[
                  styles.statusPill,
                  isPendingOrCancelled ? styles.statusPillWarn : styles.statusPillPaid,
                ]}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    isPendingOrCancelled
                      ? styles.statusTextWarn
                      : styles.statusTextPaid,
                  ]}
                >
                  {statusLabel}
                </Text>
              </View>
            </View>
            <View style={styles.totalRightBox}>
              <Text style={styles.totalWord}>TOTAL</Text>
              <Text style={styles.totalAmount}>
                {fmtPlain(invoice.grandTotal)}/-
              </Text>
            </View>
          </View>
        </View>

        {/* Bottom Words & Signature Boxes */}
        <View style={styles.bottomBoxesRow}>
          <View style={styles.wordsBox}>
            <Text style={styles.rsLabel}>Rs. :</Text>
            <View style={styles.wordsLine}>
              <Text numberOfLines={2} style={styles.wordsText}>
                {amountInWordsINR(invoice.grandTotal)}
              </Text>
            </View>
          </View>

          <View style={styles.signBox}>
            <Text style={styles.forShopText}>
              For, N.K Technologies
            </Text>
            <Text style={styles.signSubText}>
              {business.ownerName || 'Authorised Signatory'}
            </Text>
          </View>
        </View>

        {/* Jurisdiction Notice */}
        <View style={styles.jurisdictionRow}>
          <View style={styles.infoCircle}>
            <Text style={styles.infoGlyph}>i</Text>
          </View>
          <Text style={styles.jurisdictionText}>{jurisdictionText}</Text>
        </View>
      </View>

      {/* Bottom Two-Tone Blue Wave Accent */}
      <Svg
        width="100%"
        height={22}
        viewBox="0 0 400 26"
        preserveAspectRatio="none"
      >
        <Path
          d="M0,12 C110,24 260,0 400,10 L400,26 L0,26 Z"
          fill={SKY_BLUE}
        />
        <Path
          d="M0,16 C125,27 270,4 400,14 L400,26 L0,26 Z"
          fill={ROYAL_BLUE}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: WHITE,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C7D7F2',
    overflow: 'hidden',
  },
  innerPad: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 6,
  },
  innerPadCompact: {
    paddingHorizontal: 7,
    paddingTop: 8,
    gap: 5,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  brandBlue: {
    color: ROYAL_BLUE,
  },
  brandRed: {
    color: CRIMSON,
  },
  ownerText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: MUTED,
    marginTop: 1,
  },
  phoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.3,
    borderColor: ROYAL_BLUE,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 3.5,
    backgroundColor: WHITE,
  },
  phoneIconCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: ROYAL_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: NAVY,
    lineHeight: 11,
  },
  taglineText: {
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '800',
    color: NAVY,
  },
  addressText: {
    textAlign: 'center',
    fontSize: 7.8,
    fontWeight: '600',
    color: NAVY,
    lineHeight: 10.5,
    marginTop: -2,
  },
  brandStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  bToshiba: {
    fontSize: 7,
    fontWeight: '900',
    color: NAVY,
    letterSpacing: 0.2,
  },
  bSamsungPill: {
    backgroundColor: ROYAL_BLUE,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  bSamsungText: {
    fontSize: 6.5,
    fontWeight: '900',
    color: WHITE,
  },
  bCanon: {
    fontSize: 8.5,
    fontWeight: '900',
    color: CRIMSON,
  },
  bPantum: {
    fontSize: 7,
    fontWeight: '900',
    color: SLATE,
  },
  bXerox: {
    fontSize: 8,
    fontWeight: '800',
    color: CRIMSON,
  },
  bBrother: {
    fontSize: 7.5,
    fontWeight: '800',
    color: ROYAL_BLUE,
  },
  bEpson: {
    fontSize: 7.5,
    fontWeight: '900',
    color: ROYAL_BLUE,
  },
  bHpCircle: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: ROYAL_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bHpText: {
    fontSize: 8,
    fontWeight: '900',
    fontStyle: 'italic',
    color: WHITE,
    lineHeight: 10,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 6,
  },
  partyBox: {
    flex: 1.65,
    borderWidth: 1.1,
    borderColor: ROYAL_BLUE,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 5,
    gap: 4,
    backgroundColor: WHITE,
  },
  billBox: {
    flex: 1,
    borderWidth: 1.1,
    borderColor: ROYAL_BLUE,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 5,
    gap: 4,
    backgroundColor: WHITE,
  },
  fieldLineRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  fieldLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: ROYAL_BLUE,
  },
  fieldValueWrap: {
    flex: 1,
    borderBottomWidth: 0.9,
    borderBottomColor: RULE_BLUE,
    paddingBottom: 1,
  },
  fieldValueText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: INK_BLUE,
  },
  billNoValue: {
    flex: 1,
    fontSize: 9.5,
    fontWeight: '800',
    color: NAVY,
  },
  dateValue: {
    fontSize: 8.8,
    fontWeight: '700',
    color: INK_BLUE,
  },
  tableBox: {
    borderWidth: 1.2,
    borderColor: ROYAL_BLUE,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: WHITE,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: ROYAL_BLUE,
    alignItems: 'center',
    paddingVertical: 4.5,
  },
  thText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: WHITE,
    textAlign: 'center',
  },
  thDivRight: {
    borderRightWidth: 0.8,
    borderRightColor: 'rgba(255,255,255,0.45)',
  },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 19,
  },
  tRowBorder: {
    borderBottomWidth: 0.8,
    borderBottomColor: RULE_BLUE,
  },
  tdDivRight: {
    borderRightWidth: 0.8,
    borderRightColor: ROYAL_BLUE,
    height: '100%',
    textAlignVertical: 'center',
  },
  tdCenter: {
    fontSize: 8.8,
    fontWeight: '700',
    color: INK_BLUE,
    textAlign: 'center',
    paddingVertical: 2.5,
  },
  tdDesc: {
    fontSize: 9,
    fontWeight: '700',
    color: INK_BLUE,
    paddingHorizontal: 5,
    paddingVertical: 2.5,
  },
  tdSummaryDesc: {
    fontSize: 8.2,
    fontWeight: '600',
    color: MUTED,
    paddingHorizontal: 5,
    paddingVertical: 2.5,
  },
  tdAmt: {
    fontSize: 8.8,
    fontWeight: '800',
    color: INK_BLUE,
    textAlign: 'center',
    paddingVertical: 2.5,
  },
  colSr: { width: '11%' },
  colDesc: { flex: 1 },
  colQty: { width: '11%' },
  colRate: { width: '16%' },
  colAmt: { width: '19%' },
  totalFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1.2,
    borderTopColor: ROYAL_BLUE,
    backgroundColor: WHITE,
  },
  totalLeftEmpty: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusPillPaid: {
    backgroundColor: PAID_BG,
  },
  statusPillWarn: {
    backgroundColor: DANGER_BG,
  },
  statusPillText: {
    fontSize: 7.5,
    fontWeight: '800',
  },
  statusTextPaid: {
    color: PAID_GREEN,
  },
  statusTextWarn: {
    color: DANGER_RED,
  },
  totalRightBox: {
    width: '35%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SOFT_ICE,
    borderLeftWidth: 1.2,
    borderLeftColor: ROYAL_BLUE,
    paddingVertical: 5,
  },
  totalWord: {
    width: '45.7%',
    textAlign: 'center',
    fontSize: 8.5,
    fontWeight: '900',
    color: NAVY,
  },
  totalAmount: {
    width: '54.3%',
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '900',
    color: INK_BLUE,
    paddingHorizontal: 2,
  },
  bottomBoxesRow: {
    flexDirection: 'row',
    gap: 6,
  },
  wordsBox: {
    flex: 1.65,
    borderWidth: 1.1,
    borderColor: ROYAL_BLUE,
    borderRadius: 7,
    backgroundColor: SOFT_ICE,
    paddingHorizontal: 7,
    paddingVertical: 5,
    justifyContent: 'center',
  },
  rsLabel: {
    fontSize: 8.8,
    fontWeight: '800',
    color: CRIMSON,
  },
  wordsLine: {
    borderBottomWidth: 0.8,
    borderBottomColor: RULE_BLUE,
    paddingBottom: 2,
    marginTop: 1,
  },
  wordsText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: INK_BLUE,
  },
  signBox: {
    flex: 1,
    borderWidth: 1.1,
    borderColor: ROYAL_BLUE,
    borderRadius: 7,
    backgroundColor: WHITE,
    paddingHorizontal: 6,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
  },
  forShopText: {
    fontSize: 8.2,
    fontWeight: '800',
    color: CRIMSON,
    textAlign: 'center',
  },
  signSubText: {
    fontSize: 7.5,
    fontWeight: '600',
    color: MUTED,
    textAlign: 'center',
  },
  jurisdictionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 1,
  },
  infoCircle: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: ROYAL_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoGlyph: {
    fontSize: 7.5,
    fontWeight: '900',
    color: WHITE,
    lineHeight: 9.5,
  },
  jurisdictionText: {
    fontSize: 8,
    fontWeight: '700',
    fontStyle: 'italic',
    color: NAVY,
  },
});
