import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Award,
  Box,
  Check,
  ChevronDown,
  Clock,
  Loader2,
  Menu,
  Phone,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  ENVIRONMENTS,
  FAQS,
  QUOTE_SERVICES,
  REVIEWS,
  ROOF_FINISHES,
  SERVICES,
  SITE_IMAGES,
  type EnvironmentId,
  type RoofFinish,
  type RoofFinishId,
} from './data/roofData';
import { GoldWrite } from './components/GoldWrite';
import { AnimatedHeading } from './components/AnimatedHeading';
import RoofStudio3D from './components/RoofStudio3D';
import BeforeAfterSlider from './components/BeforeAfterSlider';
import CostCalculator from './components/CostCalculator';
import SurveyChatWidget from './components/SurveyChatWidget';
import BookingModal, { type BookingPrefill } from './components/BookingModal';

function BrandMark() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="w-9 h-9 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#121826" stroke="#f59e0b" strokeOpacity="0.45" />
      <path d="M8 22.5L18 11.5L28 22.5" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.5 23.5H23.5" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M18 16.5L23 22" stroke="#fde68a" strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  const [selectedFinish, setSelectedFinish] = useState<RoofFinish>(ROOF_FINISHES[0]);
  const [selectedEnv, setSelectedEnv] = useState<EnvironmentId>('estate');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Booking Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill>({});

  // Quick Quote inline form state (inside Hero split matching GitHub repo)
  const [quoteService, setQuoteService] = useState<string>(QUOTE_SERVICES[0]);
  const [quoteName, setQuoteName] = useState('');
  const [quotePostcode, setQuotePostcode] = useState('');
  const [quoteContact, setQuoteContact] = useState('');
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteRef, setQuoteRef] = useState<string | null>(null);

  const openBooking = (prefill: BookingPrefill = {}) => {
    setBookingPrefill(prefill);
    setModalOpen(true);
  };

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleQuickQuoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setQuoteBusy(true);
    setQuoteError(null);
    setQuoteRef(null);

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: quoteName,
          postcode: quotePostcode,
          contact: quoteContact,
          service: quoteService,
          source: 'quote',
        }),
      });
      const data = (await res.json()) as { reference?: string; error?: string };
      if (!res.ok || !data.reference) {
        throw new Error(data.error || 'Please check your details and try again.');
      }
      setQuoteRef(data.reference);
      setQuoteName('');
      setQuotePostcode('');
      setQuoteContact('');
    } catch (err) {
      setQuoteError(
        err instanceof Error ? err.message : 'Unable to submit estimate request right now.'
      );
    } finally {
      setQuoteBusy(false);
    }
  };

  const handleBookWithFinish = (finish: RoofFinish, envId: EnvironmentId) => {
    const envLabel = ENVIRONMENTS.find((e) => e.id === envId)?.label;
    openBooking({
      service: 'Full Roof Replacement',
      finishName: finish.name,
      environmentName: envLabel,
    });
  };

  const handleLockInSurvey = (payload: {
    areaSqm: number;
    materialLabel: string;
    timescaleLabel: string;
    estimateRange: string;
    suggestedFinishId: RoofFinishId;
  }) => {
    const matched = ROOF_FINISHES.find((f) => f.id === payload.suggestedFinishId);
    openBooking({
      service: 'Full Roof Replacement',
      finishName: matched?.name || payload.materialLabel,
      areaSqm: payload.areaSqm,
      estimateRange: payload.estimateRange,
      timescale: payload.timescaleLabel,
    });
  };

  const headlineWords = ['Quality', 'Roofing', 'Built', 'for', 'British'];

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#0b0f19] flex flex-col">
      {/* 1. Floating Obsidian Glass Top Bar (Matched to user's GitHub website) */}
      <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-6 md:pt-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-2xl border border-white/12 bg-slate-900/78 px-4 py-3 shadow-2xl shadow-black/30 backdrop-blur-xl md:px-6">
          <a
            href="#top"
            className="flex items-center gap-3 shrink-0"
            aria-label="SW Developers home"
          >
            <BrandMark />
            <span className="flex flex-col leading-none">
              <span className="text-[19px] font-extrabold tracking-tight">
                <span className="brand-shimmer-gold">SW</span>{' '}
                <span className="brand-shimmer-white">Developers</span>
              </span>
              <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.2em] text-white/55 hidden sm:block">
                Architectural Roofing Division
              </span>
            </span>
          </a>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-7">
            {[
              ['3D Studio', 'studio'],
              ['Recent Work', 'recent-work'],
              ['Services', 'services'],
              ['Cost Calculator', 'calculator'],
              ['Reviews', 'reviews'],
            ].map(([label, id]) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToSection(id)}
                className="text-sm font-medium text-white/75 transition-colors hover:text-[#f59e0b] whitespace-nowrap cursor-pointer"
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="tel:02079460921"
              className="hidden xl:flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-[#f59e0b] whitespace-nowrap"
            >
              <Phone className="w-4 h-4 text-[#f59e0b]" aria-hidden="true" />
              <span className="flex flex-col leading-tight">
                <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
                  24/7 Line
                </span>
                <span className="font-mono-tabular">020 7946 0921</span>
              </span>
            </a>

            <button
              type="button"
              onClick={() => openBooking({ service: 'Roof Survey & Leak Inspection' })}
              className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#d97706] px-5 py-2.5 text-sm font-bold text-[#0b0f19] shadow-[0_0_24px_-4px_rgba(245,158,11,0.65)] transition-all hover:bg-[#f59e0b] hover:shadow-[0_0_32px_-2px_rgba(245,158,11,0.85)] whitespace-nowrap cursor-pointer"
            >
              Book Free Survey
            </button>

            <button
              type="button"
              className="rounded-lg p-2 text-white lg:hidden cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile"
            className="mx-auto mt-2 max-w-7xl rounded-2xl border border-white/12 bg-slate-900/95 p-4 backdrop-blur-xl lg:hidden shadow-2xl"
          >
            <div className="flex flex-col">
              {[
                ['3D Studio', 'studio'],
                ['Recent Work', 'recent-work'],
                ['Services', 'services'],
                ['Cost Calculator', 'calculator'],
                ['Reviews', 'reviews'],
              ].map(([label, id]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => scrollToSection(id)}
                  className="block rounded-lg px-3 py-3 text-left text-base font-medium text-white/85 hover:bg-white/5"
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-col gap-2.5 border-t border-white/10 pt-4">
              <a
                href="tel:02079460921"
                className="flex items-center gap-2 px-3 py-2 font-mono-tabular font-semibold text-white"
              >
                <Phone className="w-4 h-4 text-[#f59e0b]" /> 020 7946 0921 (24/7 Line)
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openBooking({ service: 'Roof Survey & Leak Inspection' });
                }}
                className="rounded-full bg-[#d97706] py-3 text-sm font-bold text-[#0b0f19]"
              >
                Book Free Survey
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* 2. Obsidian Luxury Hero + 3. Quick Quote Form Split (Exact GitHub site composition + UK copy) */}
        <section className="relative isolate overflow-hidden bg-[#0b0f19]">
          <div className="absolute inset-0 -z-10 overflow-hidden">
            <img
              src={SITE_IMAGES.hero}
              alt="SW Developers completed Welsh Penrhyn natural charcoal slate roof"
              referrerPolicy="no-referrer"
              className="ken-burns w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0b0f19] via-[#0b0f19]/88 to-[#0b0f19]/42" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f19] via-transparent to-[#0b0f19]/65" />
          </div>

          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pt-36 pb-20 md:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:pt-44 lg:pb-28">
            <div className="flex flex-col items-start gap-7">
              <p className="rise-in flex flex-wrap items-center gap-2 rounded-full border border-[#d97706]/40 bg-[#d97706]/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f59e0b]">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                NFRC Accredited • TrustMark Approved • £5M Public Liability Insured
              </p>

              <h1
                aria-label="Quality Roofing Built for British Weather."
                className="hero-gold-to-white text-5xl font-extrabold leading-[1.03] sm:text-6xl xl:text-[68px]"
              >
                {headlineWords.map((word, i) => (
                  <span
                    key={word}
                    aria-hidden="true"
                    className="gold-write inline-block"
                    style={{ animationDelay: `${i * 140}ms` }}
                  >
                    {word}&nbsp;
                  </span>
                ))}
                <span
                  aria-hidden="true"
                  className="gold-write gold-foil-text inline-block font-serif font-medium italic pr-1"
                  style={{ animationDelay: '700ms' }}
                >
                  Weather.
                </span>
              </h1>

              <GoldWrite
                className="max-w-xl text-lg leading-relaxed text-white/75"
                swell={1.03}
                text="Natural slate, clay tiles, zinc, and pitched roofing installed by our own experienced roofers. Surveyed by drone and backed by a 25-year workmanship guarantee."
              />

              <div className="rise-in flex flex-wrap gap-3.5 [animation-delay:600ms]">
                <button
                  type="button"
                  onClick={() => scrollToSection('studio')}
                  className="flex items-center gap-2 rounded-full bg-[#d97706] px-6 py-3.5 text-sm font-bold text-[#0b0f19] shadow-[0_0_30px_-6px_rgba(245,158,11,0.75)] transition-all hover:bg-[#f59e0b] cursor-pointer"
                >
                  <Box className="w-4 h-4" aria-hidden="true" />
                  Try 3D Roof Studio
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('calculator')}
                  className="flex items-center gap-2 rounded-full border border-white/25 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:border-[#f59e0b] hover:text-[#f59e0b] cursor-pointer"
                >
                  Get Quick Quote
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="rise-in flex items-center gap-4 pt-1 [animation-delay:800ms]">
                <div className="flex gap-0.5" aria-hidden="true">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-[#f59e0b] text-[#f59e0b]" />
                  ))}
                </div>
                <p className="text-sm text-white/65">
                  Rated <span className="font-semibold text-white">4.9/5</span> by 450+ homeowners across the UK
                </p>
              </div>
            </div>

            {/* 3. Quick Quote Form Card inside Hero (exact original site glass card!) */}
            <div
              id="quick-quote"
              className="rise-in [animation-delay:250ms] rounded-3xl border border-white/15 bg-[#121826]/86 p-6 sm:p-8 shadow-2xl shadow-black/45 backdrop-blur-xl text-white"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f59e0b]">
                60-Second Estimate
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white">
                Get a Quick Roof Estimate
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/65">
                Tell us what you need. We use aerial imagery to measure your roof before visiting.
              </p>

              {quoteRef ? (
                <div className="mt-6 rounded-2xl border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#fde68a]">
                    <Check className="w-4 h-4" />
                    Estimate Request Logged
                  </div>
                  <p className="text-sm text-white/80">
                    Reference{' '}
                    <span className="font-mono-tabular font-semibold text-white">{quoteRef}</span>. Our Weybridge desk will call or email within one working day.
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuoteRef(null)}
                    className="rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white hover:border-[#f59e0b] hover:text-[#f59e0b] transition-colors cursor-pointer"
                  >
                    Request Another Estimate
                  </button>
                </div>
              ) : (
                <form onSubmit={handleQuickQuoteSubmit} className="mt-6 space-y-3.5">
                  <div>
                    <label htmlFor="quote-service" className="block text-xs font-medium text-white/70 mb-1.5">
                      Roofing Service
                    </label>
                    <select
                      id="quote-service"
                      value={quoteService}
                      onChange={(e) => setQuoteService(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#0b0f19] px-3.5 py-2.5 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                    >
                      {QUOTE_SERVICES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="quote-name" className="sr-only">Full Name</label>
                    <input
                      id="quote-name"
                      required
                      value={quoteName}
                      onChange={(e) => setQuoteName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full rounded-xl border border-white/15 bg-[#0b0f19] px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-[#f59e0b] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="quote-postcode" className="sr-only">UK Postcode</label>
                      <input
                        id="quote-postcode"
                        required
                        value={quotePostcode}
                        onChange={(e) => setQuotePostcode(e.target.value)}
                        placeholder="UK Postcode"
                        className="w-full rounded-xl border border-white/15 bg-[#0b0f19] px-3.5 py-2.5 text-sm uppercase text-white placeholder:normal-case placeholder:text-white/40 focus:border-[#f59e0b] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="quote-contact" className="sr-only">Phone or Email</label>
                      <input
                        id="quote-contact"
                        required
                        value={quoteContact}
                        onChange={(e) => setQuoteContact(e.target.value)}
                        placeholder="Phone or Email"
                        className="w-full rounded-xl border border-white/15 bg-[#0b0f19] px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-[#f59e0b] focus:outline-none"
                      />
                    </div>
                  </div>
                  {quoteError && <p className="text-xs text-rose-400">{quoteError}</p>}
                  <button
                    type="submit"
                    disabled={quoteBusy}
                    className="w-full rounded-full bg-[#d97706] py-3 text-sm font-bold text-[#0b0f19] shadow-[0_0_24px_-4px_rgba(245,158,11,0.65)] transition-all hover:bg-[#f59e0b] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {quoteBusy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Sending…
                      </>
                    ) : (
                      'Get My Estimate'
                    )}
                  </button>
                  <p className="text-center text-[11px] text-white/50">
                    No spam, no hard sell. Your details stay private.
                  </p>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Luxury Trust Strip (Matching GitHub website rhythm) */}
        <section className="border-y border-white/10 bg-[#121826] text-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-5 py-7 sm:grid-cols-2 lg:grid-cols-4 md:px-8">
            {[
              { icon: Award, title: 'NFRC Accredited', sub: 'Audited UK roofing standards' },
              { icon: ShieldCheck, title: '25-Year Guarantee', sub: 'Workmanship + up to 50-yr material' },
              { icon: Clock, title: '4-Hour Storm Response', sub: '24/7 emergency weatherproofing' },
              { icon: Star, title: '4.9 / 5 Homeowner Rating', sub: '450+ London & Surrey roofs' },
            ].map(({ icon: Icon, title, sub }) => (
              <div key={title} className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#f59e0b]/30 bg-[#f59e0b]/10 text-[#f59e0b]">
                  <Icon className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="text-xs text-white/55">{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Interactive 3D Studio & Photo Uploader (with all 3 US/Estate environments + Drone Tour + Tag Game!) */}
        <RoofStudio3D
          selectedFinish={selectedFinish}
          onSelectFinish={setSelectedFinish}
          selectedEnv={selectedEnv}
          onSelectEnv={setSelectedEnv}
          onBookWithFinish={handleBookWithFinish}
        />

        {/* 5. Before & After Transformation Slider (User's exact attached photos!) */}
        <BeforeAfterSlider />

        {/* 6. Roofing Services Bento */}
        <section id="services" className="py-20 lg:py-28 bg-[#fafafa] border-t border-slate-200">
          <div className="mx-auto max-w-7xl px-5 md:px-8">
            <div className="max-w-2xl mb-14">
              <p className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#d97706] mb-3">
                <span className="eyebrow-rule bg-[#d97706]" aria-hidden="true" />
                What We Do
              </p>
              <AnimatedHeading
                text="Reliable roofing, done"
                accent="properly."
                tone="light"
                className="text-[clamp(2rem,3.6vw,3rem)] font-extrabold leading-[1.08] text-[#0b0f19]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
              {SERVICES.map((service) => (
                <article
                  key={service.number}
                  className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-slate-900 relative">
                    <img
                      src={service.image}
                      alt={service.alt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-700 ease-architectural group-hover:scale-[1.05]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f19]/65 via-transparent to-transparent" />
                    <span className="absolute bottom-4 left-5 rounded-full bg-[#0b0f19]/85 border border-[#f59e0b]/45 px-3.5 py-1 text-xs font-semibold text-[#f59e0b]">
                      {service.tag}
                    </span>
                  </div>
                  <div className="p-7">
                    <h3 className="text-2xl font-bold text-[#0b0f19]">
                      {service.number}. {service.title}
                    </h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                      {service.text}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Roof Cost Calculator */}
        <CostCalculator
          selectedFinish={selectedFinish}
          environmentName={ENVIRONMENTS.find((e) => e.id === selectedEnv)?.label}
          onLockInSurvey={handleLockInSurvey}
        />

        {/* 8. Customer Reviews */}
        <section id="reviews" className="py-20 lg:py-28 bg-[#fafafa] border-t border-slate-200">
          <div className="mx-auto max-w-7xl px-5 md:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
              <div className="max-w-xl">
                <p className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#d97706] mb-3">
                  <span className="eyebrow-rule bg-[#d97706]" aria-hidden="true" />
                  Homeowner Reviews
                </p>
                <AnimatedHeading
                  text="Trusted by homeowners across the"
                  accent="South East."
                  tone="light"
                  className="text-[clamp(2rem,3.6vw,3rem)] font-extrabold leading-[1.08] text-[#0b0f19]"
                />
              </div>
              <p className="font-mono-tabular text-sm text-slate-600">
                4.9 / 5.0 average · 450+ verified UK homes
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {REVIEWS.map((review) => (
                <figure
                  key={review.author}
                  className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-0.5 text-[#f59e0b] mb-4" aria-hidden="true">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                    <blockquote className="text-[15px] leading-[1.7] text-[#0b0f19]">
                      “{review.quote}”
                    </blockquote>
                  </div>
                  <figcaption className="mt-6 pt-4 border-t border-slate-100">
                    <p className="text-sm font-bold text-[#0b0f19]">
                      {review.author}, {review.location}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{review.project}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* 9. FAQs */}
        <section id="faqs" className="py-20 lg:py-28 bg-[#f3f4f6] border-t border-slate-200">
          <div className="mx-auto max-w-4xl px-5 md:px-8">
            <div className="mb-12 text-center">
              <p className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#d97706] mb-3">
                <span className="eyebrow-rule bg-[#d97706]" aria-hidden="true" />
                Common Questions
              </p>
              <AnimatedHeading
                text="Clear answers before we"
                accent="start."
                tone="light"
                className="text-[clamp(2rem,3.4vw,2.8rem)] font-extrabold text-[#0b0f19]"
              />
            </div>

            <div className="space-y-3">
              {FAQS.map((faq, idx) => {
                const expanded = openFaq === idx;
                return (
                  <div
                    key={faq.question}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenFaq(expanded ? null : idx)}
                      className="w-full px-6 py-5 flex items-center justify-between gap-6 text-left cursor-pointer"
                    >
                      <span className="text-lg font-bold text-[#0b0f19]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-[#d97706] shrink-0 transition-transform duration-200 ${
                          expanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {expanded && (
                      <div className="px-6 pb-6 text-[15px] leading-relaxed text-slate-600">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* 10. Obsidian Footer */}
      <footer className="bg-[#0b0f19] text-white/80 py-16 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3">
                <BrandMark />
                <div>
                  <p className="text-xl font-extrabold text-white">
                    <span className="text-[#f59e0b]">SW</span> Developers
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/50">
                    Architectural Roofing Division
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-white/65 max-w-sm">
                Traditional and modern roofing across London and the Home Counties.
              </p>
            </div>

            <div className="md:col-span-4 space-y-2 text-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#f59e0b] mb-3">
                Contact
              </p>
              <p>
                <a
                  href="tel:02079460921"
                  className="font-mono-tabular text-white hover:text-[#f59e0b] transition-colors"
                >
                  020 7946 0921
                </a>{' '}
                <span className="text-white/50">(24/7 Line)</span>
              </p>
              <p>
                <a
                  href="mailto:hello@swdevelopers.co.uk"
                  className="text-white hover:text-[#f59e0b] transition-colors"
                >
                  hello@swdevelopers.co.uk
                </a>
              </p>
              <p className="text-white/60 pt-1">
                Unit 4, Brooklands Trade Park, Weybridge, KT13 0YU
              </p>
            </div>

            <div className="md:col-span-3 space-y-2 text-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#f59e0b] mb-3">
                Navigate
              </p>
              <div className="flex flex-col items-start space-y-1.5 text-white/75">
                {[
                  ['3D Studio', 'studio'],
                  ['Recent Work', 'recent-work'],
                  ['Services', 'services'],
                  ['Cost Calculator', 'calculator'],
                  ['Reviews', 'reviews'],
                ].map(([label, id]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => scrollToSection(id)}
                    className="hover:text-[#f59e0b] cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-white/50">
            <p>© 2027 SW Developers Ltd. Registered in England &amp; Wales.</p>
            <p>NFRC Accredited · TrustMark Approved · £5M Public Liability Insured</p>
          </div>
        </div>
      </footer>

      <SurveyChatWidget
        onOpenBooking={(service) => openBooking({ service })}
        onJumpToSection={scrollToSection}
      />

      <BookingModal
        open={modalOpen}
        prefill={bookingPrefill}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
