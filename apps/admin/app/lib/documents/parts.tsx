import {
  Circle,
  ClipPath,
  Defs,
  Document,
  G,
  Page,
  Path,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View
} from '@react-pdf/renderer';
import * as React from 'react';

import { isCovered } from './font-coverage';
import { FONT_STACK } from './fonts';
import { LOGO_CAMERA, LOGO_DETAIL, type LogoPath } from './logo-paths';

/** Pieces shared by contracts and invoices. Sizes are in points; US Letter is 612 by 792. */
const PAGE_HEIGHT = 792;
const PADDING_BOTTOM = 76;
/** Where the text stops and the footer's space starts. */
export const PAGE_CONTENT_BOTTOM = PAGE_HEIGHT - PADDING_BOTTOM;
const MARGIN = 64;

export const COLORS = {
  text: '#3A3A3A',
  dark: '#2B2B2B',
  muted: '#7A7A7A',
  rule: '#DDDDDD',
  accent: '#F06F42'
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 54,
    paddingBottom: PADDING_BOTTOM,
    paddingHorizontal: MARGIN,
    fontFamily: FONT_STACK,
    fontSize: 10.5,
    lineHeight: 1.5,
    color: COLORS.text
  },
  title: { fontSize: 18, fontWeight: 700, lineHeight: 1.3, color: COLORS.dark, marginTop: 14 },
  titleRule: { height: 1.5, backgroundColor: COLORS.accent, marginTop: 6, marginBottom: 14 },
  h2: {
    fontSize: 13,
    fontWeight: 700,
    lineHeight: 1.3,
    color: COLORS.dark,
    marginTop: 12,
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 0.75,
    borderBottomColor: COLORS.rule
  },
  detailRow: { flexDirection: 'row', marginBottom: 5 },
  detailLabel: { width: 132, paddingRight: 12, paddingTop: 2.5 },
  detailValue: { flex: 1 },
  detailBlank: { height: 18, borderBottomWidth: 0.75, borderBottomColor: COLORS.muted },
  label: {
    fontSize: 7.5,
    fontWeight: 700,
    lineHeight: 1.4,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.muted
  },
  footer: {
    position: 'absolute',
    left: MARGIN,
    right: MARGIN,
    top: PAGE_HEIGHT - 48,
    flexDirection: 'row',
    fontSize: 8,
    color: COLORS.muted
  },
  footerSide: { width: 110 },
  footerMiddle: { flex: 1, textAlign: 'center', maxLines: 1, textOverflow: 'ellipsis' },
  watermark: {
    position: 'absolute',
    left: 0,
    top: 300,
    width: 612,
    textAlign: 'center',
    fontSize: 150,
    fontWeight: 700,
    lineHeight: 1.2,
    color: '#F3F3F3',
    transform: 'rotate(-35deg)'
  },
  stamp: {
    position: 'absolute',
    right: MARGIN,
    // In the top margin, clear of the content on every page.
    top: 24,
    paddingHorizontal: 9,
    paddingTop: 3,
    paddingBottom: 3,
    lineHeight: 1.3,
    borderWidth: 1,
    borderColor: COLORS.accent,
    color: COLORS.accent,
    fontSize: 9,
    fontWeight: 700,
    letterSpacing: 1
  }
});

/**
 * Text as it can be drawn. A letter the fonts don't have (Chinese or Punjabi, for example) becomes
 * "?", because drawing it would garble the words around it too. Invisible characters and accents
 * the fonts don't have are dropped.
 */
export const clean = (value: string): string =>
  Array.from(value.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, '  '))
    .map((character) => {
      if (character === '\n') return character;
      if (/\p{C}/u.test(character)) return '';
      if (isCovered(character)) return character;
      return /\p{M}/u.test(character) ? '' : '?';
    })
    .join('');

const paths = (items: readonly LogoPath[]) =>
  items.map(({ d, fill }) => <Path key={d} d={d} fill={fill} />);

export const Logo = ({ width = 165 }: { width?: number }) => (
  <Svg viewBox="62.5 71 731 221" style={{ width, height: (width * 221) / 731 }}>
    <Defs>
      <ClipPath id="camera">
        <Rect x={62.5} y={127.19} width={381} height={136.19} />
      </ClipPath>
    </Defs>
    {paths(LOGO_CAMERA)}
    <G clipPath="url(#camera)">
      <Circle cx={252.524} cy={231.476} r={83.34} fill="#F06F42" />
      <Circle cx={252.56} cy={231.51} r={67.147} fill="#F3EDE2" />
    </G>
    {paths(LOGO_DETAIL)}
  </Svg>
);

export const TitleBlock = ({ title }: { title: string }) => (
  <View>
    <Logo />
    <Text style={styles.title}>{clean(title)}</Text>
    <View style={styles.titleRule} />
  </View>
);

export const Heading2 = ({ children }: { children: string }) => (
  <View style={styles.h2} wrap={false} minPresenceAhead={96}>
    <Text>{clean(children)}</Text>
  </View>
);

export const Label = ({ children }: { children: string }) => (
  <Text style={styles.label}>{clean(children)}</Text>
);

/** Small grey labels with values beside them. An empty value leaves a line to write on. */
export const DetailRows = ({
  rows,
  toSign = false
}: {
  rows: readonly (readonly [string, string])[];
  /** Taller blank lines, with room to sign. */
  toSign?: boolean;
}) => (
  <View style={{ marginBottom: 6 }}>
    {rows.map(([label, value], index) => (
      // Rows stay whole, unless one has so many lines that it might not fit on any page.
      <View key={index} style={styles.detailRow} wrap={value.split('\n').length > 20}>
        <View style={[styles.detailLabel, value ? {} : { paddingTop: toSign ? 19 : 7 }]}>
          <Label>{label}</Label>
        </View>
        <View style={styles.detailValue}>
          {value ? (
            <Text>{clean(value)}</Text>
          ) : (
            <View style={toSign ? [styles.detailBlank, { height: 30 }] : styles.detailBlank} />
          )}
        </View>
      </View>
    ))}
  </View>
);

/** Printed across every page of a document that isn't the real thing. */
export type Stamp = 'DRAFT' | 'VOID' | null;

export const stampFor = (options: { draft: boolean; void?: boolean }): Stamp => {
  if (options.void) return 'VOID';
  return options.draft ? 'DRAFT' : null;
};

export const StampMarks = ({ stamp }: { stamp: Stamp }) =>
  stamp && (
    <>
      <Text fixed style={styles.watermark}>
        {stamp}
      </Text>
      <View fixed style={styles.stamp}>
        <Text>{stamp}</Text>
      </View>
    </>
  );

/** One or more printed pages, with the footer and any stamp. Neither moves the content. */
export const LetterPage = ({
  reference,
  stamp,
  children
}: {
  reference: string;
  stamp: Stamp;
  children: React.ReactNode;
}) => (
  <Page size="LETTER" style={styles.page}>
    <StampMarks stamp={stamp} />
    {children}
    <View fixed style={styles.footer}>
      <Text style={styles.footerSide}>evrydayarchive.co</Text>
      <Text style={styles.footerMiddle}>{clean(reference)}</Text>
      <Text
        style={[styles.footerSide, { textAlign: 'right' }]}
        render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
      />
    </View>
  </Page>
);

export const PdfDocument = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Document title={clean(title)} author="Evryday Archive Co" language="en-CA">
    {children}
  </Document>
);
