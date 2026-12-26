import type { BusinessProfile } from './business';
import { contractTotals, JOB_TYPE_LABELS, type ContractDetails } from './contract';
import type { DocumentBlock, DocumentModel } from './model';
import { formatCents, formatDateOnly } from './money';

/**
 * The wording of the session agreement, the Passion Projects section, and the consent form.
 *
 * This is the only place contract wording lives. Raise CONTRACT_WORDING_VERSION whenever it
 * changes; contracts already sent keep the text they were sent with. If a change affects what the
 * website says, update /terms, /privacy and CAMPAIGN.copy to match.
 *
 * Version 1 is a draft awaiting Reed's approval.
 */
export const CONTRACT_WORDING_VERSION = 1;

const h2 = (text: string): DocumentBlock => ({ type: 'heading', text, level: 2 });
const h3 = (text: string): DocumentBlock => ({ type: 'heading', text, level: 3 });
const p = (text: string): DocumentBlock => ({ type: 'paragraph', text });
const ul = (items: string[]): DocumentBlock => ({ type: 'list', items, ordered: false });
const ol = (items: string[]): DocumentBlock => ({ type: 'list', items, ordered: true });
const pageBreak: DocumentBlock = { type: 'pageBreak' };

const isEvent = (d: ContractDetails) => d.jobType === 'AS_IT_UNFOLDS';
const blank = (value: string) => value || '[to be completed]';
const count = (n: number | null) => (n === null ? '[number]' : String(n));

const sessionDetails = (d: ContractDetails): DocumentBlock[] => [
  h2('Session Details'),
  {
    type: 'details',
    rows: [
      ['Agreement date', d.agreementDate ? formatDateOnly(d.agreementDate) : blank('')],
      ['Client', [blank(d.clientName), d.clientBusinessName].filter(Boolean).join(', ')],
      ['Client contact', [blank(d.clientEmail), d.clientPhone].filter(Boolean).join(', ')],
      ['Type', JOB_TYPE_LABELS[d.jobType]],
      [
        'Date and time',
        [d.sessionDate ? formatDateOnly(d.sessionDate) : blank(''), d.sessionTime]
          .filter(Boolean)
          .join(', ')
      ],
      ['Location', blank(d.location)],
      ['Duration', blank(d.duration)],
      ['Purpose', blank(d.purpose)]
    ]
  }
];

/** Wording typed in the builder: blank lines separate paragraphs, and "- " starts a bullet. */
const fromTyped = (typed: string): DocumentBlock[] => {
  const blocks: DocumentBlock[] = [];
  let lines: string[] = [];
  let bullets: string[] = [];
  const endParagraph = () => {
    if (lines.length > 0) blocks.push(p(lines.join('\n')));
    lines = [];
  };
  const endList = () => {
    if (bullets.length > 0) blocks.push(ul(bullets));
    bullets = [];
  };
  for (const line of typed.split(/\r?\n/).map((l) => l.trim())) {
    const bullet = /^[-•]\s+(.+)$/.exec(line);
    if (bullet) {
      endParagraph();
      bullets.push(bullet[1]);
    } else {
      endList();
      if (line) lines.push(line);
      else endParagraph();
    }
  }
  endParagraph();
  endList();
  return blocks;
};

/** What the Deliverables section says unless it's rewritten for one contract. */
export const standardDeliverables = (d: ContractDetails, b: string): string => {
  const { gifted } = d.clauses;
  const paragraphs = isEvent(d)
    ? [
        `Coverage will be delivered as a single edited gallery. Image selection is at the discretion of ${b}, and reflects the length and pace of the event. The estimated number of images is ${count(d.imageCount)}.`,
        'Editing for events is lighter than for portrait sessions, to keep the candid quality of the work.',
        `The final gallery will be delivered within 7 days of the event${gifted ? '' : ', once full payment has been received'}. It is the complete set of selected images, and additional images are not offered.`
      ]
    : [
        `The session includes up to ${count(d.imageCount)} finished and edited images.`,
        `Within 5 days of the session, the client will receive a preview gallery of lightly edited images. From this gallery, the client may select up to ${count(d.imageCount)} images for final editing. Additional images may be purchased at ${formatCents(d.extraImageCents)} per image.`,
        `Final, fully edited images will be delivered via an online gallery within 7 to 10 days after final selections are made${gifted ? '' : ' and final payment has been received'}.`,
        `Editing style is at the discretion of ${b}.`
      ];
  return paragraphs.join('\n\n');
};

