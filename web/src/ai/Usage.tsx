import { useCallback, useEffect, useState } from "react";

import { ai, type AiSettings, type Call, type UsageLine, type UsageReport } from "../api/ai";
import { NoSession } from "../NoSession";
import { Link, Problem, Section, Select, SHEET, Title } from "../ui";
import { dollars, explain, monthName, outcome, PURPOSE_NAMES } from "./text";
import { CLAUDE_CODE } from "./Writers";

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

  return (
    <>
      <Title>Mức dùng AI</Title>
      {problem === "no-session" ? (
        <NoSession />
      ) : (
        <>
          {problem && <Problem>{explain(problem)}</Problem>}
          {!loaded && !problem && <p className="mt-4">Đang tải…</p>}
          {loaded && <Report {...loaded} choose={setMonth} />}
        </>
      )}
    </>
  );
}

function Report({ report, settings, calls, choose }: Loaded & { choose: (month: string) => void }) {
  const { lines } = report;
  const total = lines.length > 0 ? add(lines) : null;
  const claude = settings.providers.find(({ catalog }) => catalog === CLAUDE_CODE)?.name;
  const usesPlan = lines.some((line) => line.provider_name === claude);
  const thisMonth = report.month === report.months[0];

  return (
    <>
      <div className="mt-5 max-w-60">
        <Select
          label="Tháng"
          value={report.month}
          onChange={(event) => choose(event.target.value)}
        >
          {report.months.map((month) => (
            <option key={month} value={month}>
              {monthName(month)}
            </option>
          ))}
        </Select>
      </div>

      {total === null ? (
        <p className={`mt-5 ${SHEET}`}>Tháng này chưa gọi AI lần nào.</p>
      ) : (
        <>
          <div className={`mt-5 ${SHEET}`}>
            <p className="text-lg">
              <strong>{cost(total)}</strong> cho {count(total.calls)} lần gọi, gồm{" "}
              {count(total.input_tokens)} token vào và {count(total.output_tokens)} token ra.
            </p>
            {thisMonth && (
              <p className="mt-1 text-sm text-muted">
                Hạn mức tháng là {dollars(settings.monthly_limit)}. Đổi trong{" "}
                <Link href="#/settings/ai">Settings</Link>
                .
              </p>
            )}
            <Notes total={total} plan={usesPlan} />
          </div>
          <Section id="by-model" title="Theo model">
            <Table
              first="Model"
              rows={group(lines, (line) => `${line.provider_name} ${line.model}`)}
              name={(line) => (
                <>
                  {line.model}
                  <span className="block text-sm font-normal text-muted">{line.provider_name}</span>
                </>
              )}
            />
          </Section>
          <Section id="by-job" title="Theo việc">
            <Table
              first="Việc"
              rows={group(lines, (line) => line.purpose)}
              name={(line) => PURPOSE_NAMES[line.purpose]}
            />
            <p className="mt-2 text-sm text-muted">
              Việc nào không có ở đây thì không dùng AI.
            </p>
          </Section>
        </>
      )}
      <Log calls={calls} />
    </>
  );
}

function Notes({ total, plan }: { total: UsageLine; plan: boolean }) {
  const notes = [
    plan && "Claude Code tính vào gói Claude của bạn, nên ở đây chỉ có số token, không có số tiền.",
    total.estimated && "Số có dấu ≈ là ước tính, vì hãng không báo chi phí chính xác.",
    total.without_tokens > 0 &&
      `${count(total.without_tokens)} lần gọi không có số token, nên tổng token thấp hơn thật.`,
    total.failed > 0 && `${count(total.failed)} lần gọi bị lỗi ở hãng hoặc mất kết nối.`,
    total.blocked > 0 &&
      `Pertune đã chặn thêm ${count(total.blocked)} lần trước khi gửi. Những lần này không tốn tiền.`,
  ].filter((note) => note !== false);
  if (notes.length === 0) return null;
  return (
    <ul className="mt-3 text-sm text-muted">
      {notes.map((note) => (
        <li key={note}>{note}</li>
      ))}
    </ul>
  );
}

function Table(props: {
  first: string;
  rows: UsageLine[];
  name: (line: UsageLine) => React.ReactNode;
}) {
  const number = "py-3 pl-3 text-right align-top tabular-nums";
  return (
    <div className="mt-2 overflow-x-auto" tabIndex={0} role="group" aria-label={`Bảng theo ${props.first.toLowerCase()}`}>
      <table className="w-full">
        <thead className="border-b border-rule text-sm text-muted">
          <tr>
            <th className="py-2 text-left font-medium">{props.first}</th>
            <th className={`${number} font-medium`}>Lần gọi</th>
            <th className={`${number} font-medium`}>Token vào</th>
            <th className={`${number} font-medium`}>Token ra</th>
            <th className={`${number} font-medium`}>Chi phí</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((line) => (
            <tr key={`${line.provider_name} ${line.model} ${line.purpose}`} className="border-b border-rule">
              <th scope="row" className="min-w-32 py-3 text-left align-top font-semibold wrap-anywhere">
                {props.name(line)}
              </th>
              <td className={number}>{count(line.calls)}</td>
              <td className={number}>{count(line.input_tokens)}</td>
              <td className={number}>{count(line.output_tokens)}</td>
              <td className={`${number} whitespace-nowrap`}>{cost(line)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Log({ calls }: { calls: Call[] }) {
  return (
    <Section id="log" title="Các lần gọi gần nhất">
      <p className="mt-2 text-sm text-muted">
        Tối đa 20 lần. Pertune không lưu câu hỏi và câu trả lời.
      </p>
      {calls.length === 0 && <p className="mt-2">Chưa có lần nào.</p>}
      <ul className="mt-2">
        {calls.map((call, index) => (
          <li key={index} className="border-b border-rule py-2 wrap-anywhere">
            <span className={call.outcome === "ok" ? "" : "text-alert"}>{outcome(call.outcome)}</span>
            <span className="block text-sm text-muted">
              {new Date(call.started_at).toLocaleString("vi-VN")} · {PURPOSE_NAMES[call.purpose]} ·{" "}
              {call.provider_name} · {call.model} · {cost(call)}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const count = (value: number) => value.toLocaleString("vi-VN");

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
