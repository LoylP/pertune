import { type ReactNode, useCallback, useEffect, useState } from "react";

import { ai, type AiSettings, type Call, type UsageLine, type UsageReport } from "../api/ai";
import { locale, number, t } from "../language";
import { NoSession } from "../NoSession";
import { Link, Problem, Section, Select } from "../ui";
import { dollars, explain, monthName, outcome, PURPOSE_NAMES } from "./text";

type Loaded = { report: UsageReport; settings: AiSettings; calls: Call[] };

export function Usage() {
  const [month, setMonth] = useState<string>();
  const [loaded, setLoaded] = useState<Loaded>();
  const [problem, setProblem] = useState<string>();

  const load = useCallback(async () => {
    const [report, settings, calls] = await Promise.all([ai.usage(month), ai.get(), ai.calls()]);
    setProblem(report.problem ?? settings.problem ?? calls.problem);
    if (report.data && settings.data && calls.data) {
      setLoaded({ report: report.data, settings: settings.data, calls: calls.data });
    }
  }, [month]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void load();
    const refresh = () => void load();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [load]);

  const report = loaded?.report;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg">{t("Mức dùng AI")}</h2>
          <p className="text-sm text-muted">{t("Pertune đếm mọi lần gọi AI, kể cả lần bị chặn.")}</p>
        </div>
        {report && (
          <Select label={t("Tháng")} value={report.month} onChange={(event) => setMonth(event.target.value)}>
            {report.months.map((one) => (
              <option key={one} value={one}>
                {monthName(one)}
              </option>
            ))}
          </Select>
        )}
      </div>
      {problem === "no-session" ? (
        <NoSession />
      ) : (
        <>
          {problem && <Problem>{explain(problem)}</Problem>}
          {!loaded && !problem && <p className="mt-4">{t("Đang tải…")}</p>}
          {loaded && <Report {...loaded} />}
        </>
      )}
    </>
  );
}

function Report({ report, settings, calls }: Loaded) {
  const { lines } = report;
  const total = lines.length > 0 ? add(lines) : null;
  return (
    <>
      {total === null ? (
        <p className="mt-5">{t("Tháng này chưa gọi AI lần nào.")}</p>
      ) : (
        <>
          <Tiles total={total} lines={lines} limit={settings.monthly_limit} />
          <div className="mt-7 grid items-start gap-x-10 @3xl:grid-cols-2 [&>section]:border-t-0 [&>section]:pt-0">
            <Days days={report.days} month={report.month} />
            <Bars lines={lines} />
          </div>
          <Notes total={total} />
          <Section id="by-provider" title={t("Theo hãng")}>
            <Table
              label={t("Bảng theo hãng")}
              first={t("Hãng")}
              rows={group(lines, (line) => `${line.provider_name} ${line.local}`)}
              name={(line) => (
                <>
                  {line.provider_name}
                  <Under>{line.local ? t("chạy trên máy này") : t("qua mạng")}</Under>
                </>
              )}
            />
          </Section>
          <Section id="by-model" title={t("Theo model")}>
            <Table
              label={t("Bảng theo model")}
              first="Model"
              rows={group(lines, (line) => `${line.provider_name} ${line.model}`)}
              name={(line) => (
                <>
                  {line.model}
                  <Under>{line.provider_name}</Under>
                </>
              )}
            />
          </Section>
        </>
      )}
      <Log calls={calls} />
    </>
  );
}

const Under = ({ children }: { children: string }) => (
  <span className="block text-sm font-normal text-muted">{children}</span>
);

const tokens = (line: UsageLine) => line.input_tokens + line.output_tokens;