/** What the Payment section says under the prices, unless it's rewritten for one contract. */
export const standardPaymentTerms = (d: ContractDetails): string =>
  [
    d.clauses.deposit
      ? 'Prices are in Canadian dollars. The session date is confirmed once this agreement is signed and the deposit is received. GST is not charged. Payment may be provided via e-transfer, cash, or cheque.'
      : 'Prices are in Canadian dollars. The session date is confirmed once this agreement is signed. No deposit is required, and the full amount is due before the final gallery is delivered. GST is not charged. Payment may be provided via e-transfer, cash, or cheque.',
    isEvent(d)
      ? 'No other charge applies unless the client agrees to it in writing first.'
      : 'Additional images chosen from the preview gallery are added to the balance. Images purchased after delivery may be invoiced separately. No other charge applies unless the client agrees to it in writing first.'
  ].join('\n\n');

const deliverables = (d: ContractDetails, b: string): DocumentBlock[] => [
  h2('Deliverables'),
  ...fromTyped(d.customDeliverables ?? standardDeliverables(d, b))
];

/** The same for every contract: how Pixieset galleries are always set up. */
const galleries = (d: ContractDetails, b: string): DocumentBlock[] => [
  h2('Online Galleries'),
  p(
    `Images are delivered through private online galleries hosted by Pixieset. To open a gallery, the client enters their email address and a password that ${b} sets and sends to them. The number of days a gallery stays open is counted from the day its link is sent.`
  ),
  // Events get one finished gallery, with nothing to choose.
  ...(isEvent(d)
    ? []
    : [
        h3('Preview Gallery'),
        p(
          'The preview gallery is open for 14 days. It is only for viewing the images and marking favourites. Final editing starts once the client has made their selections. If they have not done so by the time the gallery closes, editing and delivery wait until they have, and the gallery can be reopened for them to choose.'
        ),
        p(
          `Preview images may not be downloaded, screenshotted, or copied in any other way. Doing so breaks this agreement and infringes the copyright of ${b}.`
        )
      ]),
  h3('Final Gallery'),
  p(
    'The final gallery is open for 30 days, and its images can be downloaded. The client may share the link and password with other people involved in the session or event. Those people may use the images for personal use, on the same terms as the client.'
  ),
  p(
    'The client is encouraged to download the images to their own devices as soon as possible, and is responsible for keeping their own copies.'
  ),
  h3('After a Gallery Closes'),
  p(
    `The client may ask for access to a closed gallery. ${b} does not guarantee that the images will still be available, and is not responsible for images lost after the final gallery closes.`
  )
];

const payment = (d: ContractDetails): DocumentBlock[] => {
  if (d.clauses.gifted) {
    return [
      h2('Payment'),
      p(
        'This is a gifted session. There is no fee. Either party may cancel or reschedule at any time.'
      )
    ];
  }
  const t = contractTotals(d);
  const rows: [string, string][] = d.priceLines.map((l) => [l.label, formatCents(l.amountCents)]);
  if (t.discountCents > 0) rows.push([d.discount.label, formatCents(-t.discountCents)]);
  rows.push(['Total', formatCents(t.totalCents)]);
  if (d.clauses.deposit) {
    // Rewritten terms say when each part is due, so the rows don't.
    const due = d.customPaymentTerms === null;
    const share = d.customDepositCents === null ? ' (50%)' : '';
    rows.push([`Deposit${share}${due ? ', due at booking' : ''}`, formatCents(t.depositCents)]);
    rows.push([
      `Balance${due ? ', due before final gallery delivery' : ''}`,
      formatCents(t.balanceCents)
    ]);
  }
  return [
    h2('Payment'),
    { type: 'amounts', rows, totalRows: d.clauses.deposit ? 3 : 1 },
    ...fromTyped(d.customPaymentTerms ?? standardPaymentTerms(d))
  ];
};

const cancelling = (d: ContractDetails, b: string): DocumentBlock[] => {
  if (d.clauses.gifted) return [];
  return [
    h2('Cancelling and Rescheduling'),
    ul([
      ...(d.clauses.deposit
        ? [
            'More than 48 hours before the session: the client receives a full refund of the deposit, or may apply it to a new date.',
            'Within 48 hours of the session: the deposit is kept.'
          ]
        : ['The client may cancel or reschedule at no charge.']),
      `Weather: either party may reschedule an outdoor session because of weather, at any time before it starts.${d.clauses.deposit ? ' The deposit moves to the new date.' : ''}`,
      `If ${b} cancels for any reason: the client chooses a new date or a full refund of everything paid.`
    ]),
    p('Refunds are issued within 15 days.')
  ];
};

