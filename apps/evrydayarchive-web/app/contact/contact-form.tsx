'use client';

import { useState } from 'react';

import { FormLegalNote } from '../components/form-legal-note';
import { LocationPicker } from '../components/location-picker';
import type { CoreLocation } from '../components/location-picker';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FormState = 'idle' | 'submitting' | 'success' | 'error';

const inputCls = (hasError = false) =>
  [
    'w-full rounded-card border bg-canvas px-4 py-3 text-base text-ink placeholder-ink-faint transition-colors duration-fast focus:outline-none disabled:opacity-50',
    hasError ? 'border-red-500 focus:border-red-500' : 'border-border focus:border-ink'
  ].join(' ');

export const ContactForm = () => {
  const [state, setState] = useState<FormState>('idle');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [locationSelect, setLocationSelect] = useState<CoreLocation | 'Other' | ''>('');
  const [locationOther, setLocationOther] = useState('');
  const [message, setMessage] = useState('');

  const resolvedLocation =
    locationSelect === 'Other' ? locationOther.trim() : locationSelect || undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!EMAIL_RE.test(email)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    setEmailError('');
    setState('submitting');

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'general',
          name,
          email,
          location: resolvedLocation,
          message
        })
      });

      if (res.ok) {
        setState('success');
      } else {
        setState('error');
      }
    } catch {
      setState('error');
    }
  };

  if (state === 'success') {
    return (
      <div className="rounded-card border border-border bg-canvas px-8 py-12 text-center">
        <p className="mb-2 text-lg font-semibold text-ink">Message received.</p>
        <p className="text-base leading-relaxed text-ink-muted">
          I&apos;ll be in touch soon. Thanks for reaching out.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div>
        <label htmlFor="name" className="mb-2 block text-sm font-medium text-ink">
          Name
        </label>
        <input
          id="name"
          type="text"
          required
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={state === 'submitting'}
          className={inputCls()}
          placeholder="Your name"
        />
      </div>

      <div>
        <label htmlFor="email" className="mb-2 block text-sm font-medium text-ink">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError('');
          }}
          disabled={state === 'submitting'}
          aria-describedby={emailError ? 'email-error' : undefined}
          className={inputCls(!!emailError)}
          placeholder="you@example.com"
        />
        {emailError && (
          <p id="email-error" role="alert" className="mt-1.5 text-sm text-red-600">
            {emailError}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="location-select" className="mb-2 block text-sm font-medium text-ink">
          Where are you based?{' '}
          <span className="text-xs font-normal text-ink-faint">(optional)</span>
        </label>
        <LocationPicker
          id="location-select"
          value={locationSelect}
          onChange={(v) => {
            setLocationSelect(v);
            setLocationOther('');
          }}
        />

        {locationSelect === 'Other' && (
          <input
            id="location-other"
            type="text"
            placeholder="e.g. Tofino, Whistler, Victoria area…"
            value={locationOther}
            onChange={(e) => setLocationOther(e.target.value)}
            disabled={state === 'submitting'}
            aria-label="Describe your location"
            className={`${inputCls()} mt-2`}
          />
        )}
      </div>

      <div>
        <label htmlFor="message" className="mb-2 block text-sm font-medium text-ink">
          Message
        </label>
        <textarea
          id="message"
          required
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={state === 'submitting'}
          className="w-full resize-none rounded-card border border-border bg-canvas px-4 py-3 text-base text-ink placeholder-ink-faint transition-colors duration-fast focus:border-ink focus:outline-none disabled:opacity-50"
          placeholder="Tell me what's on your mind — no formal brief needed."
        />
      </div>

      {state === 'error' && (
        <p className="text-sm text-red-600">
          Something went wrong. Try again or email me directly.
        </p>
      )}

      <button
        type="submit"
        disabled={state === 'submitting'}
        className="rounded-card bg-accent px-6 py-3 text-sm font-medium text-white transition-opacity duration-fast hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
      >
        {state === 'submitting' ? 'Sending…' : 'Send message'}
      </button>
      <FormLegalNote className="-mt-3" />
    </form>
  );
};
