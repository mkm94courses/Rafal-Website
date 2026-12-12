import { Fragment } from "react";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { localName } from "@/i18n/config";
import type { getTrainee } from "@/lib/data/trainee";
import { getSiteContent } from "@/lib/data/public";
import { memberId } from "@/lib/member-id";
import { PHOTOS } from "@/lib/photos";
import { cn } from "@/lib/cn";
import { LogoutButton } from "@/components/app/account-forms";
import { AvatarEditor } from "@/components/app/avatar-editor";
import { avatarSrc } from "@/lib/avatar";
import { buttonClass } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { Logo, LogoMark } from "@/components/ui/logo";
import { Photo } from "@/components/ui/photo";

type Trainee = NonNullable<Awaited<ReturnType<typeof getTrainee>>>;
type StepState = "done" | "now" | "next";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

/**
 * Trainee area lock. Every trainee page returns this instead of its content when `me.blocked`
 * (subscription pending, preparing, paused or missing). It is a full-screen layer over the nav, so
 * the trainee sees one screen saying the subscription is not active yet. The check sits in the pages,
 * not the layout, because a layout must always render its children (instant-navigation validation).
 *
 * Same visual language as the login page: brand photo on one side, the message on the other.
 */
export async function SubscriptionGate({ me }: { me: Trainee }) {
  const { locale, t } = await getI18n();
  const g = t.app.gate;
  const paused = me.sub?.status === "PAUSED";
  const content = await getSiteContent();
  const whatsapp = (content.whatsapp?.en || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const plan = me.sub ? (locale === "ar" ? me.sub.plan.nameAr : me.sub.plan.nameEn) : null;
  // who this is, in the terms the captain searches by on the subscribers page: name, ID, phone
  const name = localName(me.profile.fullName, me.profile.fullNameEn, locale);
  const id = memberId(me.profile.memberCode);
  const phone = me.profile.phone;
  // the trainee's own photo when they have one, otherwise the login page photo
  const photo = await avatarSrc(me.profile.avatarUrl);
  const waText = g.wa.replace("{name}", name).replace("{id}", id) + (phone ? `\n${g.phone}: ${phone}` : "");

  // where the trainee stands: the request is in; the program is ready once both plans are assigned
  const programReady = !!me.profile.courseId && !!me.profile.dietPlanId;
  // once the course and diet are both set, a not-yet-active subscription only waits on activation
  const statusLabel =
    me.sub?.status === "PAUSED" ? t.status.PAUSED : programReady ? t.status.READY : me.sub ? t.status[me.sub.status] : t.status.PENDING;
  const states: StepState[] = ["done", programReady ? "done" : "now", programReady ? "now" : "next"];
  const title = paused ? g.pausedTitle : g.inactiveTitle;
  const words = title.split(" ");

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-surface">
      <div className="relative grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        {/* ───────── Visual side ───────── */}
        <aside className="relative h-[30svh] min-h-60 overflow-hidden lg:sticky lg:top-0 lg:order-2 lg:h-dvh">
          <Photo
            src={photo ?? PHOTOS.login.src}
            alt={photo ? name : locale === "ar" ? PHOTOS.login.ar : PHOTOS.login.en}
            preload
            sizes="(min-width: 1024px) 45vw, 100vw"
            className="absolute inset-0 border-0 bg-transparent"
            imgClassName={cn("hero-photo", photo ? "object-[50%_35%]" : "object-[50%_30%]")}
          />
          <div className="login-shade absolute inset-0" aria-hidden />
          <div className="grid-lines absolute inset-0 opacity-30" aria-hidden />
          <div className="relative px-4 pt-safe pt-5 lg:hidden">
            <Logo name={t.brand.name} sub={t.brand.sub} />
          </div>
          {/* text on the photo stays light in both themes (the shade is always dark) */}
          <div className="absolute inset-x-0 bottom-0 hidden p-14 lg:block">
            {/* who this is: the trainee's name with their ID under it */}
            <p className="hero-in max-w-md text-[34px] leading-tight font-extrabold text-chalk xl:text-[42px]" style={d(200)}>
              {name}
            </p>
            <p className="hero-in mt-4 flex items-center gap-3 text-chalk/80" style={d(320)}>
              <span className="h-px w-10 bg-chalk/80" aria-hidden />
              <span className="text-[14px]">{g.id}</span>
              <bdi dir="ltr" className="font-mono text-[18px] tracking-[0.12em] text-volt">
                {id}
              </bdi>
            </p>
          </div>
        </aside>

        {/* ───────── Message side ───────── */}
        <main className="relative z-10 -mt-6 flex flex-col rounded-t-[20px] border-t border-line bg-surface lg:order-1 lg:mt-0 lg:rounded-none lg:border-t-0">
          <div className="grid-lines pointer-events-none absolute inset-0 opacity-50" aria-hidden />
          <header className="relative hidden px-10 pt-8 lg:block xl:px-14">
            <Logo name={t.brand.name} sub={t.brand.sub} />
          </header>

          <div className="relative flex flex-1 items-center px-4 py-10 sm:px-8 lg:px-10 xl:px-14">
            <div className="mx-auto w-full max-w-xl">
              {/* status eyebrow */}
              <p className="hero-in inline-flex items-center gap-2 rounded-full bg-warn-soft px-3 py-1.5 text-[14px] font-semibold text-warn" style={d(150)}>
                <span className="relative flex size-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-60 motion-reduce:hidden" />
                  <span className="relative size-2 rounded-full bg-current" />
                </span>
                {g.status}: {statusLabel}
              </p>

              <h1 className="mt-5 text-[36px] leading-[1.1] font-extrabold md:text-[48px]">
                {words.map((w, i) => (
                  <Fragment key={i}>
                    <span className="hero-mask">
                      <span className="hero-word" style={d(250 + i * 90)}>
                        {w}
                      </span>
                    </span>
                    {i < words.length - 1 && " "}
                  </Fragment>
                ))}
              </h1>
              <p className="hero-in mt-4 max-w-lg text-[17px] leading-relaxed text-ink-muted" style={d(450)}>
                {paused ? g.pausedSub : g.inactiveSub}
              </p>

              {/* activation steps (a paused subscription already went through them) */}
              {!paused && (
                <section className="hero-in mt-9" style={d(560)} aria-label={g.stepsTitle}>
                  <p className="mono-label mb-4 text-ink-muted">{g.stepsTitle}</p>
                  <ol className="grid gap-0">
                    {g.steps.map((s, i) => (
                      <Step key={s.t} index={i + 1} title={s.t} sub={s.d} state={states[i]} last={i === g.steps.length - 1} labels={g} />
                    ))}
                  </ol>
                </section>
              )}

              {/* subscriber card: the details the captain looks the trainee up by */}
              <section
                className="hero-in relative mt-8 overflow-hidden rounded-md border border-line bg-linear-to-br from-surface-raised via-surface-raised to-volt-soft p-5 rtl:bg-linear-to-bl sm:p-6"
                style={d(680)}
                aria-label={g.card}
              >
                <LogoMark className="pointer-events-none absolute -bottom-6 -end-4 h-32 opacity-[0.07]" tone="ink" />
                <div className="relative flex items-center justify-between gap-3">
                  <p className="mono-label text-ink-muted">{g.card}</p>
                  {plan && <span className="rounded-sm bg-surface/70 px-2.5 py-1 text-[13px] font-semibold">{plan}</span>}
                </div>
                <AvatarEditor src={photo} name={name} size="md" className="relative mt-4">
                  <p className="text-[13px] text-ink-muted">{g.name}</p>
                  <p className="text-[24px] leading-tight font-bold sm:text-[26px]">{name}</p>
                </AvatarEditor>
                <div className="relative mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
                  <div>
                    <p className="text-[13px] text-ink-muted">{g.id}</p>
                    <p className="mt-1 font-mono text-[18px] font-semibold tracking-wider text-accent">
                      <bdi dir="ltr">{id}</bdi>
                    </p>
                  </div>
                  {phone && (
                    <div>
                      <p className="text-[13px] text-ink-muted">{g.phone}</p>
                      <p className="mt-1 font-mono text-[18px] font-semibold">
                        <bdi dir="ltr">{phone}</bdi>
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* actions */}
              <div className="hero-in mt-8 grid gap-3" style={d(800)}>
                {whatsapp && (
                  <a
                    href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(waText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClass("primary", "lg", "w-full")}
                  >
                    <WhatsAppIcon className="size-5" />
                    <span>{g.contact}</span>
                  </a>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Link href={`/${locale}`} className={buttonClass("secondary", "md", "w-full")}>
                    <ArrowUpRight className="rtl-flip size-4" />
                    <span>{t.common.website}</span>
                  </Link>
                  <LogoutButton buttonClassName="min-h-12" />
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function Step({
  index,
  title,
  sub,
  state,
  last,
  labels,
}: {
  index: number;
  title: string;
  sub: string;
  state: StepState;
  last: boolean;
  labels: { done: string; now: string; next: string };
}) {
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {/* connector to the next step */}
      {!last && <span aria-hidden className={cn("absolute start-[19px] top-11 bottom-1 w-0.5 rounded-full", state === "done" ? "bg-volt" : "bg-line")} />}
      <span
        className={cn(
          "relative grid size-10 shrink-0 place-items-center rounded-full font-mono text-[15px] font-semibold",
          state === "done" && "bg-volt text-on-volt",
          state === "now" && "border-2 border-warn bg-warn-soft text-warn",
          state === "next" && "border border-line-strong text-ink-muted",
        )}
      >
        {state === "done" ? <Check className="size-5" strokeWidth={3} /> : <span>{index}</span>}
      </span>
      <div className="min-w-0 flex-1 pt-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className={cn("text-[17px] font-bold", state === "next" && "text-ink-muted")}>{title}</p>
          <span
            className={cn(
              "rounded-sm px-2 py-0.5 text-[12px] font-semibold",
              state === "done" && "bg-success-soft text-success",
              state === "now" && "bg-warn-soft text-warn",
              state === "next" && "bg-surface-raised text-ink-muted",
            )}
          >
            {labels[state]}
          </span>
        </div>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">{sub}</p>
      </div>
    </li>
  );
}