const usage = (d: ContractDetails, b: string): DocumentBlock[] => [
  h2('Usage & Copyright'),
  p(`${b} retains full copyright to all images created during the session.`),
  p(
    'The client is granted a non-exclusive, non-transferable license to use the delivered images for personal use (sharing, printing, archiving) and for any professional or commercial purposes directly related to the stated purpose of the session.'
  ),
  p(
    `Images may not be sold, altered beyond basic cropping, or used for unlawful or defamatory purposes without written permission.${d.clauses.businessUse ? ' The client may also resize images and add text or a logo.' : ''}`
  ),
  h3('Portfolio and Promotion'),
  p(
    `${b} may use images from the session in its portfolio, on its website, on social media, and in promotional materials. The client agrees to this by signing this agreement.`
  ),
  p(
    'A client who does not want images used this way may say so in writing before the session, and the images will not be posted publicly or used in promotion. Email is enough, and nothing changes about the session or price.'
  ),
  p(
    'Images in which someone under 19 can be recognized are not used this way unless their parent or guardian has agreed in writing.'
  ),
  p(
    'The client may ask later for a posted image to be taken down and the privacy policy at evrydayarchive.co/privacy explains how.'
  ),
  ...(d.clauses.aiRestriction
    ? [
        h3('AI Use Restriction'),
        p(
          'Images may not knowingly be submitted to, uploaded into, or processed through any generative AI platform or tool, including for the purpose of editing, alteration, style transfer, upscaling, or generating new derivative content.'
        ),
        p(
          'This restriction applies to the client and to any third party the client shares the images with. The client agrees to take reasonable steps to prevent this, including choosing platforms and services that do not use uploaded content to train AI models or generate derivative images.'
        ),
        p(
          "Some incidental exposure may occur outside the client's control, for example through a third-party app's own processing. This clause addresses knowing or negligent submission, not unavoidable exposure where reasonable care was taken."
        )
      ]
    : [])
];

const responsibility = (d: ContractDetails, b: string): DocumentBlock[] => [
  h2('Client Responsibility'),
  p(
    'The client is responsible for arriving on time, securing any necessary permissions for private locations, and communicating specific concerns, needs, or requests in advance.'
  ),
  p(
    'The client will let others taking part know that they will be photographed and how the images may be used, and will pass on any request not to be photographed or not to appear in promotion.'
  ),
  p(
    `${b} is not responsible for missed images due to late arrival, uncooperative participants, restricted access, or conditions beyond reasonable control.`
  ),
  ...(d.clauses.participants
    ? [
        { ...h3('Guests and Other Participants'), initials: true } as DocumentBlock,
        p(
          'This section applies when the session includes guests, staff, children, or other people besides the client. The client initials beside this heading to agree to it.'
        ),
        p('The client will:'),
        ul([
          'tell people in advance that photos will be taken, or post signage where they will see it on arrival;',
          'point out anyone who must not be photographed before the session starts; and',
          'make sure a parent or guardian has agreed for anyone under 19 who will be photographed.'
        ]),
        p(
          `On request, ${b} will provide a photo consent form for participants, or signage saying that photography is taking place at the venue. Signage does not replace a parent or guardian's consent.`
        ),
        p(
          `If an image shows someone who can be recognized and who did not want to be photographed, ${b} will remove it from the gallery once told.`
        )
      ]
    : []),
  ...(d.clauses.minorsEvent
    ? [
        h3('People Under 19 at the Event'),
        p('People under 19 may be photographed at this event. Before it begins, the client will:'),
        ul([
          `collect a signed consent form from a parent or guardian of each person under 19, using the ${b} form or one that covers the same points;`,
          `tell ${b} who must not be photographed, and make them easy to identify; and`,
          'keep the signed forms and share copies on request.'
        ]),
        p(
          `If an image shows someone who can be recognized and whose parent or guardian did not consent, ${b} will remove it from the gallery once told.`
        )
      ]
    : [])
];

const liability = (d: ContractDetails, b: string): DocumentBlock[] => [
  h2('Liability'),
  p(
    `${b} will take reasonable care during the session. It is not liable for events beyond its control, such as weather or interference by other people. It is liable for injury, loss, or damage during the session only if its own negligence caused it.`
  ),
  p(
    d.clauses.gifted
      ? `If images are lost or unusable because of equipment or technical failure, ${b} is not liable for the loss.`
      : 'If images are lost or unusable because of equipment or technical failure, liability is limited to a refund of everything paid for the session.'
  )
];

