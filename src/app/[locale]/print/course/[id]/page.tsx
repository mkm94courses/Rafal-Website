import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { BadgeCheck, Cake, CalendarCheck, CalendarDays, CalendarRange, Dumbbell, IdCard, Ruler, Target, UserRound, Weight } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { LogoMark } from "@/components/ui/logo";
import { FitPages, PrintToolbar } from "@/components/print/print-tools";
import { normalizeTargets, rowValues, SECTION_COLORS, SECTIONS, type Muscle, type Section } from "@/lib/workout-sections";
import { dayLayout, trainingMonth } from "@/lib/print-layout";
import "./print.css";

/** The tab title is also the PDF's default file name: "Workout plan — Name — Course". */
export async function generateMetadata({ params, searchParams }: PageProps<"/[locale]/print/course/[id]">): Promise<Metadata> {
  const [{ t }, { id }, sp] = await Promise.all([getI18n(), params, searchParams]);
  const course = await db.course.findUnique({ where: { id }, select: { name: true, nameEn: true, forProfileId: true } }).catch(() => null);
  const pid = typeof sp.profile === "string" && /^[0-9a-f-]{36}$/i.test(sp.profile) ? sp.profile : course?.forProfileId;
  const member = pid ? await db.profile.findUnique({ where: { id: pid }, select: { fullName: true, fullNameEn: true } }).catch(() => null) : null;
  const { locale } = await getI18n();
  const parts = [t.admin.printPlan.title, member && localName(member.fullName, member.fullNameEn, locale), course && localName(course.name, course.nameEn, locale)];
  return { title: { absolute: parts.filter(Boolean).join(" — ") }, robots: { index: false } };
}

