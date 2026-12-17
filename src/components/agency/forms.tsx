"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Calendar, Check, ChevronLeft, ChevronRight, Clock, Loader2, Video } from "lucide-react";

async function submit(site: string, kind: string, fields: Record<string, string>, honeypot: string) {
  const res = await fetch("/api/agency/lead", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ site, kind, fields, company_website_url: honeypot }),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error || "Something went wrong. Please try again.");
}

/** Un champ caché pour les robots. */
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

export function Newsletter({ site, dark = false }: { site: string; dark?: boolean }) {
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  if (state === "done") {
    return (
      <p className={`flex items-center gap-2 text-[15px] font-medium ${dark ? "text-white" : "text-[#0b1220]"}`}>
        <span className="ag-grad-bg flex h-6 w-6 items-center justify-center rounded-full">
          <Check className="h-3.5 w-3.5 text-white" />
        </span>
        You&apos;re in. Watch your inbox for our next growth notes.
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
          await submit(site, "newsletter", { email }, trap);
          setState("done");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Please try again.");
          setState("idle");
        }
      }}
    >
      <Trap value={trap} onChange={setTrap} />
      <div className={`flex items-center gap-2 rounded-full p-1.5 ${dark ? "bg-white/[0.07] ring-1 ring-white/10" : "bg-white ring-1 ring-[#ebe7e2]"}`}>
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Your email address"
          aria-label="Email address"
          className={`min-w-0 flex-1 bg-transparent px-4 text-[15px] outline-none ${dark ? "text-white placeholder:text-white/40" : "text-[#0b1220] placeholder:text-[#8a93a3]"}`}
        />
        <button type="submit" disabled={state === "busy"} className="ag-btn ag-btn-primary !px-5 !py-3 !text-[14.5px]">
          {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Subscribe</>}
        </button>
      </div>
      {error ? <p className="mt-2 text-[13px] text-[#ff7a5c]">{error}</p> : null}
      <p className={`mt-2.5 text-[12.5px] ${dark ? "text-white/45" : "text-[#8a93a3]"}`}>One email a month. No spam, unsubscribe anytime.</p>
    </form>
  );
}

const BUDGETS = ["Under $5k / month", "$5k – $20k / month", "$20k – $50k / month", "$50k – $150k / month", "$150k+ / month"];
const CHANNELS = ["Meta Ads", "TikTok Ads", "Google Ads", "Creative / UGC", "Full-funnel scaling"];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13.5px] font-semibold text-[#0b1220]">{label}</span>
      {children}
    </label>
  );
}

function Done({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <span className="ag-grad-bg flex h-16 w-16 items-center justify-center rounded-full shadow-[0_16px_40px_-14px_rgba(255,91,31,0.8)]">
        <Check className="h-8 w-8 text-white" />
      </span>
      <h3 className="mt-6 text-[28px] font-bold">{title}</h3>
      <p className="mt-3 max-w-md text-[16px] leading-relaxed text-[#5b6474]">{text}</p>
    </div>
  );
}