const featureSection = (d: ContractDetails, b: string): DocumentBlock[] => {
  const f = d.feature;
  const none = (value: string) => value || 'None';
  return [
    pageBreak,
    h2('Passion Projects Feature'),
    p(
      "This section is part of the Session Agreement and applies because the client has been chosen to be featured in Passion Projects. The session itself, its price, and the client's images are covered by the rest of the agreement and don't depend on the feature. The client receives their images through the usual process of preview gallery, selections, final editing, and delivery. The feature is separate, comes later, and does not hold up the images."
    ),
    {
      type: 'details',
      rows: [
        ['Edition', blank(f.edition)],
        ['Name as it will appear', blank(f.nameAsShown)],
        ['Links to include', none(f.links)],
        ['Topics or details to leave out', none(f.leaveOut)],
        ['Other people to be featured', none(f.others)]
      ]
    },
    h3('The Interview'),
    p(
      `${b} will interview the client during the session and record it as audio only, with no video. The client may skip any question, ask for the recording to be paused, or say that something is off the record. Anything off the record won't be published.`
    ),
    p(
      `The recording is used to write the feature. It will not be published, in whole or in part, without the client's separate written permission. It is turned into text with software running on ${b}'s own device, and is not sent to an outside transcription service.`
    ),
    p(
      'The recording is deleted within one year after the feature is published, or once it is clear the feature will not go ahead.'
    ),
    h3('The Feature'),
    p(
      'The feature is a written story about the client and their work, by Reed McIlwain in his own voice, with quotes from the interview and photos from the session. There is no charge for it, and the client is not paid for it.'
    ),
    p(
      "The feature is a piece of creative and editorial writing. It reflects the writer's own observations and point of view, and is not a promotional piece for the client."
    ),
    p(
      `The feature is part of an edition of Passion Projects. ${b} decides when each feature is written and published, the order they appear in, and how the edition is presented. Features take time to write, and no publishing date is promised.`
    ),
    p(
      'The feature uses only images the client selected from the preview gallery, so the client should make their selections with that in mind.'
    ),
    p(
      `It will be published on evrydayarchive.co and shared on the ${b} Instagram account. Quotes and photos from it may also be used to introduce Passion Projects on that website and the social media accounts of ${b} and Reed McIlwain. It will not be used in paid advertising without the client's separate written permission.`
    ),
    p(
      `The feature may also be included in printed or collected versions of Passion Projects, such as a zine, book, or exhibition, including ones that are sold. The client's approval covers these too, and the client is not paid for them. ${b} may shorten the feature or change its layout to fit, but will not change the meaning of the client's words without their approval.`
    ),
    p(
      'This permission covers the feature even if the client opted out under Portfolio and Promotion. Once published, the feature follows the terms below instead of the take-down terms in that section.'
    ),
    h3('Review Before Publishing'),
    ol([
      `${b} sends the client a private preview of the text and photos.`,
      'The client has 7 days to reply, and may ask for more time.',
      `Factual errors will be corrected. If the client feels they have been misquoted or mischaracterized, ${b} will work with them on light edits.`,
      `Beyond that, the story, its tone, and its point of view belong to the writer, and ${b} has the final say on them.`,
      'The client then approves the feature or declines it. Nothing is published until they approve it in writing. Email is enough. No reply is not approval.'
    ]),
    p('Instagram posts will use only photos and quotes from the approved feature.'),
    h3('Before and After Approval'),
    p(
      'Before approving the feature, the client may withdraw from the feature at any time, for any reason. The session, images, and price stay the same.'
    ),
    p(
      `Once approved, the feature is a lasting part of ${b}'s work. Its text and photos may stay published, online and in print, for as long as ${b} chooses, and the client agrees not to withdraw that permission. ${b} will still correct factual errors the client points out, and will take down social media posts about the feature that show the client if they ask. If there is a serious reason to change or remove part of the feature, such as someone's safety, ${b} will consider it in good faith and make the final decision. Printed copies, and copies that other people have saved, shared, or indexed, can't be recalled.`
    ),
    p("Nothing here limits the client's rights under British Columbia's privacy law."),
    p(
      `${b} may decide not to publish a feature, or may take it down later. If it isn't published, the client will be told.`
    ),
    h3('Ownership and Sharing'),
    p(
      `${b} owns the text of the feature. The client may link to it, share it, and quote from it with credit. The client keeps all rights in their own work, designs, and brand shown in the feature, and allows them to appear in it.`
    ),
    h3('Client Confirmations'),
    p(
      "To the best of the client's knowledge, what they say in the interview is true and doesn't share anyone else's private or confidential information."
    ),
    p(
      'Passion Projects features are for people 19 and older. The client confirms they are 19 or older.'
    ),
    p(
      'Anyone else who is interviewed, named, or recognizably featured must also be 19 or older, and must agree first by signing a release.'
    ),
    ...(f.isBusiness
      ? [
          h3('Business Features'),
          ul([
            'The person signing confirms they are allowed to agree to this feature for the business.',
            `${b} may show the business's name, logo, products, and premises in the feature.`,
            'The business will tell staff about the session in advance. Staff who are interviewed or recognizably featured sign a release.',
            'The feature is an independent story, not an advertisement or endorsement. The business may use it to promote itself by linking to it, sharing it, or quoting from it with credit.'
          ])
        ]
      : [])
  ];
};

