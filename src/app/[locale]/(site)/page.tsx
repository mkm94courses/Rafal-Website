import Link from "next/link";
import { ArrowRight, Check, Mail, MessageSquareQuote, Phone, Sparkles, Tag } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatIQD, type Locale } from "@/i18n/config";
import { getPublicPlans, getSiteContent, getTestimonials, type PublicPlan } from "@/lib/data/public";
import { Badge, EmptyState, Eyebrow } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { InstagramIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { Logo } from "@/components/ui/logo";
import { Photo } from "@/components/ui/photo";
import { CountUp } from "@/components/motion/count-up";
import { PHOTOS } from "@/lib/photos";
import { cn } from "@/lib/cn";

export default async function HomePage() {
  const { locale, t } = await getI18n();
  const L = t.landing;
  const [content, plans, testimonials] = await Promise.all([getSiteContent(), getPublicPlans(), getTestimonials()]);
  const c = (key: string, fallback: string) => content[key]?.[locale] || fallback;
  const regular = plans.filter((p) => !p.isOffer);
  const offers = plans.filter((p) => p.isOffer);
  const whatsapp = c("whatsapp", process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "");
  const phone = c("phone", "");
  // Hero numbers come from Settings → site content; nothing is shown until the admin fills them in.
  const stats = L.stats.map((s) => ({ ...s, value: c(s.key, "") })).filter((s) => s.value);
  // Photos: admin override (Settings → site content) or the default women's-training set
  const heroSrc = content.hero_photo?.en || PHOTOS.hero.src;
  const coachSrc = content.coach_photo?.en || PHOTOS.coach.src;
  const alt = (p: { ar: string; en: string }) => (locale === "ar" ? p.ar : p.en);

  return (
    <main>
      {/* ───────── Hero ───────── */}
      <section id="home" className="container-site grid gap-10 pb-16 pt-10 md:pb-24 md:pt-16 lg:grid-cols-12 lg:items-end">
        <div className="intro lg:col-span-7">
          <Eyebrow>{L.heroEyebrow}</Eyebrow>
          <h1 className="mt-5 text-[56px] font-extrabold leading-[0.95] text-steel sm:text-[72px] lg:text-[96px]">{L.heroTitle}</h1>
          <p className="mt-6 max-w-(--container-text) text-[19px] text-ink-muted">{c("hero_sub", L.heroSub)}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#plans" className={buttonClass("primary", "lg")}>
              {L.subscribeNow}
              <Nudge />
            </a>
            <Link href={`/${locale}/login`} className={buttonClass("secondary", "lg")}>
              {t.common.login}
            </Link>
          </div>
          {stats.length > 0 && (
            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-ink pt-5">
              {stats.map((s) => (
                <div key={s.key}>
                  <dt className="metric text-[28px] leading-none text-ink sm:text-[36px]" dir="ltr">
                    <CountUp value={s.value} />
                    {s.unit && <span className="ms-1 text-[13px] text-ink-muted">{s.unit}</span>}
                  </dt>
                  <dd className="mt-2 text-[13px] text-ink-muted">{s.l}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <Photo
          src={heroSrc}
          alt={alt(PHOTOS.hero)}
          preload
          intro
          sizes="(min-width: 1024px) 480px, 100vw"
          className="aspect-[4/5] max-h-[70dvh] w-full lg:col-span-5 lg:max-h-none"
        />
      </section>

      {/* ───────── 01 Coach ───────── */}
      <Section id="coach" index="01" eyebrow={L.coachEyebrow} title={L.coachTitle}>
        <div className="grid gap-8 md:grid-cols-12">
          <Photo
            src={coachSrc}
            alt={alt(PHOTOS.coach)}
            zoom
            sizes="(min-width: 768px) 460px, 100vw"
            className="aspect-[4/3] md:col-span-5 md:aspect-square"
          />
          <div data-reveal className="md:col-span-7">
            <p className="max-w-(--container-text) text-[19px]">{c("coach_bio", L.coachBio)}</p>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {L.coachPoints.map((p, i) => (
                <li key={p} data-reveal style={{ "--d": `${120 + i * 70}ms` } as React.CSSProperties} className="flex items-center gap-3 py-4">
                  <Check className="size-5 shrink-0 text-accent" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* ───────── Inside the gym: swipeable strip ───────── */}
      <section aria-label={L.galleryLabel} className="pb-16 md:pb-24">
        <ul className="no-scrollbar container-site flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible">
          {PHOTOS.strip.map((p, i) => (
            <li key={p.src} data-reveal style={{ "--d": `${i * 90}ms` } as React.CSSProperties} className="w-[72%] shrink-0 snap-start sm:w-[45%] md:w-auto">
              <figure className="group">
                <Photo src={p.src} alt={alt(p)} zoom sizes="(min-width: 768px) 280px, 72vw" className="aspect-[3/4]" />
                <figcaption className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-[12px] text-ink-muted" dir="ltr">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="text-[15px]">{alt(p)}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>

      {/* ───────── 02 Results (sunken band) ───────── */}
      <div className="bg-surface-sunken">
        <Section id="results" index="02" eyebrow={L.resultsEyebrow} title={L.resultsTitle}>
          {testimonials.length === 0 ? (
            <EmptyState icon={MessageSquareQuote} title={L.resultsEmpty} />
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {testimonials.map((r, i) => (
                <figure key={r.id} data-reveal style={{ "--d": `${i * 90}ms` } as React.CSSProperties} className="card lift flex flex-col p-6">
                  {r.beforeKg && r.afterKg ? (
                    <p className="metric text-[44px] leading-none" dir="ltr">
                      {r.afterKg - r.beforeKg > 0 ? "+" : "−"}
                      {Math.abs(r.afterKg - r.beforeKg).toFixed(1)}
                      <span className="ms-1 text-[15px] text-ink-muted">{t.common.kg}</span>
                    </p>
                  ) : null}
                  {r.weeks ? (
                    <Badge className="mt-2">
                      {r.weeks} {locale === "ar" ? "أسبوع" : "weeks"}
                    </Badge>
                  ) : null}
                  <blockquote className="mt-4 flex-1 text-[17px]">“{locale === "ar" ? r.textAr : r.textEn}”</blockquote>
                  <figcaption className="mt-6 border-t border-line pt-4 text-[15px] font-semibold">{r.name}</figcaption>
                </figure>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* ───────── 03 Plans ───────── */}
      <Section id="plans" index="03" eyebrow={L.plansEyebrow} title={L.plansTitle}>
        {regular.length === 0 ? (
          <EmptyState icon={Tag} title={L.plansEmpty} />
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {regular.map((p, i) => (
              <PlanCard key={p.id} index={i} plan={p} locale={locale} featured={regular.length > 1 && i === 1} cta={L.choosePlan} perMonth={t.common.perMonth} />
            ))}
          </div>
        )}
      </Section>

      {/* ───────── 04 Offers ───────── */}
      <Section id="offers" index="04" eyebrow={L.offersEyebrow} title={L.offersTitle}>
        {offers.length === 0 ? (
          <EmptyState icon={Sparkles} title={L.offersEmpty} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {offers.map((p, i) => (
              <PlanCard key={p.id} index={i} plan={p} locale={locale} cta={L.subscribeNow} perMonth={t.common.perMonth} offer />
            ))}
          </div>
        )}
      </Section>

      {/* ───────── 05 Contact ───────── */}
      <Section id="contact" index="05" eyebrow={L.contactEyebrow} title={L.contactTitle}>
        <div data-reveal className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
          <ContactTile href={whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g, "")}` : undefined} icon={<WhatsAppIcon />} label={t.common.whatsapp} value={whatsapp || "—"} />
          <ContactTile href={phone ? `tel:${phone}` : undefined} icon={<Phone className="size-5" />} label={L.phone} value={phone || "—"} />
          <ContactTile href={c("email", "") ? `mailto:${c("email", "")}` : undefined} icon={<Mail className="size-5" />} label={L.email} value={c("email", "—")} />
          <ContactTile
            href={c("instagram", "") ? `https://instagram.com/${c("instagram", "").replace("@", "")}` : undefined}
            icon={<InstagramIcon />}
            label={L.instagram}
            value={c("instagram", "—")}
          />
        </div>
      </Section>

      <footer className="border-t border-line pb-28 pt-10 lg:pb-10">
        <div className="container-site flex flex-wrap items-center justify-between gap-4">
          <Logo name={t.brand.name} sub={t.brand.sub} />
          <p className="text-[13px] text-ink-muted">{t.brand.tagline}</p>
          <p className="font-mono text-[12px] text-ink-muted">
            © <Year /> {t.brand.name}
          </p>
        </div>
      </footer>
    </main>
  );
}

function Section({ id, index, eyebrow, title, children }: { id: string; index: string; eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="container-site scroll-mt-20 py-16 md:py-24">
      <header data-reveal className="rule mb-8">
        <Eyebrow index={index}>{eyebrow}</Eyebrow>
        <h2 className="mt-3 text-[32px] md:text-[40px]">{title}</h2>
      </header>
      {children}
    </section>
  );
}

function PlanCard({
  index = 0,
  plan,
  locale,
  featured,
  cta,
  perMonth,
  offer,
}: {
  index?: number;
  plan: PublicPlan;
  locale: Locale;
  featured?: boolean;
  cta: string;
  perMonth: string;
  offer?: boolean;
}) {
  const features = locale === "ar" ? plan.featuresAr : plan.featuresEn;
  return (
    <article data-reveal style={{ "--d": `${index * 90}ms` } as React.CSSProperties} className={cn("card lift flex flex-col p-6", featured && "border-ink")}>
      <div className="flex min-h-5 items-center justify-between gap-2">
        {featured && <Badge tone="ink">{locale === "ar" ? "الأكثر اختياراً" : "Most chosen"}</Badge>}
        {offer && <Badge tone="accent">{locale === "ar" ? "عرض" : "Offer"}</Badge>}
      </div>
      <h3 className="mt-3 text-[24px]">{locale === "ar" ? plan.nameAr : plan.nameEn}</h3>
      {(plan.descAr || plan.descEn) && <p className="mt-2 text-[15px] text-ink-muted">{locale === "ar" ? plan.descAr : plan.descEn}</p>}
      <p className="metric mt-6 text-[36px] leading-none" dir="ltr">
        {formatIQD(plan.price, "en")}
      </p>
      <p className="mt-1 font-mono text-[12px] text-ink-muted">
        {plan.oldPrice ? <s className="me-2">{formatIQD(plan.oldPrice, "en")}</s> : null}
        {perMonth}
      </p>
      <ul className="mt-6 flex-1 divide-y divide-line border-t border-line text-[15px]">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-3 py-3">
            <Check className="mt-0.5 size-5 shrink-0 text-accent" />
            {f}
          </li>
        ))}
      </ul>
      <Link href={`/${locale}/subscribe?plan=${plan.slug}`} className={buttonClass(featured || offer ? "primary" : "secondary", "md", "mt-6 w-full")}>
        {cta}
        <Nudge />
      </Link>
    </article>
  );
}

function ContactTile({ href, icon, label, value }: { href?: string; icon: React.ReactNode; label: string; value: string }) {
  const inner = (
    <>
      <span className="text-ink-muted">{icon}</span>
      <span className="min-w-0 flex-1 lg:mt-4">
        <span className="mono-label block text-ink-muted">{label}</span>
        <span className="mt-1 block truncate font-mono text-[15px]" dir="ltr">
          {value}
        </span>
      </span>
    </>
  );
  const cls =
    "flex min-h-16 items-center gap-4 border-b border-line py-4 transition-colors duration-150 hover:text-accent lg:block lg:border-b-0 lg:border-e lg:py-6 lg:pe-6 lg:ps-6 lg:first:ps-0 lg:last:border-e-0";
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** Arrow that slides forward (in reading direction) when its button is hovered. */
function Nudge() {
  return <ArrowRight className="rtl-flip size-5 transition-[translate] duration-300 ease-[var(--ease-out-soft)] group-hover/btn:translate-x-1 rtl:group-hover/btn:-translate-x-1" />;
}

async function Year() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}
