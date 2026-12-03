// SOS contacts: name plus phone, at most 5. Used in first run and in the profile.
// "Verified" only means the user typed it: there is no OTP, and any SMS is
// sent by the user's own phone app from a prefilled draft.

import { useState, type FormEvent, type ReactNode } from 'react';
import { Plus, X } from 'lucide-react';
import { useUserStore } from '../../store/userStore';
import type { TrustedContact } from '../../types';
import { Button } from '../ui/Button';

export const MAX_TRUSTED_CONTACTS = 5;
const NO_CONTACTS: TrustedContact[] = [];

interface Draft {
  name: string;
  phone: string;
}

const emptyDraft = (): Draft => ({ name: '', phone: '' });

/** Keeps a leading + and the digits. */
export function normalisePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  return trimmed.startsWith('+') ? `+${digits}` : digits;
}

export function isPlausiblePhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

const inputClass =
  'h-11 w-full min-w-0 rounded-xl px-3 text-base ring-1 ring-inset ring-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900';

export function TrustedContactsForm({
  onSaved,
  saveLabel = 'Save',
  secondary,
}: {
  /** Called after a successful save (or a save with nothing new to add). */
  onSaved?: () => void;
  saveLabel?: string;
  /** Extra action next to Save, e.g. Skip. */
  secondary?: ReactNode;
}) {
  const contacts = useUserStore((s) => s.user?.trustedContacts ?? NO_CONTACTS);
  const addTrustedContact = useUserStore((s) => s.addTrustedContact);
  const removeTrustedContact = useUserStore((s) => s.removeTrustedContact);
  const room = MAX_TRUSTED_CONTACTS - contacts.length;
  const [drafts, setDrafts] = useState<Draft[]>(() => (room > 0 ? [emptyDraft()] : []));
  const [error, setError] = useState<string | null>(null);

  const update = (i: number, patch: Partial<Draft>) => {
    setError(null);
    setDrafts((d) => d.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    const filled = drafts.filter((d) => d.name.trim() || d.phone.trim());
    const bad = filled.find((d) => !isPlausiblePhone(d.phone));
    if (bad) {
      setError('Enter a full phone number, for example +91 98765 43210.');
      return;
    }
    filled.slice(0, room).forEach((d, i) =>
      addTrustedContact({
        name: d.name.trim() || 'Contact',
        phone: normalisePhone(d.phone),
        priority: contacts.length + i + 1,
        verified: true,
      })
    );
    const left = room - filled.length;
    setDrafts(left > 0 ? [emptyDraft()] : []);
    onSaved?.();
  };

  return (
    <form onSubmit={save} className="space-y-3">
      {contacts.length > 0 && (
        <ul className="divide-y divide-zinc-100 rounded-xl ring-1 ring-zinc-200">
          {contacts.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-sm">
                <span className="font-semibold text-zinc-900">{c.name}</span>
                <span className="text-zinc-500"> · {c.phone}</span>
              </span>
              <button
                type="button"
                onClick={() => removeTrustedContact(c.id)}
                className="grid h-9 w-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                aria-label={`Remove ${c.name}`}
              >
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {drafts.map((d, i) => (
        <div key={i} className="grid grid-cols-[2fr_3fr] gap-2">
          <input
            value={d.name}
            onChange={(e) => update(i, { name: e.target.value })}
            placeholder="Name"
            autoComplete="name"
            aria-label={`Contact ${contacts.length + i + 1} name`}
            className={inputClass}
          />
          <input
            value={d.phone}
            onChange={(e) => update(i, { phone: e.target.value })}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            aria-label={`Contact ${contacts.length + i + 1} phone`}
            aria-invalid={!!error}
            className={inputClass}
          />
        </div>
      ))}

      {drafts.length > 0 && drafts.length < room && (
        <button
          type="button"
          onClick={() => setDrafts((d) => [...d, emptyDraft()])}
          className="inline-flex h-9 items-center gap-1.5 text-sm font-semibold text-zinc-700 hover:text-zinc-900"
        >
          <Plus size={16} aria-hidden />
          Add another
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {(drafts.length > 0 || secondary) && (
        <div className="flex gap-2 pt-1">
          {drafts.length > 0 && (
            <Button type="submit" fullWidth>
              {saveLabel}
            </Button>
          )}
          {secondary}
        </div>
      )}
    </form>
  );
}