export default function PrintCoursePage(props: PageProps<"/[locale]/print/course/[id]">) {
  return (
    <Suspense fallback={null}>
      <PrintCourse {...props} />
    </Suspense>
  );
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const memberId = (code: number) => `RG-${String(code).padStart(5, "0")}`;
const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

async function PrintCourse({ params, searchParams }: PageProps<"/[locale]/print/course/[id]">) {
  const { locale, t } = await getI18n();
  const [{ live }, { id }, sp] = await Promise.all([staffGate(locale), params, searchParams]);
  if (!live) return null;
  const p = t.admin.printPlan;
  const s = t.admin.workoutPlan;

  const course = await db.course.findUnique({
    where: { id },
    include: { days: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" }, include: { exercise: { select: { nameAr: true, nameEn: true } } } } } } },
  });
  if (!course) notFound();

  const wanted = typeof sp.profile === "string" && /^[0-9a-f-]{36}$/i.test(sp.profile) ? sp.profile : course.forProfileId;
  const [member, trainees] = await Promise.all([
    wanted
      ? db.profile.findUnique({
          where: { id: wanted },
          select: {
            id: true,
            fullName: true,
            fullNameEn: true,
            memberCode: true,
            intake: { select: { age: true, weightKg: true, heightCm: true, goals: true } },
            weights: { orderBy: { date: "desc" }, take: 1, select: { weightKg: true } },
            subscriptions: { select: { startDate: true, endDate: true } },
          },
        })
      : null,
    db.profile.findMany({ where: { role: "TRAINEE" }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true, fullNameEn: true, memberCode: true } }),
  ]);

  const monthParam = typeof sp.month === "string" && /^(1[0-2]|[1-9])$/.test(sp.month) ? sp.month : "";
  const month = monthParam ? Number(monthParam) : member ? trainingMonth(member.subscriptions) : null;
  const weight = member?.weights[0]?.weightKg ?? member?.intake?.weightKg;
  const goals = member?.intake?.goals.map((g) => t.subscribe.goals[g]).join(" · ");
  const today = formatDate(new Date(), locale);
  const exName = (e: { nameAr: string; nameEn: string }) => localName(e.nameAr, e.nameEn, locale);
  const courseName = localName(course.name, course.nameEn, locale);
  const memberName = member ? localName(member.fullName, member.fullNameEn, locale) : null;
  const targetsText = (list: Muscle[]) => list.map((m) => s.muscles[m]).join(" · ");

  const facts = [
    { icon: IdCard, label: p.id, value: member ? memberId(member.memberCode) : null, mono: true },
    { icon: Cake, label: p.age, value: member?.intake ? `${member.intake.age}` : null, unit: p.years },
    { icon: Weight, label: p.weight, value: weight ? num(weight) : null, unit: p.kg },
    { icon: Ruler, label: p.height, value: member?.intake ? num(member.intake.heightCm) : null, unit: p.cm },
    { icon: Target, label: p.goal, value: goals || null },
    { icon: CalendarDays, label: p.month, value: month ? p.months[month - 1] : null },
  ];

  // training days only (rest / empty days are left out), numbered 1…n
  const days = course.days.filter((d) => d.items.length > 0).map((d, dayIdx) => {
    const stages = SECTIONS.map((sec) => {
      const items = d.items.filter((it) => it.section === sec);
      const values = items.map((it) => rowValues(it));
      const sets = Math.max(1, ...values.map((v) => v.length));
      return {
        sec,
        sets,
        rows: items.map((it, i) => ({ id: it.id, name: exName(it.exercise), values: Array.from({ length: sets }, (_, k) => values[i][k] ?? "") })),
        longestValue: Math.max(0, ...values.flat().map((v) => v.length)),
      };
    }).filter((st) => st.rows.length > 0);
    return { id: d.id, order: dayIdx + 1, title: d.title, targets: normalizeTargets(d.targets), stages, layout: dayLayout(stages.map((st) => ({ rows: st.rows.length, sets: st.sets, longestValue: st.longestValue }))) };
  });
  const totalPages = days.length + 1;

  const footer = (page: number) => (
    <footer className="pp-foot">
      <span className="pp-foot-brand">
        <LogoMark tone="carbon" className="h-[4.2mm]" />
        <b>{t.brand.name}</b>
        <span>{t.brand.sub}</span>
      </span>
      <span>
        {p.coach} · {p.coachName}
      </span>
      <span className="pp-mono">{fmt(p.page, { n: page, total: totalPages })}</span>
    </footer>
  );

  /** Name · ID · month strip repeated on every day page */
  /** Player name, then an icon row (ID · month · age · weight · height) repeated on every day page */
  const info = [
    { icon: IdCard, label: p.id, value: member ? memberId(member.memberCode) : null, mono: true },
    { icon: CalendarDays, label: p.month, value: month ? p.months[month - 1] : null },
    { icon: Cake, label: p.age, value: member?.intake ? `${member.intake.age}` : null, unit: p.years },
    { icon: Weight, label: p.weight, value: weight ? num(weight) : null, unit: p.kg },
    { icon: Ruler, label: p.height, value: member?.intake ? num(member.intake.heightCm) : null, unit: p.cm },
  ].filter((x) => x.value);
  const identity = (
    <>
      <p className="pp-id-name">{memberName ?? "—"}</p>
      {info.length > 0 && (
        <ul className="pp-id-strip">
          {info.map((x) => (
            <li key={x.label} title={x.label}>
              <x.icon aria-hidden />
              <span className="pp-sr">{x.label}</span>
              <b className={x.mono ? "pp-mono" : undefined}>{x.value}</b>
              {x.unit && <small>{x.unit}</small>}
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <div className="pp-root" data-locale={locale}>
      <PrintToolbar
        courseId={course.id}
        profileId={member?.id ?? null}
        month={monthParam}
        trainees={trainees.map((x) => ({ id: x.id, label: `${localName(x.fullName, x.fullNameEn, locale)} · ${memberId(x.memberCode)}` }))}
      />

      <div className="pp-sheets">
        {/* ───────── Cover ───────── */}
        <section className={`pp-sheet pp-cover${days.length > 4 ? " pp-cover-compact" : ""}`}>
          <header className="pp-cover-top">
            <span className="pp-brand">
              <LogoMark tone="carbon" className="h-[11mm]" />
              <span>
                <b>{t.brand.name}</b>
                <small>{p.program}</small>
              </span>
            </span>
            <span className="pp-id-badge" title={p.id}>
              <IdCard aria-hidden />
              <span className="pp-sr">{p.id}</span>
              <b className="pp-mono">{member ? memberId(member.memberCode) : "RG-_____"}</b>
            </span>
          </header>

          <div className="pp-cover-hero">
            <h1 className="pp-display">{p.title}</h1>
            <div className="pp-stripes" aria-hidden>
              {SECTIONS.map((sec) => (
                <span key={sec} style={{ background: SECTION_COLORS[sec].light }}>
                  <i style={{ background: SECTION_COLORS[sec].dark }} />
                </span>
              ))}
            </div>
            <p className="pp-course" title={p.course}>
              <Dumbbell aria-hidden />
              <span className="pp-sr">{p.course}</span>
              <b>{courseName}</b>
            </p>
            <p className="pp-label" title={p.player}>
              <UserRound aria-hidden />
              <span className="pp-sr">{p.player}</span>
            </p>
            <h2 className="pp-name">{memberName ?? <span className="pp-blank" />}</h2>
          </div>

          <dl className="pp-facts">
            {facts.map((f) => (
              <div key={f.label} title={f.label}>
                <dt>
                  <f.icon aria-hidden />
                  <span className="pp-sr">{f.label}</span>
                </dt>
                <dd className={f.mono ? "pp-mono" : undefined}>
                  {f.value ?? <span className="pp-blank pp-blank-sm" />}
                  {f.value && f.unit && <small>{f.unit}</small>}
                </dd>
              </div>
            ))}
          </dl>

          <div className="pp-overview">
            <div className="pp-overview-head">
              <h3>{p.overview}</h3>
              <span className="pp-icon-count" title={fmt(p.days, { n: days.length })}>
                <CalendarRange aria-hidden />
                <b className="pp-mono">{days.length}</b>
                <span className="pp-sr">{fmt(p.days, { n: days.length })}</span>
              </span>
            </div>
            <ol>
              {days.map((d, i) => {
                const count = d.stages.reduce((n, st) => n + st.rows.length, 0);
                return (
                  <li key={d.id}>
                    <span className="pp-ov-day">
                      <span>{fmt(p.day, { n: "" }).trim()}</span>
                      <b className="pp-mono">{pad2(i + 1)}</b>
                    </span>
                    <span className="pp-ov-mid">
                      <span className="pp-ov-bar">
                        {count === 0 ? (
                          <em>{p.restDay}</em>
                        ) : (
                          d.stages.map((st) => (
                            <span key={st.sec} style={{ flexGrow: st.rows.length, background: SECTION_COLORS[st.sec].light }}>
                              {s.sections[st.sec]} · {st.rows.length}
                            </span>
                          ))
                        )}
                      </span>
                      {d.targets.length > 0 && <small className="pp-ov-targets">{targetsText(d.targets)}</small>}
                    </span>
                    <span className="pp-ov-count pp-icon-count" title={count ? fmt(p.exercises, { n: count }) : undefined}>
                      {count ? (
                        <>
                          <Dumbbell aria-hidden />
                          <b className="pp-mono">{count}</b>
                          <span className="pp-sr">{fmt(p.exercises, { n: count })}</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </span>
                  </li>
                );
              })}
              {days.length === 0 && <li className="pp-muted">{p.noDays}</li>}
            </ol>
          </div>

          <div className="pp-cover-sign">
            <div title={p.coach}>
              <BadgeCheck aria-hidden />
              <span className="pp-sr">{p.coach}</span>
              <b>{p.coachName}</b>
            </div>
            <div title={p.date}>
              <CalendarCheck aria-hidden />
              <span className="pp-sr">{p.date}</span>
              <b className="pp-mono">{today}</b>
            </div>
          </div>
          {footer(1)}
        </section>

        {/* ───────── One page per training day ───────── */}
        {days.map((d, i) => (
          <section
            key={d.id}
            className="pp-sheet pp-day"
            style={
              {
                "--row-h": `${d.layout.rowMm}mm`,
                "--fs": `${d.layout.fontPt}pt`,
                "--ex-w": `${d.layout.exercisePct}%`,
                "--idx-w": `${d.layout.indexColMm}mm`,
              } as React.CSSProperties
            }
          >
            <header className="pp-day-head">
              <div className="pp-day-num">
                <small>{fmt(p.day, { n: "" }).trim()}</small>
                <b className="pp-mono">{pad2(i + 1)}</b>
              </div>
              <div className="pp-day-meta">
                <p className="pp-eyebrow">
                  {p.title} · {courseName}
                </p>
                {identity}
                {d.targets.length > 0 && (
                  <p className="pp-targets">
                    <span>{s.targets}</span>
                    {d.targets.map((m) => (
                      <b key={m}>{s.muscles[m]}</b>
                    ))}
                  </p>
                )}
                {d.title && !/^#\d+$/.test(d.title) && <p className="pp-day-title">{d.title}</p>}
              </div>
            </header>
            <div className="pp-rule" />

            <div className="pp-day-body">
              {d.stages.length === 0 ? (
                <div className="pp-rest">
                  <b>{p.restDay}</b>
                  <p>{p.restSub}</p>
                </div>
              ) : (
                d.stages.map((st, si) => (
                  <Stage key={st.sec} sec={st.sec} title={s.sections[st.sec]} count={fmt(p.exercises, { n: st.rows.length })} exerciseLabel={s.exerciseName} setLabel={s.setN} sets={st.sets} rows={st.rows} setFont={d.layout.setFontPt[si]} />
                ))
              )}
              {/* whatever room is left becomes a lined notes box (hidden when the day fills the page) */}
              {d.stages.length > 0 && (
                <div className="pp-notes">
                  <div className="pp-notes-in">
                    <small>{p.notes}</small>
                  </div>
                </div>
              )}
            </div>
            {footer(i + 2)}
          </section>
        ))}
      </div>
      <FitPages />
    </div>
  );
}

function Stage({
  sec,
  title,
  count,
  exerciseLabel,
  setLabel,
  sets,
  rows,
  setFont,
}: {
  sec: Section;
  title: string;
  count: string;
  exerciseLabel: string;
  setLabel: string;
  sets: number;
  rows: { id: string; name: string; values: string[] }[];
  setFont: number;
}) {
  const c = SECTION_COLORS[sec];
  return (
    <div className="pp-stage" style={{ "--dark": c.dark, "--light": c.light, "--fs-set": `${setFont}pt` } as React.CSSProperties}>
      <div className="pp-stage-bar">
        <i />
        <span>
          <b>{title}</b>
          <small>{count}</small>
        </span>
      </div>
      <table className="pp-table">
        <colgroup>
          <col className="pp-col-idx" />
          <col className="pp-col-ex" />
          {Array.from({ length: sets }, (_, k) => (
            <col key={k} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th>#</th>
            <th className="pp-th-ex">{exerciseLabel}</th>
            {Array.from({ length: sets }, (_, k) => (
              <th key={k}>{fmt(setLabel, { n: k + 1 })}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td className="pp-idx pp-mono">{pad2(i + 1)}</td>
              <td className="pp-ex">{r.name}</td>
              {r.values.map((v, k) => (
                <td key={k} className="pp-set" dir="auto">
                  {v || <span className="pp-dash">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
