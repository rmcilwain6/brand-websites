import type { VenueSign } from '@repo/core';
import {
  Document as PdfDocument,
  type DocumentProps,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View
} from '@react-pdf/renderer';
import * as React from 'react';

import { FONT_STACK, registerFonts } from './fonts';
import { clean, COLORS, Logo, StampMarks, stampFor } from './parts';

const styles = StyleSheet.create({
  page: {
    paddingVertical: 72,
    paddingHorizontal: 96,
    fontFamily: FONT_STACK,
    color: COLORS.text,
    lineHeight: 1.5
  },
  heading: { fontSize: 30, lineHeight: 1.25, color: COLORS.dark, marginTop: 120 },
  rule: { width: 48, height: 1.5, backgroundColor: COLORS.accent, marginTop: 20, marginBottom: 24 },
  text: { fontSize: 15, marginBottom: 14 },
  footer: { fontSize: 10.5, color: COLORS.muted, marginTop: 'auto' }
});

/** A one-page sign to post at a venue, quiet, but readable from a couple of steps away. Server only. */
export const renderSignPdf = async (
  sign: VenueSign,
  options: { draft: boolean; void?: boolean }
): Promise<Buffer> => {
  registerFonts();
  return renderToBuffer(
    (
      <PdfDocument title={sign.heading}>
        <Page size="LETTER" style={styles.page}>
          <StampMarks stamp={stampFor(options)} />
          <Logo width={150} />
          <Text style={styles.heading}>{clean(sign.heading)}</Text>
          <View style={styles.rule} />
          {[sign.intro, ...sign.notes].map((text) => (
            <Text key={text} style={styles.text}>
              {clean(text)}
            </Text>
          ))}
          <Text style={styles.footer}>How we handle photos: evrydayarchive.co/privacy</Text>
        </Page>
      </PdfDocument>
    ) as React.ReactElement<DocumentProps>
  );
};
