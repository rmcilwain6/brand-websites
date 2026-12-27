import type { DocumentBlock, DocumentModel } from '@repo/core';
import { type DocumentProps, renderToBuffer, StyleSheet, Text, View } from '@react-pdf/renderer';
import * as React from 'react';

import { registerFonts } from './fonts';
import {
  clean,
  COLORS,
  DetailRows,
  Heading2,
  Label,
  LetterPage,
  PAGE_CONTENT_BOTTOM,
  PdfDocument,
  stampFor,
  TitleBlock
} from './parts';

/**
 * Where the signatures start, in points from the top of the page. OpenSign fields are placed by
 * coordinates, so these never depend on the content. Changing them moves every signature line.
 */
const SIGNATURES_TOP = {
  /** On a page of their own, as in the session agreement. */
  ownPage: 380,
  /** At the foot of a one-page form, such as the consent form. */
  onePage: 500
};

const styles = StyleSheet.create({
  h3: { fontSize: 11, fontWeight: 700, color: COLORS.dark, marginTop: 6, marginBottom: 3 },
  /** Room beside the heading for initials, placed by hand in OpenSign. */
  h3Initials: { marginTop: 16, marginBottom: 8 },
  paragraph: { marginBottom: 7 },
  list: { marginBottom: 4 },
  listItem: { flexDirection: 'row', marginBottom: 4 },
  marker: { width: 20, paddingLeft: 4 },
  amounts: { marginBottom: 10 },
  amount: {
    flexDirection: 'row',
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.rule
  },
  amountLabel: { flex: 1, paddingRight: 16 },
  total: { fontWeight: 700, color: COLORS.dark },
  initials: { flexDirection: 'row', marginTop: 6, marginBottom: 12 },
  initialsBlank: {
    width: 84,
    height: 24,
    marginRight: 12,
    borderBottomWidth: 0.75,
    borderBottomColor: COLORS.dark
  },
  /** Lines the first line of the label up with the blank. */
  initialsLabel: { flex: 1, paddingTop: 11 },
  checkbox: { flexDirection: 'row', marginBottom: 7 },
  box: {
    width: 11,
    height: 11,
    marginTop: 2.5,
    marginRight: 10,
    borderWidth: 1,
    borderColor: COLORS.dark
  },
  signatures: { position: 'absolute', left: 64, right: 64, flexDirection: 'row' },
  signature: { width: 226 },
  /** Fixed heights that never shrink, so a long name can't move the lines. */
  party: { height: 60, flexShrink: 0, justifyContent: 'flex-end' },
  signatureBlank: {
    height: 40,
    flexShrink: 0,
    marginBottom: 4,
    borderBottomWidth: 0.75,
    borderBottomColor: COLORS.dark
  }
});

type BlockOf<T extends DocumentBlock['type']> = Extract<DocumentBlock, { type: T }>;

const Amounts = ({ block }: { block: BlockOf<'amounts'> }) => {
  const firstTotal = block.rows.length - block.totalRows;
  const row = ([label, value]: [string, string], index: number, total: boolean) => (
    <View key={index} style={[styles.amount, total ? styles.total : {}]} wrap={false}>
      <Text style={styles.amountLabel}>{clean(label)}</Text>
      <Text>{value}</Text>
    </View>
  );
  return (
    <View style={styles.amounts}>
      {block.rows.slice(0, firstTotal).map((item, index) => row(item, index, false))}
      <View wrap={false}>
        {block.rows.slice(firstTotal).map((item, index) => row(item, index, true))}
      </View>
    </View>
  );
};

const Initials = ({ label }: { label: string }) => (
  <View style={styles.initials} wrap={false}>
    <View style={styles.initialsBlank} />
    <Text style={styles.initialsLabel}>{clean(label)}</Text>
  </View>
);

const Paragraph = ({ text }: { text: string }) => (
  // Keep "the client will:" with the start of its list.
  <Text style={styles.paragraph} minPresenceAhead={text.endsWith(':') ? 32 : 0}>
    {clean(text)}
  </Text>
);

const Block = ({ block }: { block: DocumentBlock }) => {
  switch (block.type) {
    case 'heading':
      return block.level === 2 ? (
        <Heading2>{block.text}</Heading2>
      ) : (
        <Text
          style={block.initials ? [styles.h3, styles.h3Initials] : styles.h3}
          minPresenceAhead={56}
        >
          {clean(block.text)}
        </Text>
      );
    case 'paragraph':
      return <Paragraph text={block.text} />;
    case 'list':
      return (
        <View style={styles.list}>
          {block.items.map((item, index) => (
            <View key={index} style={styles.listItem} wrap={false}>
              <Text style={styles.marker}>{block.ordered ? `${index + 1}.` : '•'}</Text>
              <Text style={{ flex: 1 }}>{clean(item)}</Text>
            </View>
          ))}
        </View>
      );
    case 'details':
      return <DetailRows rows={block.rows} toSign={block.toSign} />;
    case 'amounts':
      return <Amounts block={block} />;
    case 'initials':
      return <Initials label={block.label} />;
    case 'checkbox':
      return (
        <View style={styles.checkbox} wrap={false}>
          <View style={styles.box} />
          <Text style={{ flex: 1 }}>{clean(block.text)}</Text>
        </View>
      );
    // Drawn by DocumentPages, which decides the pages.
    case 'signatures':
    case 'pageBreak':
      return null;
  }
};

