'use client';

import { type BusinessProfile, BusinessProfileSchema } from '@repo/core/documents/business';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useToast } from '../../components/Toaster';
import { primaryButton } from '../../contracts/components/contract-display';
import { FieldRow, Section, TextField } from '../../contracts/components/fields';
import { errorMessage, requestJson } from '../../lib/client-request';

const EMPTY: BusinessProfile = {
  legalName: '',
  businessName: '',
  mailingAddress: '',
  email: '',
  etransferEmail: ''
};
const LABELS: Record<keyof BusinessProfile, string> = {
  legalName: 'your legal name',
  businessName: 'the business name',
  mailingAddress: 'the mailing address',
  email: 'a valid business email',
  etransferEmail: 'a valid e-transfer email'
};

/** Who contracts and invoices come from. */
const BusinessProfileForm = ({ initial }: { initial: BusinessProfile | null }) => {
  const router = useRouter();
  const { addToast } = useToast();
  const [profile, setProfile] = useState(initial ?? EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key: keyof BusinessProfile) => (value: string) =>
    setProfile((p) => ({ ...p, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = BusinessProfileSchema.safeParse(profile);
    if (!parsed.success) {
      const fields = [...new Set(parsed.error.issues.map((i) => i.path[0]))];
      setError(`Enter ${fields.map((f) => LABELS[f as keyof BusinessProfile]).join(', ')}.`);
      return;
    }
    setError('');
    setSaving(true);
    try {
      setProfile(await requestJson('/api/business-profile', 'PUT', parsed.data));
      addToast('Business details saved.', 'success');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Section
        title="Business details"
        description="Printed on contracts and invoices. Ones you’ve already sent keep the details they had."
      >
        <FieldRow>
          <TextField
            label="Your legal name"
            value={profile.legalName}
            onChange={set('legalName')}
            maxLength={200}
          />
          <TextField
            label="Business name"
            value={profile.businessName}
            onChange={set('businessName')}
            maxLength={200}
          />
        </FieldRow>
        <TextField
          label="Mailing address"
          value={profile.mailingAddress}
          onChange={set('mailingAddress')}
          maxLength={500}
          rows={3}
          hint="Prints with the same line breaks."
        />
        <FieldRow>
          <TextField
            label="Email"
            type="email"
            value={profile.email}
            onChange={set('email')}
            maxLength={200}
          />
          <TextField
            label="E-transfer email"
            type="email"
            value={profile.etransferEmail}
            onChange={set('etransferEmail')}
            maxLength={200}
          />
        </FieldRow>
        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        )}
        <div>
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving ? 'Saving…' : 'Save details'}
          </button>
        </div>
      </Section>
    </form>
  );
};

export default BusinessProfileForm;
