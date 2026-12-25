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
  page: { padding: 54, fontFamily: FONT_STACK, color: COLORS.dark, lineHeight: 1.35 },
  heading: { fontSize: 50, fontWeight: 700, lineHeight: 1.12, marginTop: 40 },
  rule: { height: 4, backgroundColor: COLORS.accent, marginTop: 20, marginBottom: 22 },
  intro: { fontSize: 19, marginBottom: 26 },
  question: { fontSize: 21, fontWeight: 700 },
  answer: { fontSize: 18, marginTop: 3, marginBottom: 20 },
  footer: { fontSize: 13, color: COLORS.muted, marginTop: 'auto' }
});

/** Long event and organizer names get smaller type, so the sign stays on one page. */
const introSize = (text: string): number => {
  if (text.length <= 240) return 19;
  return text.length <= 360 ? 15 : 11;
};

/** A one-page sign to post at a venue, large enough to read from a few steps away. Server only. */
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
          <Logo width={230} />
          <Text style={styles.heading}>{clean(sign.heading)}</Text>
          <View style={styles.rule} />
          <Text style={[styles.intro, { fontSize: introSize(sign.intro) }]}>
            {clean(sign.intro)}
          </Text>
          {sign.points.map(([question, answer]) => (
            <View key={question} wrap={false}>
              <Text style={styles.question}>{clean(question)}</Text>
              <Text style={styles.answer}>{clean(answer)}</Text>
            </View>
          ))}
          <Text style={styles.footer}>How we handle photos: evrydayarchive.co/privacy</Text>
        </Page>
      </PdfDocument>
    ) as React.ReactElement<DocumentProps>
  );
};