/** Long names get smaller rather than taller. */
const nameSize = (name: string): number => (name.length <= 110 ? 10.5 : 8.5);

const Signatures = ({ block }: { block: BlockOf<'signatures'> }) => (
  <>
    {block.parties.map(({ party, name, role }, index) => (
      <View key={index} style={[styles.signature, index > 0 ? { marginLeft: 32 } : {}]}>
        <View style={styles.party}>
          <Text style={[styles.total, { fontSize: nameSize(party), lineHeight: 1.35 }]}>
            {clean(party)}
          </Text>
        </View>
        <View style={styles.signatureBlank} />
        <View style={{ flexShrink: 0 }}>
          <Label>Signature</Label>
        </View>
        <View style={styles.signatureBlank} />
        <View style={{ flexShrink: 0 }}>
          <Label>Date</Label>
        </View>
        {/* Below the lines to sign, so its length doesn't matter. */}
        {name ? (
          <Text style={{ marginTop: 12, fontSize: nameSize(name) }}>{clean(name)}</Text>
        ) : (
          <>
            <View style={[styles.signatureBlank, { height: 32 }]} />
            <Label>Name</Label>
          </>
        )}
        {role && <Text style={{ color: COLORS.muted }}>{clean(role)}</Text>}
      </View>
    ))}
  </>
);

/** Splits at each page break. Every part starts on a fresh page. */
const splitPages = (blocks: readonly DocumentBlock[]): DocumentBlock[][] => {
  const pages: DocumentBlock[][] = [[]];
  for (const block of blocks) {
    if (block.type === 'pageBreak') pages.push([]);
    else pages[pages.length - 1].push(block);
  }
  return pages.filter((page) => page.length > 0);
};

/** Keeps each line to initial with the paragraph that explains it, and that one's heading. */
const keepTogether = (blocks: readonly DocumentBlock[]): DocumentBlock[][] => {
  const groups: DocumentBlock[][] = [];
  for (const block of blocks) {
    const group = [block];
    if (block.type === 'initials') {
      for (const type of ['paragraph', 'heading']) {
        const previous = groups[groups.length - 1];
        if (previous?.length !== 1 || previous[0].type !== type) break;
        group.unshift(...previous);
        groups.pop();
      }
    }
    groups.push(group);
  }
  return groups;
};

const isSignatures = (block: DocumentBlock): block is BlockOf<'signatures'> =>
  block.type === 'signatures';

/** "Session Agreement · Alex Client". */
const referenceFor = (model: DocumentModel): string =>
  [model.title, model.blocks.find(isSignatures)?.parties[0]?.name].filter(Boolean).join(' · ');

const DocumentPages = ({
  model,
  options
}: {
  model: DocumentModel;
  options: DocumentPdfOptions;
}) => {
  const reference = referenceFor(model);
  return (
    <PdfDocument title={reference}>
      {splitPages(model.blocks).map((blocks, pageIndex) => {
        const signatures = blocks.find(isSignatures);
        const top = pageIndex > 0 ? SIGNATURES_TOP.ownPage : SIGNATURES_TOP.onePage;
        return (
          <LetterPage key={pageIndex} reference={reference} stamp={stampFor(options)}>
            {pageIndex === 0 && <TitleBlock title={model.title} />}
            {keepTogether(blocks).map((group, index) =>
              group.length === 1 ? (
                <Block key={index} block={group[0]} />
              ) : (
                <View key={index} wrap={false}>
                  {group.map((block, inner) => (
                    <Block key={inner} block={block} />
                  ))}
                </View>
              )
            )}
            {signatures && (
              <>
                {/* Holds the space. If the text reaches this far, both move to the next page. */}
                <View wrap={false} style={{ height: PAGE_CONTENT_BOTTOM - top }} />
                {/* The height is required: react-pdf 4.9 never finishes if an absolute box ends lower. */}
                <View style={[styles.signatures, { top, height: PAGE_CONTENT_BOTTOM - top }]}>
                  <Signatures block={signatures} />
                </View>
              </>
            )}
          </LetterPage>
        );
      })}
    </PdfDocument>
  );
};

export type DocumentPdfOptions = { draft: boolean; void?: boolean };

/** Draws a contract, the Passion Projects release, or the parent consent form. Server only. */
export const renderDocumentPdf = async (
  model: DocumentModel,
  options: DocumentPdfOptions
): Promise<Buffer> => {
  registerFonts();
  return renderToBuffer(
    (<DocumentPages model={model} options={options} />) as React.ReactElement<DocumentProps>
  );
};
