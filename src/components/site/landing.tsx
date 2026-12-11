import { Fragment } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Dumbbell,
  LayoutDashboard,
  LogIn,
  Mail,
  MessageSquareQuote,
  Phone,
  Quote,
  Salad,
  Snowflake,
  Sparkles,
  Tag,
  Trophy,
  TrendingDown,
} from "lucide-react";
import { fmt, formatNumber, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { activeSeason, type PublicPlan, type PublicTestimonial } from "@/lib/data/public";
import { isShown, type LandingPart } from "@/lib/site-config";
import { valueOf, type ContentMap } from "@/lib/site-editor";
import { Badge, EmptyState, Eyebrow } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { InstagramIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { Logo, LogoMark } from "@/components/ui/logo";
import { Photo } from "@/components/ui/photo";
import { CountUp } from "@/components/motion/count-up";
import { PHOTOS } from "@/lib/photos";
import { PlanPicker } from "@/components/site/plan-picker";
import { AccountSwap } from "@/components/site/account-swap";
import { FestiveLights, SnowCrystal } from "@/components/site/festive";
import { cn } from "@/lib/cn";

type Testimonial = PublicTestimonial;
// Faint backdrops for the plan cards (the modest-wear set)
const PLAN_PHOTOS = [PHOTOS.strip[0].src, PHOTOS.coach.src, PHOTOS.login.src, PHOTOS.strip[3].src];
const d = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

/** Edit-mode markers: the live editor puts a pencil on every [data-edit] and a section chip on every [data-edit-section]. */
type Ed = { f: (key: string) => Record<string, string>; s: (id: string, part?: LandingPart) => Record<string, string> };

export type LandingProps = {
  locale: Locale;
  /** Dictionary with the admin's text already applied (withOverrides) */
  t: Dict;
  content: ContentMap;
  plans: PublicPlan[];
  testimonials: Testimonial[];
  /** Live editor: everything is shown (hidden parts dimmed) and marked for pencils */
  edit?: boolean;
};

/** The public home page. Rendered for visitors (published content) and inside the live editor (drafts). */
export function Landing({ locale, t, content, plans, testimonials, edit = false }: LandingProps) {
  const L = t.landing;
  const ed: Ed = {
    f: (key): Record<string, string> => (edit ? { "data-edit": key } : {}),
    s: (id, part): Record<string, string> =>
      edit ? { "data-edit-section": id, ...(part && !isShown(content, `landing.${part}`) ? { "data-edit-hidden": "" } : {}) } : {},
  };
  /** Visitors only get the parts the admin left on; the editor shows them all. */
  const show = (part: LandingPart) => edit || isShown(content, `landing.${part}`);
  const c = (key: string, fallback = "") => valueOf(content, key, locale, fallback);
  const regular = plans.filter((p) => !p.isOffer);
  const offers = plans.filter((p) => p.isOffer);
  const whatsapp = c("whatsapp", process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "");
  const whatsappHref = whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g, "")}` : undefined;
  const phone = c("phone");
  const email = c("email");
  const instagram = c("instagram");
  // Numbers come from Settings / the editor; nothing is shown until the admin fills them in (the editor shows a dash).
  const stats = L.stats.map((s) => ({ ...s, value: c(s.key) || (edit ? "—" : "") })).filter((s) => s.value);
  // Photos: the admin's own or the default women's-training set
  const heroSrc = c("hero_photo", PHOTOS.hero.src);
  const coachSrc = c("coach_photo", PHOTOS.coach.src);
  const servicesSrc = c("img:services", PHOTOS.strip[0].src);
  const gallery = PHOTOS.strip.map((p, i) => ({ src: c(`img:gallery.${i}`, p.src), caption: content[`cap:gallery.${i}`]?.[locale] || p[locale] }));
  const alt = (p: { ar: string; en: string }) => (locale === "ar" ? p.ar : p.en);
  const heroWords = L.heroTitle.split(" ");
  // Seasonal effects (Settings → Seasons & occasions). Christmas: string lights, ice crystals, a greeting and a Volt hairline
  const season = activeSeason(content);
  const christmas = season === "christmas";
  const nav = (["home", "coach", "results", "plans", "offers", "contact"] as const).filter((s) => s === "home" || show(s));
  // In the editor the page shows what visitors see (the "Log in" button), not the admin's own dashboard link
  const Account = edit ? GuestOnly : AccountSwap;

  return (
    <main>
      {/* ───────── Hero: full-bleed photo, oversized type ───────── */}
      <section id="home" {...ed.s("hero")} className="hero relative -mt-16 flex min-h-[100svh] flex-col overflow-hidden pt-16">
        {/* Phones: full-bleed behind the copy. Desktop: the photo owns the far half and melts into the ground */}
        <div {...ed.f("hero_photo")} className="hero-parallax absolute inset-0 lg:start-auto lg:w-[58%]">
          <Photo
            src={heroSrc}
            alt={alt(PHOTOS.hero)}
            preload
            sizes="(min-width: 1024px) 58vw, 100vw"
            className="absolute inset-0 border-0 bg-transparent"
            imgClassName="hero-photo object-[50%_8%]"
          />
        </div>
        <div className="hero-shade absolute inset-0" aria-hidden />
        {christmas && (
          <>
            <SnowCrystal className="xmas-spin absolute -start-24 top-[14%] size-[380px] text-ink/[0.07] md:size-[520px]" />
            <SnowCrystal className="xmas-spin absolute end-[6%] top-[30%] hidden size-[110px] text-accent/40 lg:block" />
            <FestiveLights className="absolute inset-x-0 top-16" />
          </>
        )}

        <div className="hero-body container-site relative flex flex-1 flex-col justify-end pb-8 pt-24 md:pb-12">
          <div className="max-w-4xl">
            {christmas && (
              <p
                className="hero-in mb-7 inline-flex items-center gap-2.5 rounded-full border border-ink/25 bg-carbon/30 py-1.5 ps-3 pe-4 text-[14px] text-ink backdrop-blur-sm"
                style={d(80)}
              >
                <Snowflake className="size-4 shrink-0 text-accent" aria-hidden />
                <span className="sr-only">{L.greetings.label}: </span>
                <span {...ed.f("t:landing.greetings.christmas")}>{L.greetings.christmas}</span>
              </p>
            )}
            <p {...ed.f("t:landing.heroEyebrow")} className="hero-in mono-label flex items-center gap-3 text-ink" style={d(150)}>
              <span className={cn("h-px w-10", christmas ? "bg-volt" : "bg-ink")} aria-hidden />
              {L.heroEyebrow}
            </p>
            <h1 {...ed.f("t:landing.heroTitle")} className="hero-title mt-6">
              {heroWords.map((w, i) => (
                <Fragment key={i}>
                  <span className="hero-mask">
                    <span className="hero-word" style={d(220 + i * 110)}>
                      {w}
                    </span>
                  </span>
                  {i < heroWords.length - 1 && " "}
                </Fragment>
              ))}
            </h1>
            <p {...ed.f("t:landing.heroSub")} className="hero-in mt-6 max-w-xl text-[18px] text-ink/80 md:text-[20px]" style={d(520)}>
              {L.heroSub}
            </p>
            <div className="hero-in mt-9 flex flex-col gap-3 sm:flex-row" style={d(640)}>
              <a href="#plans" {...ed.f("t:landing.subscribeNow")} className={buttonClass("primary", "lg")}>
                {L.subscribeNow}
                <Nudge />
              </a>
              <Account
                guest={
                  <Link href={`/${locale}/login`} {...ed.f("t:common.login")} className={buttonClass("secondary", "lg", "border-ink/40 bg-carbon/30 backdrop-blur-sm")}>
                    <LogIn className="rtl-flip size-5" />
                    {t.common.login}
                  </Link>
                }
                member={(href) => (
                  <Link href={href} className={buttonClass("secondary", "lg", "border-ink/40 bg-carbon/30 backdrop-blur-sm")}>
                    <LayoutDashboard className="size-5" />
                    {t.nav.dashboard}
                  </Link>
                )}
              />
            </div>
          </div>

          {show("pillars") && (
            <div {...ed.s("pillars", "pillars")} className="hero-in mt-14 grid gap-x-8 gap-y-5 border-t border-ink/25 pt-6 sm:grid-cols-3 md:mt-20" style={d(780)}>
              {L.pillars.map((p, i) => (
                <div key={i} className="flex gap-4">
                  <span className="font-mono text-[12px] text-accent" dir="ltr">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p {...ed.f(`t:landing.pillars.${i}.t`)} className="text-[16px] font-bold">{p.t}</p>
                    <p {...ed.f(`t:landing.pillars.${i}.d`)} className="mt-1 text-[14px] text-ink/65">{p.d}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <a href="#coach" className="hero-scroll hero-in absolute bottom-8 end-8 hidden items-center gap-3 lg:flex" style={d(900)} aria-label={L.scroll}>
          <span {...ed.f("t:landing.scroll")} className="mono-label text-ink/70">{L.scroll}</span>
          <span className="hero-scroll-line" aria-hidden />
        </a>
      </section>

      {/* ───────── Marquee ───────── */}
      {show("marquee") && <Marquee words={L.marquee} ed={ed} />}

      {/* ───────── 01 Coach ───────── */}
      {(show("coach") || show("services")) && (
      <section id="coach" className="container-site scroll-mt-20 py-20 md:py-32">
        {show("coach") && (
        <div {...ed.s("coach", "coach")} className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="relative lg:col-span-5">
            <div {...ed.f("coach_photo")} data-reveal="clip" suppressHydrationWarning className="lg:sticky lg:top-24">
              <Photo src={coachSrc} alt={alt(PHOTOS.coach)} zoom sizes="(min-width: 1024px) 460px, 100vw" className="aspect-[4/5] w-full" />
              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 rounded-sm border border-ink/15 bg-carbon/70 px-4 py-3 backdrop-blur-md">
                <div>
                  <p className="mono-label text-ink/60">{L.coachEyebrow}</p>
                  <p className="mt-1 text-[18px] font-bold">{L.coachTitle}</p>
                </div>
                <LogoMark className="h-5" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <SectionHead index="01" eyebrow={L.coachEyebrow} title={L.coachTitle} ed={ed} keys={["t:landing.coachEyebrow", "t:landing.coachTitle"]} />
            <p {...ed.f("t:landing.coachBio")} data-reveal suppressHydrationWarning className="max-w-2xl text-[19px] leading-relaxed text-ink-muted md:text-[21px]" style={d(80)}>
              {L.coachBio}
            </p>

            <blockquote data-reveal suppressHydrationWarning className="relative mt-12" style={d(160)}>
              <Quote className="absolute -top-1 start-0 size-7 -translate-y-full text-line-strong" aria-hidden />
              <p {...ed.f("t:brand.tagline")} className="pt-4 text-[26px] font-bold leading-snug md:text-[34px]">{t.brand.tagline}</p>
              <footer className="mono-label mt-4 text-ink-muted">— {L.coachTitle}</footer>
            </blockquote>

            <div className="mt-12">
              <p {...ed.f("t:landing.credentialsLabel")} className="mono-label mb-3 text-ink-muted">{L.credentialsLabel}</p>
              <ol {...ed.f("t:landing.coachPoints")} className="divide-y divide-line border-y border-line">
                {L.coachPoints.map((p, i) => (
                  <li key={i} data-reveal suppressHydrationWarning style={d(120 + i * 80)} className="group flex items-center gap-5 py-5">
                    <span className="font-mono text-[13px] text-ink-muted transition-colors duration-200 group-hover:text-accent" dir="ltr">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-1 text-[18px] md:text-[20px]">{p}</span>
                    <ArrowRight className="rtl-flip size-5 text-ink-muted opacity-0 transition-[opacity,translate] duration-300 group-hover:translate-x-1 group-hover:opacity-100 rtl:group-hover:-translate-x-1" />
                  </li>
                ))}
              </ol>
            </div>

            {show("stats") && stats.length > 0 && (
              <dl {...ed.s("stats", "stats")} className="mt-12 grid grid-cols-3 gap-4">
                {stats.map((s, i) => (
                  <div key={s.key} data-reveal suppressHydrationWarning style={d(i * 90)} className="border-t border-ink pt-4">
                    <dt {...ed.f(s.key)} className="metric text-[32px] leading-none sm:text-[44px]" dir="ltr">
                      <CountUp value={s.value} />
                      {s.unit && <span className="ms-1 text-[13px] text-ink-muted">{s.unit}</span>}
                    </dt>
                    <dd {...ed.f(`t:landing.stats.${i}.l`)} className="mt-2 text-[13px] text-ink-muted">{s.l}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
        )}

        {/* What you get: the trainee dashboard, as a bento */}
        {show("services") && (
        <div {...ed.s("services", "services")} className={show("coach") ? "mt-24 md:mt-36" : undefined}>
          <div className="mb-10 grid gap-4 md:grid-cols-12 md:items-end">
            <div data-reveal suppressHydrationWarning className="md:col-span-7">
              <span {...ed.f("t:landing.servicesEyebrow")} className="inline-block">
                <Eyebrow>{L.servicesEyebrow}</Eyebrow>
              </span>
              <h2 {...ed.f("t:landing.servicesTitle")} className="mt-3 text-[34px] md:text-[48px]">{L.servicesTitle}</h2>
            </div>
            <p {...ed.f("t:landing.servicesSub")} data-reveal suppressHydrationWarning style={d(100)} className="text-[16px] text-ink-muted md:col-span-5 md:text-end">
              {L.servicesSub}
            </p>
          </div>
          <Services t={t} photo={servicesSrc} photoAlt={alt(PHOTOS.strip[0])} ed={ed} />
        </div>
        )}
      </section>
      )}

      {/* ───────── Inside the gym ───────── */}
      {show("gallery") && (
      <section aria-label={L.galleryLabel} {...ed.s("gallery", "gallery")} className="overflow-hidden pb-20 md:pb-32">
        <div className="container-site mb-8 flex items-center gap-4">
          <span {...ed.f("t:landing.galleryLabel")}>
            <Eyebrow>{L.galleryLabel}</Eyebrow>
          </span>
          <span className="h-px flex-1 bg-line" aria-hidden />
        </div>
        <ul className="no-scrollbar container-site flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible">
          {gallery.map((p, i) => (
            <li key={i} className={cn("w-[72%] shrink-0 snap-start sm:w-[45%] md:w-auto", i % 2 === 1 && "md:mt-16")}>
              <figure>
                <div {...ed.f(`img:gallery.${i}`)} data-reveal="clip" suppressHydrationWarning style={d(i * 110)}>
                  <Photo src={p.src} alt={p.caption} zoom sizes="(min-width: 768px) 280px, 72vw" className="aspect-[3/4]" />
                </div>
                <figcaption className="mt-3 flex items-baseline gap-3 border-t border-line pt-3">
                  <span className="font-mono text-[12px] text-ink-muted" dir="ltr">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span {...ed.f(`cap:gallery.${i}`)} className="text-[15px]">{p.caption}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>
      )}

      {/* ───────── 02 Results ───────── */}
      {show("results") && (
      <div {...ed.s("results", "results")} className="border-y border-line bg-surface-sunken">
        <section id="results" className="container-site scroll-mt-20 py-20 md:py-32">
          <SectionHead index="02" eyebrow={L.resultsEyebrow} title={L.resultsTitle} ed={ed} keys={["t:landing.resultsEyebrow", "t:landing.resultsTitle"]} />
          {testimonials.length === 0 ? (
            <div {...ed.f("t:landing.resultsEmpty")}>
              <EmptyState icon={MessageSquareQuote} title={L.resultsEmpty} />
            </div>
          ) : (
            <Stories items={testimonials} locale={locale} t={t} />
          )}
        </section>
      </div>
      )}

      {/* ───────── 03 Plans + how to join ───────── */}
      {(show("plans") || show("steps")) && (
      <section id="plans" className="container-site scroll-mt-20 py-20 md:py-32">
        {show("plans") && (
        <div {...ed.s("plans", "plans")}>
        <SectionHead index="03" eyebrow={L.plansEyebrow} title={L.plansTitle} ed={ed} keys={["t:landing.plansEyebrow", "t:landing.plansTitle"]} />
        {regular.length === 0 ? (
          <div {...ed.f("t:landing.plansEmpty")}>
            <EmptyState icon={Tag} title={L.plansEmpty} />
          </div>
        ) : (
          <PlanPicker
            locale={locale}
            popularId={regular.length > 2 ? regular[1].id : null}
            labels={{ choose: L.choosePlan, mostChosen: L.mostChosen, selected: L.selected, perMonth: t.common.perMonth, perDays: L.perDays }}
            plans={regular.map((p, i) => ({
              id: p.id,
              slug: p.slug,
              kind: t.planKinds[p.kind],
              name: locale === "ar" ? p.nameAr : p.nameEn,
              desc: locale === "ar" ? p.descAr : p.descEn,
              features: locale === "ar" ? p.featuresAr : p.featuresEn,
              price: p.price,
              oldPrice: p.oldPrice,
              durationDays: p.durationDays,
              photo: PLAN_PHOTOS[i % PLAN_PHOTOS.length],
            }))}
          />
        )}

        </div>
        )}

        {show("steps") && (
        <div {...ed.s("steps", "steps")} className={show("plans") ? "mt-20 md:mt-28" : undefined}>
          <div data-reveal suppressHydrationWarning className="mb-10">
            <span {...ed.f("t:landing.stepsEyebrow")} className="inline-block">
              <Eyebrow>{L.stepsEyebrow}</Eyebrow>
            </span>
            <h3 {...ed.f("t:landing.stepsTitle")} className="mt-3 text-[28px] md:text-[36px]">{L.stepsTitle}</h3>
          </div>
          <ol data-reveal suppressHydrationWarning className="steps grid gap-8 md:grid-cols-4 md:gap-6">
            {L.steps.map((s, i) => (
              <li key={i} className="relative">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-sm border border-line-strong bg-surface font-mono text-[14px]" dir="ltr">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="step-line h-px flex-1 bg-line-strong" style={d(200 + i * 160)} aria-hidden />
                </div>
                <p {...ed.f(`t:landing.steps.${i}.t`)} className="mt-5 text-[18px] font-bold">{s.t}</p>
                <p {...ed.f(`t:landing.steps.${i}.d`)} className="mt-2 text-[15px] text-ink-muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
        )}
      </section>
      )}

      {/* ───────── 04 Offers ───────── */}
      {show("offers") && (
      <section id="offers" {...ed.s("offers", "offers")} className="container-site scroll-mt-20 pb-20 md:pb-32">
        <SectionHead index="04" eyebrow={L.offersEyebrow} title={L.offersTitle} ed={ed} keys={["t:landing.offersEyebrow", "t:landing.offersTitle"]} />
        {offers.length === 0 ? (
          <div {...ed.f("t:landing.offersEmpty")}>
            <EmptyState icon={Sparkles} title={L.offersEmpty} />
          </div>
        ) : (
          <div className="grid gap-4">
            {offers.map((p, i) => (
              <OfferBanner key={p.id} index={i} plan={p} locale={locale} t={t} />
            ))}
          </div>
        )}
      </section>
      )}

      {/* ───────── 05 Contact ───────── */}
      {show("contact") && (
      <section id="contact" {...ed.s("contact", "contact")} className="container-site scroll-mt-20 pb-20 md:pb-32">
        <div data-reveal suppressHydrationWarning className="relative overflow-hidden rounded-md border border-line bg-surface-raised px-6 py-14 md:px-14 md:py-20">
          <div className="grid-lines absolute inset-0" aria-hidden />
          <LogoMark tone="ink" className="pointer-events-none absolute -bottom-6 end-[-2%] h-[60%] text-ink opacity-[0.04]" />
          <div className="relative max-w-3xl">
            <span {...ed.f("t:landing.contactEyebrow")} className="inline-block">
              <Eyebrow index="05">{L.contactEyebrow}</Eyebrow>
            </span>
            <h2 {...ed.f("t:landing.contactTitle")} className="mt-5 text-[40px] leading-[1.05] md:text-[64px]">{L.contactTitle}</h2>
            <p {...ed.f("t:landing.ctaSub")} className="mt-5 max-w-xl text-[18px] text-ink-muted">{L.ctaSub}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              {whatsappHref && (
                <a href={whatsappHref} target="_blank" rel="noreferrer" {...ed.f("t:common.whatsapp")} className={buttonClass("primary", "lg", "btn-whatsapp")}>
                  <WhatsAppIcon />
                  {t.common.whatsapp}
                </a>
              )}
              <a href="#plans" {...ed.f("t:landing.browsePlans")} className={buttonClass("secondary", "lg")}>
                {L.browsePlans}
                <Nudge />
              </a>
            </div>
          </div>
        </div>

        {/* Only channels the admin has filled in (Settings → site content) */}
        {(() => {
          const tiles = [
            { href: whatsappHref, icon: <WhatsAppIcon />, label: t.common.whatsapp, value: whatsapp, brand: "whatsapp" as const, editKey: "whatsapp" },
            { href: phone ? `tel:${phone}` : undefined, icon: <Phone className="size-5" />, label: L.phone, value: phone, editKey: "phone" },
            { href: email ? `mailto:${email}` : undefined, icon: <Mail className="size-5" />, label: L.email, value: email, editKey: "email" },
            { href: instagram ? `https://instagram.com/${instagram.replace("@", "")}` : undefined, icon: <InstagramIcon />, label: L.instagram, value: instagram, brand: "instagram" as const, editKey: "instagram" },
          ]
            .map((x) => (edit && !x.value ? { ...x, value: "—", href: undefined } : x))
            .filter((x) => x.value);
          return tiles.length ? (
            <div className={cn("mt-4 grid gap-4 sm:grid-cols-2", tiles.length >= 3 && "lg:grid-cols-4", tiles.length === 1 && "sm:grid-cols-1")}>
              {tiles.map((x, i) => (
                <ContactTile key={x.editKey} i={i} {...x} edit={ed.f(x.editKey)} />
              ))}
            </div>
          ) : null;
        })()}
      </section>
      )}

      {/* ───────── Footer ───────── */}
      <footer {...ed.s("footer")} className="relative overflow-hidden border-t border-line pb-28 pt-16 lg:pb-12">
        <div className="container-site relative grid gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <Logo name={t.brand.name} sub={t.brand.sub} />
            <p className="mt-5 max-w-sm text-[15px] text-ink-muted">{t.brand.tagline}</p>
          </div>
          <nav className="md:col-span-3" aria-label={L.sections}>
            <p {...ed.f("t:landing.sections")} className="mono-label mb-4 text-ink-muted">{L.sections}</p>
            <ul className="grid gap-2 text-[15px]">
              {nav.map((s) => (
                <li key={s}>
                  <a href={`#${s}`} className="inline-flex min-h-8 items-center text-ink-muted transition-colors hover:text-ink">
                    {t.nav[s]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="md:col-span-3">
            <p className="mono-label mb-4 text-ink-muted">{L.contactEyebrow}</p>
            <div className="grid gap-2">
              {whatsappHref && (
                <a href={whatsappHref} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-2 text-[15px] text-ink-muted transition-colors hover:text-[#25d366]">
                  <WhatsAppIcon /> {t.common.whatsapp}
                </a>
              )}
              {instagram && (
                <a href={`https://instagram.com/${instagram.replace("@", "")}`} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-2 text-[15px] text-ink-muted transition-colors hover:text-[#e1306c]">
                  <InstagramIcon /> {L.instagram}
                </a>
              )}
              <Account
                guest={
                  <Link href={`/${locale}/login`} className="inline-flex min-h-8 items-center gap-2 text-[15px] text-ink-muted hover:text-ink">
                    <ArrowUpRight className="rtl-flip size-5" /> {t.common.login}
                  </Link>
                }
                member={(href) => (
                  <Link href={href} className="inline-flex min-h-8 items-center gap-2 text-[15px] text-ink-muted hover:text-ink">
                    <ArrowUpRight className="rtl-flip size-5" /> {t.nav.dashboard}
                  </Link>
                )}
              />
            </div>
          </div>
        </div>
        <p aria-hidden className="footer-word container-site">
          {t.brand.short}
        </p>
        <div className="container-site relative flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          <p className="font-mono text-[12px] text-ink-muted">
            © <Year /> {t.brand.name}
          </p>
          <p {...ed.f("t:landing.footer")} className="font-mono text-[12px] text-ink-muted">{L.footer}</p>
        </div>
      </footer>
    </main>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

function SectionHead({ index, eyebrow, title, ed, keys }: { index: string; eyebrow: string; title: string; ed: Ed; keys: [string, string] }) {
  return (
    <header data-reveal suppressHydrationWarning className="mb-10 md:mb-14">
      <div className="flex items-center gap-4">
        <span {...ed.f(keys[0])}>
          <Eyebrow index={index}>{eyebrow}</Eyebrow>
        </span>
        <span className="h-px flex-1 bg-line" aria-hidden />
      </div>
      <h2 {...ed.f(keys[1])} className="mt-5 max-w-3xl text-[36px] leading-[1.05] md:text-[56px]">{title}</h2>
    </header>
  );
}

function Marquee({ words, ed }: { words: string[]; ed: Ed }) {
  const group = (hidden?: boolean) => (
    <ul className="marquee-group" aria-hidden={hidden}>
      {words.map((w, i) => (
        <li key={i} className="flex items-center gap-[inherit]">
          <span className={cn("marquee-word", i % 2 === 1 && "marquee-outline")}>{w}</span>
          <LogoMark tone="ink" className="h-5 shrink-0 text-line-strong md:h-7" />
        </li>
      ))}
    </ul>
  );
  return (
    <div {...ed.s("marquee", "marquee")} {...ed.f("t:landing.marquee")} className="marquee border-b border-line py-7 md:py-10">
      <div className="marquee-track">
        {group()}
        {group(true)}
      </div>
    </div>
  );
}

function Services({ t, photo, photoAlt, ed }: { t: Dict; photo: string; photoAlt: string; ed: Ed }) {
  const [train, diet, weight, challenge] = t.landing.services;
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 lg:grid-rows-[auto_auto]">
      {/* Training: photo card, double size */}
      <article {...ed.f("img:services")} data-reveal suppressHydrationWarning className="service group relative flex min-h-[420px] flex-col justify-end overflow-hidden rounded-md border border-line md:col-span-2 lg:row-span-2 lg:min-h-[560px]">
        <Photo src={photo} alt={photoAlt} zoom sizes="(min-width: 1024px) 600px, 100vw" className="absolute inset-0 border-0" />
        <div className="absolute inset-0 bg-linear-to-t from-carbon via-carbon/55 to-carbon/5" aria-hidden />
        <div className="relative p-6 md:p-8">
          <ServiceIcon icon={Dumbbell} index="01" />
          <h3 {...ed.f("t:landing.services.0.t")} className="mt-5 text-[28px] md:text-[34px]">{train.t}</h3>
          <p {...ed.f("t:landing.services.0.d")} className="mt-3 max-w-md text-[16px] text-ink/75">{train.d}</p>
          <div {...ed.f("t:landing.trainingTags")} className="mt-6 flex flex-wrap gap-2">
            {t.landing.trainingTags.map((x, i) => (
              <span key={i} className="mono-label rounded-sm border border-ink/25 bg-carbon/40 px-3 py-2 text-ink/85 backdrop-blur-sm">
                {x}
              </span>
            ))}
          </div>
        </div>
      </article>

      {/* Nutrition: three meal rows */}
      <article data-reveal suppressHydrationWarning style={d(90)} className="service card flex flex-col p-6">
        <ServiceIcon icon={Salad} index="02" />
        <div className="my-7 grid gap-2.5" aria-hidden>
          {[78, 56, 92].map((w, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="size-2 rounded-full border border-line-strong" />
              <span className="meter h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                <span className="block h-full rounded-full bg-ink/80" style={{ width: `${w}%`, ...d(300 + i * 120) }} />
              </span>
            </div>
          ))}
        </div>
        <h3 {...ed.f("t:landing.services.1.t")} className="mt-auto text-[22px]">{diet.t}</h3>
        <p {...ed.f("t:landing.services.1.d")} className="mt-2 text-[15px] text-ink-muted">{diet.d}</p>
      </article>

      {/* Weight log: a line that draws itself */}
      <article data-reveal suppressHydrationWarning style={d(180)} className="service card flex flex-col p-6">
        <ServiceIcon icon={TrendingDown} index="03" />
        <svg viewBox="0 0 240 80" className="my-6 h-20 w-full" aria-hidden>
          {[20, 40, 60].map((y) => (
            <line key={y} x1="0" x2="240" y1={y} y2={y} stroke="var(--line)" strokeWidth="1" />
          ))}
          <path
            className="draw"
            pathLength={1}
            d="M2 14 C 30 16, 42 26, 66 28 S 108 40, 132 42 S 180 54, 198 58 S 228 64, 238 66"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="238" cy="66" r="3.5" className="draw-dot" fill="var(--ink)" />
        </svg>
        <h3 {...ed.f("t:landing.services.2.t")} className="mt-auto text-[22px]">{weight.t}</h3>
        <p {...ed.f("t:landing.services.2.d")} className="mt-2 text-[15px] text-ink-muted">{weight.d}</p>
      </article>

      {/* Challenges: a streak of days */}
      <article data-reveal suppressHydrationWarning style={d(270)} className="service card flex flex-col p-6 md:col-span-2 md:flex-row md:items-end md:gap-8">
        <div className="md:flex-1">
          <ServiceIcon icon={Trophy} index="04" />
          <h3 {...ed.f("t:landing.services.3.t")} className="mt-6 text-[22px]">{challenge.t}</h3>
          <p {...ed.f("t:landing.services.3.d")} className="mt-2 text-[15px] text-ink-muted">{challenge.d}</p>
        </div>
        <div className="streak mt-6 grid grid-cols-7 gap-1.5 md:mt-0 md:w-56" aria-hidden>
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className={cn("aspect-square rounded-[3px] border", i < 10 ? "border-ink/70 bg-ink/80" : "border-line-strong")} style={d(250 + i * 45)} />
          ))}
        </div>
      </article>
    </div>
  );
}

function ServiceIcon({ icon: Icon, index }: { icon: React.ComponentType<{ className?: string }>; index: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="grid size-11 place-items-center rounded-sm border border-ink/20 bg-carbon/30 text-ink transition-colors duration-300 group-hover:border-ink/40">
        <Icon className="size-5" />
      </span>
      <span className="font-mono text-[12px] text-ink-muted" dir="ltr">
        {index}
      </span>
    </div>
  );
}

function Stories({ items, locale, t }: { items: Testimonial[]; locale: Locale; t: Dict }) {
  // 3 or 4 per row on desktop, whichever leaves the fullest last row (4 stories → one row of 4)
  const fill = (c: number) => (items.length % c === 0 ? 1 : (items.length % c) / c);
  const four = items.length >= 4 && fill(4) > fill(3);
  return (
    <ul
      className={cn(
        "no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 md:mx-0 md:grid md:auto-rows-fr md:grid-cols-2 md:overflow-visible md:px-0 md:pb-0",
        four ? "lg:grid-cols-4" : "lg:grid-cols-3",
      )}
    >
      {items.map((r, i) => (
        <li key={r.id} className="w-[86%] shrink-0 snap-start sm:w-[60%] md:w-auto">
          <StoryCard r={r} index={i} text={locale === "ar" ? r.textAr : r.textEn} t={t} locale={locale} />
        </li>
      ))}
    </ul>
  );
}

/** Every story gets the same card: who, how much, over how long, in their words. */
function StoryCard({ r, index, text, t, locale }: { r: Testimonial; index: number; text: string; t: Dict; locale: Locale }) {
  const hasKg = r.beforeKg != null && r.afterKg != null;
  const diff = hasKg ? r.afterKg! - r.beforeKg! : 0;
  return (
    <figure data-reveal suppressHydrationWarning style={d((index % 3) * 90)} className="story group flex h-full flex-col rounded-md border border-line bg-surface p-6 md:p-7">
      <figcaption className="flex items-center justify-between gap-4">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border border-line-strong bg-surface-raised text-[16px] font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.imageUrl ? <img src={r.imageUrl} alt="" className="size-full object-cover" /> : r.name.trim().charAt(0)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[16px] font-semibold">{r.name}</span>
            {r.weeks ? (
              <span className="mono-label mt-0.5 flex items-center gap-1.5 text-ink-muted">
                <CalendarCheck className="size-3.5" />
                {formatNumber(r.weeks, locale)} {t.landing.weeks}
              </span>
            ) : null}
          </span>
        </span>
        <span className="font-mono text-[12px] text-ink-muted" dir="ltr">
          {String(index + 1).padStart(2, "0")}
        </span>
      </figcaption>

      {hasKg && (
        <div className="mt-8" dir="ltr">
          <p className="metric text-[52px] leading-none transition-colors duration-300 group-hover:text-accent">
            {diff > 0 ? "+" : "−"}
            {Math.abs(diff).toFixed(1)}
            <span className="ms-1.5 text-[15px] text-ink-muted">{t.common.kg}</span>
          </p>
          <div className="story-track mt-6" aria-hidden>
            <span className="story-fill" style={d(250 + (index % 3) * 90)} />
          </div>
          <div className="mt-3 flex justify-between font-mono text-[12px] text-ink-muted">
            <span dir={locale === "ar" ? "rtl" : "ltr"}>
              {t.landing.before} · <span className="text-ink">{r.beforeKg}</span>
            </span>
            <span dir={locale === "ar" ? "rtl" : "ltr"}>
              {t.landing.after} · <span className="text-ink">{r.afterKg}</span>
            </span>
          </div>
        </div>
      )}

      <blockquote className="mt-7 flex flex-1 gap-3 border-t border-line pt-6 text-[16px] leading-relaxed text-ink/85">
        <Quote className="mt-1 size-4 shrink-0 text-line-strong" aria-hidden />
        <span>{text}</span>
      </blockquote>
    </figure>
  );
}

function Price({ plan, locale, t, className }: { plan: PublicPlan; locale: Locale; t: Dict; className?: string }) {
  return (
    <p className={cn("flex items-baseline gap-2", className)} dir="ltr">
      <span className="metric leading-none">{formatNumber(plan.price, "en")}</span>
      <span className="font-mono text-[13px] opacity-60">IQD</span>
      <span className="font-mono text-[13px] opacity-60" dir={locale === "ar" ? "rtl" : "ltr"}>
        {plan.durationDays === 30 ? t.common.perMonth : fmt(t.landing.perDays, { n: plan.durationDays })}
      </span>
    </p>
  );
}

function OfferBanner({ index, plan, locale, t }: { index: number; plan: PublicPlan; locale: Locale; t: Dict }) {
  const features = locale === "ar" ? plan.featuresAr : plan.featuresEn;
  const desc = locale === "ar" ? plan.descAr : plan.descEn;
  const saving = plan.oldPrice && plan.oldPrice > plan.price ? plan.oldPrice - plan.price : 0;
  return (
    <article
      data-reveal suppressHydrationWarning
      style={d(index * 100)}
      className="offer group relative grid gap-10 overflow-hidden rounded-md border border-line bg-surface-raised p-7 md:grid-cols-[1fr_auto] md:items-end md:p-12"
    >
      <div className="offer-stripes absolute inset-0" aria-hidden />
      <LogoMark tone="ink" className="pointer-events-none absolute -top-8 end-[-4%] h-[130%] text-ink opacity-[0.035] transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:-translate-y-2" />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent" className="rounded-sm border border-accent/40 px-2 py-1">
            <Sparkles className="size-3.5" />
            {t.landing.offer}
          </Badge>
          {saving > 0 && (
            <Badge tone="ink" className="rounded-sm border border-line-strong px-2 py-1">
              <span dir="ltr">{fmt(t.landing.save, { amount: `${formatNumber(saving, "en")} IQD` })}</span>
            </Badge>
          )}
        </div>
        <h3 className="mt-6 text-[34px] leading-tight md:text-[52px]">{locale === "ar" ? plan.nameAr : plan.nameEn}</h3>
        {desc && <p className="mt-3 max-w-xl text-[16px] text-ink-muted">{desc}</p>}
        {features.length > 0 && (
          <ul className="mt-7 flex flex-wrap gap-2">
            {features.map((f) => (
              <li key={f} className="rounded-sm border border-line-strong px-3 py-2 text-[14px] text-ink/85">
                {f}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="relative md:min-w-72 md:text-end">
        {plan.oldPrice ? (
          <p className="font-mono text-[15px] text-ink-muted" dir="ltr">
            <s>{formatNumber(plan.oldPrice, "en")} IQD</s>
          </p>
        ) : null}
        <Price plan={plan} locale={locale} t={t} className="mt-1 text-[48px] md:justify-end md:text-[60px]" />
        <Link href={`/${locale}/subscribe?plan=${plan.slug}`} className={buttonClass("primary", "lg", "mt-7 w-full")}>
          {t.landing.subscribeNow}
          <Nudge />
        </Link>
      </div>
    </article>
  );
}

function ContactTile({
  i,
  href,
  icon,
  label,
  value,
  brand,
  edit,
}: {
  i: number;
  href?: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  brand?: "whatsapp" | "instagram";
  edit: Record<string, string>;
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between">
        <span className="brand-icon grid size-11 place-items-center rounded-sm border border-line text-ink-muted transition-colors duration-200 group-hover:border-ink group-hover:text-ink">
          {icon}
        </span>
        {href && <ArrowUpRight className="rtl-flip size-5 text-ink-muted transition-[translate,color] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink rtl:group-hover:-translate-x-0.5" />}
      </div>
      <span className="mono-label mt-5 block text-ink-muted md:mt-8">{label}</span>
      <span className="brand-value mt-1.5 block truncate font-mono text-[15px] transition-colors duration-300" dir="ltr">
        {value}
      </span>
    </>
  );
  const cls = "contact-tile card group block p-5 transition-[border-color,background-color,translate] duration-300";
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" {...edit} data-reveal suppressHydrationWarning data-brand={brand} style={d(i * 80)} className={cn(cls, "lift")}>
      {inner}
    </a>
  ) : (
    <div {...edit} data-reveal suppressHydrationWarning data-brand={brand} style={d(i * 80)} className={cls}>
      {inner}
    </div>
  );
}

/** Editor stand-in for AccountSwap: always the visitor's version. */
function GuestOnly({ guest }: { guest: React.ReactNode; member: (dashboard: string) => React.ReactNode }) {
  return <>{guest}</>;
}

/** Arrow that slides forward (in reading direction) when its button is hovered. */
function Nudge() {
  return <ArrowRight className="rtl-flip size-5 transition-[translate] duration-300 ease-[var(--ease-out-soft)] group-hover/btn:translate-x-1 rtl:group-hover/btn:-translate-x-1" />;
}

async function Year() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}
