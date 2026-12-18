"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Clock, Loader2, Video } from "lucide-react";

const SITE = "sage";

async function submit(kind: string, fields: Record<string, string>, honeypot: string) {
  const res = await fetch("/api/agency/lead", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ site: SITE, kind, fields, company_website_url: honeypot }),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error || "Something went wrong. Please try again.");
}

function Trap({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <input
      type="text"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden
      className="absolute -left-[9999px] h-0 w-0 opacity-0"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function Field({ label, children, optional = false }: { label: string; children: React.ReactNode; optional?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-[13.5px] font-bold text-[#130b22]">
        {label}
        {optional ? <span className="text-[12px] font-medium text-[#a39bb2]">Optional</span> : null}
      </span>
      {children}
    </label>
  );
}

function Success({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <span className="sg-grad-bg flex h-16 w-16 items-center justify-center rounded-full shadow-[0_18px_40px_-14px_rgba(211,19,42,0.8)]">
        <Check className="h-8 w-8 text-white" strokeWidth={3} />
      </span>
      <h3 className="mt-6 text-[28px] font-bold">{title}</h3>
      <p className="mt-3 max-w-md text-[16px] leading-relaxed text-[#625a72]">{text}</p>
    </div>
  );
}

const BUDGETS = ["Under $5k / month", "$5k – $15k / month", "$15k – $60k / month", "$60k+ / month", "Not advertising yet"];
const NEEDS = ["Facebook & Instagram Ads", "Google Ads", "B2B lead generation", "B2C growth", "Creative", "Not sure yet"];

export function SgNewsletter() {
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  if (state === "done") {
    return (
      <p className="flex items-center gap-2 text-[15px] font-semibold">
        <Check className="h-5 w-5 text-[#7c3aed]" strokeWidth={3} /> Thanks, you&apos;re subscribed.
      </p>
    );
  }
  return (
    <form
      className="relative"
      onSubmit={async (event) => {
        event.preventDefault();
        setState("busy");
        setError("");
        try {
          await submit("newsletter", { email }, trap);
          setState("done");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Please try again.");
          setState("idle");
        }
      }}
    >
      <Trap value={trap} onChange={setTrap} />
      <div className="flex gap-2">
        <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@brand.com" aria-label="Email address" className="sg-input min-w-0 flex-1" />
        <button type="submit" disabled={state === "busy"} className="sg-btn sg-btn-ink !px-5">
          {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subscribe"}
        </button>
      </div>
      {error ? <p className="mt-2 text-[13px] text-[#6d28d9]">{error}</p> : null}
      <p className="mt-2 text-[12.5px] text-[#a39bb2]">One practical email a month. Unsubscribe anytime.</p>
    </form>
  );
}

export function SgContactForm({ email: supportEmail }: { email: string }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", company: "", website: "", budget: "", message: "" });
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [key]: event.target.value });

  if (done) return <Success title="Message received" text={`Thank you, ${form.name.split(" ")[0]}. We will reply within one business day from ${supportEmail}.`} />;
  return (
    <form
      className="relative grid gap-4 sm:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
          await submit("contact", { ...form, consent: consent ? "yes" : "no" }, trap);
          setDone(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Trap value={trap} onChange={setTrap} />
      <Field label="Full name">
        <input className="sg-input" required value={form.name} onChange={set("name")} autoComplete="name" placeholder="Taylor Brooks" />
      </Field>
      <Field label="Work email">
        <input className="sg-input" type="email" required value={form.email} onChange={set("email")} autoComplete="email" placeholder="taylor@brand.com" />
      </Field>
      <Field label="Phone" optional>
        <input className="sg-input" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" placeholder="(555) 000-0000" />
      </Field>
      <Field label="Company website" optional>
        <input className="sg-input" value={form.website} onChange={set("website")} placeholder="brand.com" />
      </Field>
      <Field label="Company" optional>
        <input className="sg-input" value={form.company} onChange={set("company")} autoComplete="organization" />
      </Field>
      <Field label="Monthly ad budget" optional>
        <select className="sg-input" value={form.budget} onChange={set("budget")}>
          <option value="">Select a range</option>
          {BUDGETS.map((budget) => (
            <option key={budget}>{budget}</option>
          ))}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="How can we help?">
          <textarea className="sg-input min-h-[140px] resize-y" required value={form.message} onChange={set("message")} placeholder="Your products, your goals and what is not working today." />
        </Field>
      </div>
      <label className="flex items-start gap-3 text-[13.5px] leading-relaxed text-[#625a72] sm:col-span-2">
        <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 h-4 w-4 accent-[#7c3aed]" />
        I agree that SageResearch OKH LLC may use these details to reply to my request, as described in the Privacy Policy.
      </label>
      {error ? <p className="text-[14px] text-[#6d28d9] sm:col-span-2">{error}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
        <p className="text-[13px] text-[#a39bb2]">We reply within one business day.</p>
        <button type="submit" disabled={busy} className="sg-btn sg-btn-main">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Send message <ArrowRight className="sg-arrow h-4 w-4" /></>}
        </button>
      </div>
    </form>
  );
}

const SLOTS = ["9:30 AM", "10:30 AM", "11:30 AM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];

/** Les 12 prochains jours ouvrés, à l'heure de New York. */
function businessDays() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  const days: string[] = [];
  let cursor = Date.parse(`${today}T12:00:00Z`);
  while (days.length < 12) {
    cursor += 86_400_000;
    const date = new Date(cursor);
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6) days.push(date.toISOString().slice(0, 10));
  }
  return days;
}

function dayParts(date: string) {
  const value = new Date(`${date}T12:00:00Z`);
  const opts = { timeZone: "UTC" } as const;
  return {
    weekday: value.toLocaleDateString("en-US", { ...opts, weekday: "short" }),
    day: value.toLocaleDateString("en-US", { ...opts, day: "numeric" }),
    month: value.toLocaleDateString("en-US", { ...opts, month: "short" }),
    long: value.toLocaleDateString("en-US", { ...opts, weekday: "long", month: "long", day: "numeric" }),
  };
}

/** La prise de rendez-vous : un jour ouvré (bande défilante), un créneau à l'heure de l'Est, puis le formulaire. */
export function SgBooking({ email: supportEmail }: { email: string }) {
  const days = useMemo(() => businessDays(), []);
  const [day, setDay] = useState(days[0]);
  const [slot, setSlot] = useState("");
  const [form, setForm] = useState({ name: "", email: "", website: "", budget: "", message: "" });
  const [needs, setNeeds] = useState<string[]>([]);
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [key]: event.target.value });

  if (done) {
    return <Success title="Your strategy call is requested" text={`${dayParts(day).long} at ${slot} Eastern Time. We will confirm by email from ${supportEmail} with a video link within one business day.`} />;
  }

  return (
    <form
      className="relative"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!slot) {
          setError("Please pick a time.");
          return;
        }
        setBusy(true);
        setError("");
        try {
          await submit("booking", { ...form, needs: needs.join(", "), date: day, time: `${slot} ET`, page: window.location.href }, trap);
          setDone(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Trap value={trap} onChange={setTrap} />
      <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#7c3aed]">1 · Pick a day</p>
      <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-2">
        {days.map((date) => {
          const parts = dayParts(date);
          const on = date === day;
          return (
            <button
              key={date}
              type="button"
              onClick={() => setDay(date)}
              className={`flex w-[74px] shrink-0 flex-col items-center rounded-2xl py-3 transition-all duration-300 ${
                on ? "sg-grad-bg -translate-y-0.5 text-white shadow-[0_16px_30px_-16px_rgba(211,19,42,0.9)]" : "bg-[#f4efff] text-[#130b22] hover:bg-[#ffe6e8]"
              }`}
            >
              <span className={`text-[12px] font-bold uppercase ${on ? "text-white/80" : "text-[#a39bb2]"}`}>{parts.weekday}</span>
              <span className="sg-display text-[26px] font-bold leading-tight">{parts.day}</span>
              <span className={`text-[12px] font-semibold ${on ? "text-white/80" : "text-[#625a72]"}`}>{parts.month}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-6 text-[13px] font-bold uppercase tracking-[0.14em] text-[#7c3aed]">2 · Pick a time</p>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {SLOTS.map((time) => (
          <button
            key={time}
            type="button"
            onClick={() => setSlot(time)}
            className={`rounded-xl px-2 py-3 text-[14.5px] font-bold transition-all duration-300 ${
              slot === time ? "bg-[#130b22] text-white" : "bg-white text-[#130b22] ring-1 ring-[#ebe4f6] hover:ring-[#7c3aed]"
            }`}
          >
            {time}
          </button>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-2 text-[13px] text-[#625a72]">
        <Clock className="h-4 w-4 text-[#7c3aed]" /> 30 minutes · Eastern Time (ET) · Video call
      </p>

      <p className="mt-7 text-[13px] font-bold uppercase tracking-[0.14em] text-[#7c3aed]">3 · About you</p>
      <div className="mt-3 grid gap-3.5 sm:grid-cols-2">
        <Field label="Full name">
          <input className="sg-input" required value={form.name} onChange={set("name")} autoComplete="name" />
        </Field>
        <Field label="Work email">
          <input className="sg-input" type="email" required value={form.email} onChange={set("email")} autoComplete="email" />
        </Field>
        <Field label="Company website" optional>
          <input className="sg-input" value={form.website} onChange={set("website")} placeholder="brand.com" />
        </Field>
        <Field label="Monthly ad budget" optional>
          <select className="sg-input" value={form.budget} onChange={set("budget")}>
            <option value="">Select a range</option>
            {BUDGETS.map((budget) => (
              <option key={budget}>{budget}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="mt-4">
        <span className="mb-2 block text-[13.5px] font-bold">What would you like to talk about?</span>
        <div className="flex flex-wrap gap-2">
          {NEEDS.map((need) => {
            const on = needs.includes(need);
            return (
              <button
                key={need}
                type="button"
                onClick={() => setNeeds(on ? needs.filter((item) => item !== need) : [...needs, need])}
                className={`rounded-full px-3.5 py-2 text-[13.5px] font-semibold transition ${on ? "bg-[#7c3aed] text-white" : "bg-white ring-1 ring-[#ebe4f6] hover:ring-[#7c3aed]"}`}
              >
                {need}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-4">
        <Field label="Anything we should know?" optional>
          <textarea className="sg-input min-h-[90px] resize-y" value={form.message} onChange={set("message")} />
        </Field>
      </div>
      {error ? <p className="mt-3 text-[14px] text-[#6d28d9]">{error}</p> : null}
      <button type="submit" disabled={busy} className="sg-btn sg-btn-main mt-5 w-full !py-[17px]">
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <>
            <Video className="h-4 w-4" /> Request my free strategy call <ArrowUpRight className="sg-arrow h-4 w-4" />
          </>
        )}
      </button>
      <p className="mt-3 text-center text-[12.5px] text-[#a39bb2]">Free, no obligation. By booking you agree to our Privacy Policy.</p>
    </form>
  );
}