export function ContactForm({ site, email: supportEmail }: { site: string; email: string }) {
  const [form, setForm] = useState({ name: "", email: "", company: "", website: "", budget: "", message: "" });
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [key]: event.target.value });

  if (done) return <Done title="Message received" text={`Thanks ${form.name.split(" ")[0]}. A strategist will reply within one business day from ${supportEmail}.`} />;
  return (
    <form
      className="relative grid gap-4 sm:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
          await submit(site, "contact", form, trap);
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
        <input className="ag-input" required value={form.name} onChange={set("name")} placeholder="Jane Cooper" autoComplete="name" />
      </Field>
      <Field label="Work email">
        <input className="ag-input" type="email" required value={form.email} onChange={set("email")} placeholder="jane@brand.com" autoComplete="email" />
      </Field>
      <Field label="Company">
        <input className="ag-input" value={form.company} onChange={set("company")} placeholder="Brand name" autoComplete="organization" />
      </Field>
      <Field label="Website">
        <input className="ag-input" value={form.website} onChange={set("website")} placeholder="brand.com" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Monthly ad budget">
          <select className="ag-input" value={form.budget} onChange={set("budget")}>
            <option value="">Select a range</option>
            {BUDGETS.map((budget) => (
              <option key={budget}>{budget}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="How can we help?">
          <textarea className="ag-input min-h-[140px] resize-y" required value={form.message} onChange={set("message")} placeholder="Tell us about your brand, your goals and where you're stuck." />
        </Field>
      </div>
      {error ? <p className="text-[14px] text-[#e5482b] sm:col-span-2">{error}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
        <p className="text-[13px] text-[#8a93a3]">We reply within one business day.</p>
        <button type="submit" disabled={busy} className="ag-btn ag-btn-primary">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Send message <ArrowRight className="ag-arrow h-4 w-4" /></>}
        </button>
      </div>
    </form>
  );
}

const SLOTS = ["9:00 AM", "10:00 AM", "11:00 AM", "12:30 PM", "1:30 PM", "2:30 PM", "3:30 PM", "4:30 PM"];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** « AAAA-MM-JJ » d'aujourd'hui sur la côte Ouest. */
function todayPacific() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
}

function ymd(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/** Le calendrier « Book your call » : un jour ouvré, un créneau (heure du Pacifique), puis quelques infos. */
export function Booking({ site, email: supportEmail }: { site: string; email: string }) {
  const today = useMemo(() => todayPacific(), []);
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [day, setDay] = useState("");
  const [slot, setSlot] = useState("");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState({ name: "", email: "", company: "", website: "", budget: "", channels: [] as string[], message: "" });
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const first = new Date(`${month}-01T12:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7;
  const daysIn = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const last = ymd(new Date(Date.parse(`${today}T12:00:00Z`) + 45 * 86_400_000));
  const cells: Array<string | null> = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const shift = (delta: number) => {
    const next = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + delta, 1));
    setMonth(ymd(next).slice(0, 7));
  };
  const bookable = (date: string) => {
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    return date > today && date <= last && weekday !== 0 && weekday !== 6;
  };
  const label = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
  const set = (key: "name" | "email" | "company" | "website" | "budget" | "message") => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [key]: event.target.value });

  if (step === 3) {
    return (
      <Done
        title="Your call is requested"
        text={`${label(day)} at ${slot} (Pacific Time). We'll confirm by email from ${supportEmail} with a video link within one business day.`}
      />
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.05fr]">
      <div>
        <div className="flex items-center justify-between">
          <p className="ag-display text-[20px] font-bold">{first.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" })}</p>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => shift(-1)} disabled={month <= today.slice(0, 7)} className="flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-[#ebe7e2] transition hover:bg-[#fff3ea] disabled:opacity-30" aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => shift(1)} disabled={`${month}-31` >= last} className="flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-[#ebe7e2] transition hover:bg-[#fff3ea] disabled:opacity-30" aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-7 gap-1.5 text-center">
          {WEEK.map((name) => (
            <span key={name} className="pb-2 text-[12px] font-semibold uppercase tracking-wider text-[#8a93a3]">
              {name}
            </span>
          ))}
          {cells.map((date, index) =>
            date ? (
              <button
                key={date}
                type="button"
                disabled={!bookable(date)}
                onClick={() => {
                  setDay(date);
                  setSlot("");
                  setStep(1);
                }}
                className={`relative aspect-square rounded-2xl text-[15px] font-semibold transition-all duration-300 ${
                  day === date
                    ? "ag-grad-bg scale-105 text-white shadow-[0_12px_30px_-12px_rgba(255,91,31,0.9)]"
                    : bookable(date)
                      ? "bg-[#fff3ea] text-[#0b1220] hover:scale-105 hover:bg-[#ffe3cf]"
                      : "text-[#c3c8d0]"
                }`}
              >
                {Number(date.slice(8))}
                {date === today ? <span className="absolute bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#ff5b1f]" /> : null}
              </button>
            ) : (
              <span key={`blank-${index}`} />
            ),
          )}
        </div>
        <p className="mt-5 flex items-center gap-2 text-[13.5px] text-[#5b6474]">
          <Clock className="h-4 w-4 text-[#ff5b1f]" /> 30 minutes · Times shown in Pacific Time (PT)
        </p>
      </div>

      <div className="rounded-[24px] bg-[#fbf8f5] p-5 ring-1 ring-[#ebe7e2] md:p-7">
        {!day ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white ring-1 ring-[#ebe7e2]">
              <Calendar className="h-6 w-6 text-[#ff5b1f]" />
            </span>
            <p className="mt-4 text-[17px] font-semibold">Pick a day to see open times</p>
            <p className="mt-1 text-[14px] text-[#5b6474]">Weekdays, up to six weeks ahead.</p>
          </div>
        ) : step === 1 ? (
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wider text-[#ff5b1f]">Available times</p>
            <p className="ag-display mt-1 text-[22px] font-bold">{label(day)}</p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {SLOTS.map((time) => (
                <button
                  key={time}
                  type="button"
                  onClick={() => setSlot(time)}
                  className={`rounded-2xl px-4 py-3.5 text-[15px] font-semibold transition-all duration-300 ${
                    slot === time ? "bg-[#0a1633] text-white" : "bg-white text-[#0b1220] ring-1 ring-[#ebe7e2] hover:ring-[#ff5b1f]"
                  }`}
                >
                  {time}
                </button>
              ))}
            </div>
            <button type="button" disabled={!slot} onClick={() => setStep(2)} className="ag-btn ag-btn-primary mt-6 w-full disabled:pointer-events-none disabled:opacity-40">
              Continue <ArrowRight className="ag-arrow h-4 w-4" />
            </button>
          </div>
        ) : (
          <form
            className="relative space-y-3.5"
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setError("");
              try {
                await submit(
                  site,
                  "booking",
                  { ...form, channels: form.channels.join(", "), date: day, time: `${slot} PT`, page: window.location.href },
                  trap,
                );
                setStep(3);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Please try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <Trap value={trap} onChange={setTrap} />
            <button type="button" onClick={() => setStep(1)} className="flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-[13.5px] font-semibold ring-1 ring-[#ebe7e2]">
              <Video className="h-4 w-4 text-[#ff5b1f]" /> {label(day)} · {slot} PT
              <span className="text-[#ff5b1f]">Change</span>
            </button>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Full name">
                <input className="ag-input" required value={form.name} onChange={set("name")} autoComplete="name" />
              </Field>
              <Field label="Work email">
                <input className="ag-input" type="email" required value={form.email} onChange={set("email")} autoComplete="email" />
              </Field>
              <Field label="Company">
                <input className="ag-input" value={form.company} onChange={set("company")} autoComplete="organization" />
              </Field>
              <Field label="Website">
                <input className="ag-input" value={form.website} onChange={set("website")} placeholder="brand.com" />
              </Field>
            </div>
            <Field label="Monthly ad budget">
              <select className="ag-input" value={form.budget} onChange={set("budget")}>
                <option value="">Select a range</option>
                {BUDGETS.map((budget) => (
                  <option key={budget}>{budget}</option>
                ))}
              </select>
            </Field>
            <div>
              <span className="mb-1.5 block text-[13.5px] font-semibold">What do you need?</span>
              <div className="flex flex-wrap gap-2">
                {CHANNELS.map((channel) => {
                  const on = form.channels.includes(channel);
                  return (
                    <button
                      key={channel}
                      type="button"
                      onClick={() => setForm({ ...form, channels: on ? form.channels.filter((item) => item !== channel) : [...form.channels, channel] })}
                      className={`rounded-full px-3.5 py-2 text-[13.5px] font-medium transition ${on ? "bg-[#ff5b1f] text-white" : "bg-white ring-1 ring-[#ebe7e2] hover:ring-[#ff5b1f]"}`}
                    >
                      {channel}
                    </button>
                  );
                })}
              </div>
            </div>
            <Field label="Anything we should know?">
              <textarea className="ag-input min-h-[90px] resize-y" value={form.message} onChange={set("message")} />
            </Field>
            {error ? <p className="text-[14px] text-[#e5482b]">{error}</p> : null}
            <button type="submit" disabled={busy} className="ag-btn ag-btn-primary w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Confirm my call <ArrowUpRight className="ag-arrow h-4 w-4" /></>}
            </button>
            <p className="text-center text-[12.5px] text-[#8a93a3]">By booking, you agree to our Privacy Policy. No commitment.</p>
          </form>
        )}
      </div>
    </div>
  );
}
