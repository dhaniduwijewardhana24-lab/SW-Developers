import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { QUOTE_SERVICES } from '../data/roofData';

export interface BookingPrefill {
  service?: string;
  finishName?: string;
  environmentName?: string;
  areaSqm?: number;
  estimateRange?: string;
  timescale?: string;
}

interface BookingModalProps {
  open: boolean;
  prefill: BookingPrefill;
  onClose: () => void;
}

export default function BookingModal({
  open,
  prefill,
  onClose,
}: BookingModalProps) {
  const [name, setName] = useState('');
  const [postcode, setPostcode] = useState('');
  const [contact, setContact] = useState('');
  const [service, setService] = useState<string>(QUOTE_SERVICES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setService(prefill.service || QUOTE_SERVICES[0]);
      setError(null);
      setReference(null);
    }
  }, [open, prefill.service]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          postcode,
          contact,
          service,
          finishName: prefill.finishName,
          environmentName: prefill.environmentName,
          areaSqm: prefill.areaSqm,
          estimateRange: prefill.estimateRange,
          timescale: prefill.timescale,
          source: 'modal',
        }),
      });
      const data = (await res.json()) as { reference?: string; error?: string };
      if (!res.ok || !data.reference) {
        throw new Error(data.error || 'Could not submit survey request.');
      }
      setReference(data.reference);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send request right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b0f19]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-[#121826] border border-white/15 shadow-2xl p-6 sm:p-8 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f59e0b]">
              Free Drone Survey
            </p>
            <h3 id="booking-modal-title" className="text-2xl font-bold text-white mt-1">
              Book your no-obligation site visit
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close booking dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {(prefill.finishName || prefill.estimateRange) && !reference && (
          <div className="mb-5 p-3.5 rounded-xl bg-[#0b0f19] border border-[#f59e0b]/35 text-xs text-white/80 space-y-1">
            {prefill.finishName && (
              <p>
                <span className="font-semibold text-[#f59e0b]">Selected finish:</span> {prefill.finishName}
              </p>
            )}
            {prefill.estimateRange && (
              <p>
                <span className="font-semibold text-[#f59e0b]">Guide price:</span>{' '}
                <span className="font-mono-tabular text-white">{prefill.estimateRange}</span>
                {prefill.areaSqm ? ` (${prefill.areaSqm} sq m)` : ''}
              </p>
            )}
          </div>
        )}

        {reference ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#d97706] text-[#0b0f19] flex items-center justify-center mx-auto">
              <Check className="w-6 h-6" />
            </div>
            <h4 className="text-2xl font-bold text-white">Survey request logged</h4>
            <p className="text-sm text-white/75 max-w-sm mx-auto">
              Reference <span className="font-mono-tabular font-semibold text-[#f59e0b]">{reference}</span>. Our Weybridge desk will confirm your drone survey slot within one working day.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 px-6 py-2.5 rounded-full bg-[#d97706] text-[#0b0f19] text-sm font-bold hover:bg-[#f59e0b] transition-colors cursor-pointer"
            >
              Return to Website
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5">
                Roofing Requirement
              </label>
              <select
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0b0f19] text-sm text-white focus:outline-none focus:border-[#f59e0b]"
              >
                {QUOTE_SERVICES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">
                  Full Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="James Carter"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0b0f19] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#f59e0b]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">
                  UK Postcode
                </label>
                <input
                  required
                  value={postcode}
                  onChange={(e) => setPostcode(e.target.value)}
                  placeholder="KT13 0YU"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0b0f19] text-sm text-white uppercase placeholder:normal-case placeholder:text-white/35 focus:outline-none focus:border-[#f59e0b]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5">
                Phone or Email
              </label>
              <input
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="07700 900123 or name@email.co.uk"
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0b0f19] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#f59e0b]"
              />
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 rounded-full bg-[#d97706] text-[#0b0f19] text-sm font-bold hover:bg-[#f59e0b] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Booking survey…
                </>
              ) : (
                'Confirm Free Drone Survey'
              )}
            </button>
            <p className="text-[11px] text-white/45 text-center">
              No spam, no hard sell. Your details stay private.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