/** The full session agreement. Signatures are always alone on the last page. */
export const buildContractDocument = (
  d: ContractDetails,
  business: BusinessProfile
): DocumentModel => {
  const b = business.businessName;
  const featured = d.clauses.passionProjects;
  return {
    title: 'Session Agreement',
    blocks: [
      p(
        `This agreement confirms the details and expectations for a photography session between ${b} and the client named below. It outlines the scope of the session, deliverables, and usage of images so all parties are aligned before the shoot.`
      ),
      p(
        `${b} is a sole proprietorship operated by ${business.legalName} in British Columbia (${business.email}).`
      ),
      ...sessionDetails(d),
      ...deliverables(d, b),
      ...galleries(d, b),
      ...payment(d),
      ...cancelling(d, b),
      ...usage(d, b),
      ...responsibility(d, b),
      ...liability(d, b),
      ...(d.specialTerms ? [h2('Special Terms'), p(d.specialTerms)] : []),
      h2('General'),
      ul([
        'This agreement is governed by the laws of British Columbia.',
        'Changes to this agreement must be agreed in writing by both parties. Email is enough.',
        'The terms of service at evrydayarchive.co/terms apply where this agreement is silent. If the two differ, this agreement applies.',
        'Nothing in this agreement removes rights the client has under consumer protection law.'
      ]),
      ...(featured ? featureSection(d, b) : []),
      pageBreak,
      h2('Confirmation & Signatures'),
      p(
        'By signing below, both parties confirm their understanding of and agreement with the details outlined in this agreement. The client confirms they had the chance to read it in full before signing. A signed copy will be emailed to the client.'
      ),
      p(
        'The person signing must be 19 or older. For a session with someone younger, a parent or guardian signs as the client.'
      ),
      ...(featured
        ? [
            p('For the Passion Projects feature, the client initials each line to agree.'),
            {
              type: 'initials' as const,
              label: 'I agree to the interview being recorded as audio'
            },
            {
              type: 'initials' as const,
              label:
                'I agree to my name, words, and photos being published as described, after I approve the preview, and staying published long term, online and in print'
            }
          ]
        : []),
      {
        type: 'signatures',
        parties: [
          { party: d.clientBusinessName || 'Client', name: d.clientName },
          { party: b, name: business.legalName, role: 'Owner & Photographer' }
        ]
      }
    ]
  };
};

/** One page per person, for anyone besides the client who appears in a feature. */
export const buildFeatureReleaseDocument = (
  d: ContractDetails,
  business: BusinessProfile
): DocumentModel => {
  const b = business.businessName;
  return {
    title: 'Passion Projects Release',
    blocks: [
      p(
        `I agree to be photographed, recorded as audio, and named in a Passion Projects feature about ${blank(d.feature.nameAsShown || d.clientName)}. The feature will be published on evrydayarchive.co and shared on Instagram, may be included in printed or collected versions of Passion Projects, including ones that are sold, and may be used to introduce Passion Projects on that website and the social media accounts of ${b} and Reed McIlwain. The recording itself won't be published.`
      ),
      p(
        `I can ask to see the parts about me before they're published. After that, the feature may stay published long term. I can ask for factual errors about me to be corrected, or for social media posts that show me to be taken down, by emailing ${business.email}. I am 19 or older.`
      ),
      { type: 'signatures', parties: [{ party: 'Person featured', name: '' }] }
    ]
  };
};