function Tiles({ total, lines, limit }: { total: UsageLine; lines: UsageLine[]; limit: number }) {
  const local = lines.filter((line) => line.local).reduce((sum, line) => sum + tokens(line), 0);
  const tiles = [
    { value: number(tokens(total)), name: t("token, trong đó {0} chạy trên máy", number(local)) },
    { value: cost(total), name: t("đã trả cho hãng AI, hạn mức tháng {0}", dollars(limit)) },
    { value: number(total.calls), name: t("lần gọi, {0} lần lỗi", number(total.failed)) },
  ];
  return (
    <dl className="mt-5 grid gap-3.5 @xl:grid-cols-3">
      {tiles.map(({ value, name }) => (
        <div key={name} className="flex flex-col-reverse justify-end rounded-card bg-soft p-4">
          <dt className="mt-1 text-sm text-muted">{name}</dt>
          <dd className="text-[1.75rem] leading-tight font-semibold tracking-[-0.03em]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One bar a day. The line above says what the bar under the pointer or the focus is worth. */
function Days({ days, month }: { days: UsageReport["days"]; month: string }) {
  const [at, setAt] = useState<number>();
  const [year = 0, of = 1] = month.split("-").map(Number);
  const last = new Date(year, of, 0).getDate();
  const used = new Map(days.map((day) => [Number(day.day.split("-")[2]), day.tokens]));
  const all = Array.from({ length: last }, (_, index) => used.get(index + 1) ?? 0);
  const most = Math.max(...all);
  const shown = at ?? all.indexOf(most);
  const date = (index: number) =>
    new Date(year, of - 1, index + 1).toLocaleDateString(locale(), { day: "numeric", month: "numeric" });
  const step = (by: number) => setAt(Math.min(last - 1, Math.max(0, shown + by)));
  return (
    <Section id="by-day" title={t("Token mỗi ngày")}>
      <p className="mt-1 text-sm text-muted" aria-live="polite">
        {at === undefined
          ? t("Nhiều nhất ngày {0}: {1}", date(shown), number(most))
          : t("Ngày {0}: {1} token", date(shown), number(all[shown] ?? 0))}
      </p>
      <div
        role="img"
        aria-label={t("Token mỗi ngày trong tháng, nhiều nhất {0} vào ngày {1}. Dùng phím mũi tên để xem từng ngày.", number(most), date(all.indexOf(most)))}
        tabIndex={0}
       
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") step(-1);
          if (event.key === "ArrowRight") step(1);
        }}
        onPointerLeave={() => setAt(undefined)}
        onBlur={() => setAt(undefined)}
        className="mt-4 flex h-36 items-stretch border-b border-rule"
      >
        {all.map((value, index) => (
          <span key={index} onPointerEnter={() => setAt(index)} className="flex min-w-0 flex-1 items-end px-px">
            <span
              className={`w-full rounded-t-[4px] bg-pine transition-opacity motion-reduce:transition-none ${at !== undefined && at !== index ? "opacity-45" : ""}`}
              style={{ height: value > 0 ? `max(3px, ${(value / most) * 100}%)` : 0 }}
            />
          </span>
        ))}
      </div>
      <p aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-muted">
        <span>{date(0)}</span>
        <span>{date(Math.floor(last / 2))}</span>
        <span>{date(last - 1)}</span>
      </p>
    </Section>
  );
}

function Bars({ lines }: { lines: UsageLine[] }) {
  const rows = group(lines, (line) => line.purpose).sort((a, b) => tokens(b) - tokens(a));
  const most = Math.max(1, ...rows.map(tokens));
  return (
    <Section id="by-job" title={t("Token dùng vào việc gì")}>
      <ul className="mt-3 grid gap-3">
        {rows.map((row) => (
          <li key={row.purpose}>
            <span className="flex justify-between gap-3 text-sm">
              <span className="font-semibold">{t(PURPOSE_NAMES[row.purpose])}</span>
              <span className="tabular-nums">
                {number(tokens(row))} <span className="text-muted">{t("token, {0} lần gọi, {1}", number(row.calls), cost(row))}</span>
              </span>
            </span>
            <span
              aria-hidden="true"
              className="mt-1.5 block h-2.5 rounded-r-[4px] bg-pine"
              style={{ width: `${Math.max(0.5, (tokens(row) / most) * 100)}%` }}
            />
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted">
        {t("Việc nào không có ở đây thì không dùng AI.")} {t("Bật tắt từng việc trong")}{" "}
        <Link href="#/settings/ai">Settings</Link>.
      </p>
    </Section>
  );
}

function Notes({ total }: { total: UsageLine }) {
  const notes = [
    total.estimated && t("Số có dấu ≈ là ước tính, vì hãng không báo chi phí chính xác."),
    total.without_tokens > 0 &&
      t("{0} lần gọi không có số token, nên tổng token thấp hơn thật.", number(total.without_tokens)),
    total.blocked > 0 &&
      t("Pertune đã chặn thêm {0} lần trước khi gửi. Những lần này không tốn tiền.", number(total.blocked)),
  ].filter((note) => note !== false);
  if (notes.length === 0) return null;
  return (
    <ul className="mt-3.5 text-sm text-muted">
      {notes.map((note) => (
        <li key={note}>{note}</li>
      ))}
    </ul>
  );
}

type TableProps = { label: string; first: string; rows: UsageLine[]; name: (line: UsageLine) => ReactNode };

function Table({ label, first, rows, name }: TableProps) {
  const cell = "py-3 pl-3 text-right align-top tabular-nums";
  return (
    <div className="mt-2 overflow-x-auto" tabIndex={0} role="group" aria-label={label}>
      <table className="w-full">
        <thead className="border-b border-rule text-sm text-muted">
          <tr>
            <th className="py-2 text-left font-medium">{first}</th>
            <th className={`${cell} font-medium`}>{t("Lần gọi")}</th>
            <th className={`${cell} font-medium`}>{t("Token vào")}</th>
            <th className={`${cell} font-medium`}>{t("Token ra")}</th>
            <th className={`${cell} font-medium`}>{t("Chi phí")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((line) => (
            <tr key={`${line.provider_name} ${line.model} ${line.local}`} className="border-b border-rule last:border-0">
              <th scope="row" className="min-w-32 py-3 text-left align-top font-semibold wrap-anywhere">
                {name(line)}
              </th>
              <td className={cell}>{number(line.calls)}</td>
              <td className={cell}>{number(line.input_tokens)}</td>
              <td className={cell}>{number(line.output_tokens)}</td>
              <td className={`${cell} whitespace-nowrap`}>{cost(line)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Log({ calls }: { calls: Call[] }) {
  return (
    <Section id="log" title={t("Các lần gọi gần nhất")}>
      <p className="mt-2 text-sm text-muted">{t("Tối đa 20 lần. Pertune không lưu câu hỏi và câu trả lời.")}</p>
      {calls.length === 0 && <p className="mt-2">{t("Chưa có lần nào.")}</p>}
      <ul className="mt-2">
        {calls.map((call, index) => (
          <li key={index} className="border-b border-rule py-2 wrap-anywhere last:border-0">
            <span className={call.outcome === "ok" ? "" : "text-alert"}>{outcome(call.outcome)}</span>
            <span className="block text-sm text-muted">
              {[
                new Date(call.started_at).toLocaleString(locale()),
                t(PURPOSE_NAMES[call.purpose]),
                call.provider_name,
                call.model,
                cost(call),
              ].join(" · ")}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const cost = (item: { cost: number; estimated: boolean }) =>
  `${item.estimated ? "≈ " : ""}${dollars(item.cost)}`;

function add(lines: UsageLine[]): UsageLine {
  return lines.reduce((sum, line) => ({
    ...sum,
    calls: sum.calls + line.calls,
    failed: sum.failed + line.failed,
    blocked: sum.blocked + line.blocked,
    without_tokens: sum.without_tokens + line.without_tokens,
    input_tokens: sum.input_tokens + line.input_tokens,
    output_tokens: sum.output_tokens + line.output_tokens,
    cost: sum.cost + line.cost,
    estimated: sum.estimated || line.estimated,
  }));
}

function group(lines: UsageLine[], key: (line: UsageLine) => string): UsageLine[] {
  return [...Map.groupBy(lines, key).values()].map(add).sort((a, b) => b.cost - a.cost);
}