/** Where a consent form or sign gets its details. A blank one prints as a line to fill in. */
export type EventDetails = {
  name: string;
  date: string;
  location: string;
  organizer: string;
  photoPurpose: string;
};

export const BLANK_EVENT: EventDetails = {
  name: '',
  date: '',
  location: '',
  organizer: '',
  photoPurpose: ''
};

/** The event as the forms describe it, falling back to what the contract already says. */
export const eventDetailsFrom = (d: ContractDetails): EventDetails => ({
  name: d.event.name,
  date: d.sessionDate ? formatDateOnly(d.sessionDate) : '',
  location: d.location,
  organizer: d.event.organizer || d.clientBusinessName || d.clientName,
  photoPurpose: d.event.photoPurpose || d.purpose
});

const eventRows = (e: EventDetails): [string, string][] => [
  ['Event', e.name],
  ['Date', e.date],
  ['Location', e.location],
  ['Organizer', e.organizer],
  ['Photos are for', e.photoPurpose]
];

/** These forms are signed on paper, so the lines can follow the text. */
const signHere = (who: string): DocumentBlock => ({
  type: 'details',
  rows: [
    [who, ''],
    ['Signature', ''],
    ['Date', '']
  ],
  toSign: true
});

/** For adult guests and staff, one page each. */
export const buildGuestConsentDocument = (
  e: EventDetails,
  business: BusinessProfile
): DocumentModel => {
  const b = business.businessName;
  return {
    title: 'Photo Consent',
    blocks: [
      p(
        `${b} (${business.legalName}) is photographing this event and will share the photos with the organizer.`
      ),
      { type: 'details', rows: eventRows(e) },
      h3('1. Photos at the event'),
      {
        type: 'checkbox',
        text: 'Yes, I may be photographed, and the organizer may use the photos as described above.'
      },
      {
        type: 'checkbox',
        text: "No, please don't photograph me. I'll tell the photographer or organizer when I arrive."
      },
      h3(`2. Use by ${b}`),
      {
        type: 'checkbox',
        text: `Yes, ${b} may also use photos of me in its portfolio and promotion, including its website and social media.`
      },
      { type: 'checkbox', text: 'No, please keep photos of me to the organizer only.' },
      p(
        `I am 19 or older. I can change my mind at any time and ask for a posted photo to be taken down by emailing ${business.email}. The privacy policy is at evrydayarchive.co/privacy.`
      ),
      signHere('Your name')
    ]
  };
};

/** Signed by a parent or guardian, one page per child. */
export const buildParentConsentDocument = (
  e: EventDetails,
  business: BusinessProfile
): DocumentModel => {
  const b = business.businessName;
  return {
    title: 'Photo Consent (Under 19)',
    blocks: [
      p(
        `${b} (${business.legalName}) is photographing this event and will share the photos with the organizer. A parent or guardian fills in this form for anyone under 19.`
      ),
      { type: 'details', rows: [...eventRows(e), ["Child's name", '']] },
      h3('1. Photos at the event'),
      {
        type: 'checkbox',
        text: 'Yes, my child may be photographed, and the organizer may use the photos as described above.'
      },
      {
        type: 'checkbox',
        text: "No, please don't photograph my child. I'll tell the organizer how to recognize them."
      },
      h3(`2. Use by ${b}`),
      {
        type: 'checkbox',
        text: `Yes, ${b} may also use photos of my child in its portfolio and promotion, including its website and social media.`
      },
      { type: 'checkbox', text: 'No, please keep photos of my child to the organizer only.' },
      p(
        `I am this child's parent or guardian and can agree to this for them. Their name will never be posted with a photo. I can change my mind at any time and ask for a posted photo to be taken down by emailing ${business.email}. The privacy policy is at evrydayarchive.co/privacy.`
      ),
      signHere('Parent or guardian')
    ]
  };
};

export type VenueSign = { heading: string; intro: string; notes: string[] };

/** To post where people arrive. It gives notice; it doesn't replace a signed form. */
export const buildVenueSign = (e: EventDetails, business: BusinessProfile): VenueSign => {
  const b = business.businessName;
  return {
    heading: "We're taking photos today",
    intro: `${b} is photographing ${e.name || 'this event'}${e.organizer ? ` for ${e.organizer}` : ''}. Photos may be shared online by the organizer and ${b}.`,
    notes: [
      "If you'd rather not be in them, just let the photographer or a host know.",
      "If you're here with someone under 19, please ask a host for a consent form.",
      `If you see a photo of yourself later and would like it taken down, email ${business.email}.`
    ]
  };
};
