import { type ReactNode, useEffect, useState } from "react";

import { inChat, route } from "#host";
import { type Field, type Fields, fields as api, type Problem as Solved, type Work } from "../api/fields";
import { Head } from "../Head";
import { t } from "../language";
import { NewsRows } from "../news/Rows";
import { explain, moment, shortDate } from "../news/text";
import { NoSession } from "../NoSession";
import { one, Say } from "../Say";
import { Button, Chip, Link, Problem, SHEET, Switch } from "../ui";
import { useAction } from "../useAction";
import { useOnce } from "../useOnce";
import { AskAgain, NewField } from "./AskFor";
import { ProblemPage } from "./ProblemPage";
import { PROBLEMS, READY } from "./text";

const WHILE_WORKING_MS = 2000;

export const explainField = (problem: string) => {
  const known = PROBLEMS[problem];
  return known ? t(known) : explain(problem);
};

/** What AI can do for a trade: its problems, how to solve them, and who measured it. */
export function FieldsPage({ address }: { address: string }) {
  const { data, setData, problem } = useOnce(api.list);
  const working = data?.fields.some((field) => field.waiting) || data?.working;

  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => void api.list().then((now) => now.data && setData(now.data)), WHILE_WORKING_MS);
    return () => clearInterval(timer);
  }, [working, setData]);

  const [, , id, inside] = address.split("/");
  const field = data?.fields.find((known) => known.id === id) ?? (id === "add" ? undefined : data?.fields.at(0));
  const solved = field?.content?.problems.find((known) => known.id === inside);
  if (data && field && field.id === id && solved) {
    return <ProblemPage key={solved.id} data={data} field={field} solved={solved} update={setData} />;
  }
  return (
    <>
      <Head
        title={t("Lĩnh vực")}
        note={t("AI đang giải được bài toán nào trong nghề, bằng cách nào, và ai đã đo.")}
      />
      {problem === "no-session" ? <NoSession /> : problem && <Problem>{explain(problem)}</Problem>}
      {data && (
        <>
          <nav aria-label={t("Các lĩnh vực")} className="mt-5 mb-4 flex flex-wrap gap-2">
            {data.fields.map((known) => (
              <Chip
                key={known.id}
                href={`#/fields/${known.id}`}
                kind={known.content?.color ?? "view"}
                on={known === field}
                count={known.content?.problems.length}
              >
                {one(known.name)}
              </Chip>
            ))}
            {!inChat && (
              <Chip href="#/fields/add" on={id === "add"} only="app">
                {t("+ Thêm lĩnh vực")}
              </Chip>
            )}
          </nav>
          {id === "add" && <NewField data={data} update={setData} />}
          {id !== "add" && !field && <p className={SHEET}>{t("Chưa có lĩnh vực nào.")}</p>}
          {field && <OneField key={field.id} data={data} field={field} update={setData} />}
        </>
      )}
    </>
  );
}

type Props = { data: Fields; field: Field; update: (fields: Fields) => void };

function OneField({ data, field, update }: Props) {
  const { content } = field;
  const kept = new Set(data.saved.filter((saved) => saved.field_id === field.id).map((saved) => saved.problem.id));
  return (
    <>
      {field.waiting && <Doing work={data.working?.field_id === field.id ? data.working : null} />}
      {field.problem && !field.waiting && <Problem>{explainField(field.problem)}</Problem>}
      {content && (
        <>
          <Band field={field} content={content} />
          {READY.map(({ id, name, means }) => {
            const some = content.problems.filter((problem) => problem.ready === id);
            if (some.length === 0) return null;
            return (
              <section key={id} aria-labelledby={`ready-${id}`}>
                <h2 id={`ready-${id}`} className="mt-7 text-xl font-bold tracking-[-0.02em]">
                  {t(name)}
                </h2>
                <p className="mt-0.5 mb-3 text-sm text-muted">{t(means)}</p>
                <ul className="grid gap-3.5 @xl:grid-cols-2 @4xl:grid-cols-3">
                  {some.map((problem) => (
                    <li key={problem.id}>
                      <ProblemBox
                        href={`#/fields/${field.id}/${problem.id}`}
                        kind={content.color}
                        problem={problem}
                        kept={kept.has(problem.id)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
      {content && content.words.length > 0 && <FieldNews id={field.id} />}
      {!inChat && <Care field={field} update={update} />}
    </>
  );
}

function Band({ field, content }: { field: Field; content: NonNullable<Field["content"]> }) {
  const links = content.problems.flatMap((p) => p.ways.flatMap((way) => way.evidence.map((e) => e.link)));
  const facts = [
    { value: String(content.problems.length), name: t("bài toán") },
    { value: String(new Set(links.filter(Boolean)).size), name: t("nguồn") },
    ...(content.updated ? [{ value: shortDate(content.updated), name: t("cập nhật") }] : []),
  ];
  return (
    <div
      data-kind={content.color}
      className="mt-3.5 grid items-end gap-x-10 gap-y-5 rounded-card bg-kind-deep p-6 text-white @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:p-7"
    >
      <div>
        <h2 className="text-2xl leading-tight font-extrabold tracking-[-0.03em] @xl:text-[1.75rem]">
          <Say words={field.name} />
        </h2>
        <p className="mt-2 text-[1.0625rem] leading-relaxed">
          <Say words={content.verdict} />
        </p>
      </div>
      <dl className="flex gap-7">
        {facts.map(({ value, name }) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="text-sm text-white/87">{name}</dt>
            <dd className="text-3xl font-extrabold tracking-[-0.04em]">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type BoxProps = { href: string; kind: string; problem: Solved; kept?: boolean; above?: string; below?: ReactNode };

export function ProblemBox({ href, kind, problem, kept, above, below }: BoxProps) {
  const now = problem.ready === "now";
  const tools = new Set(problem.ways.flatMap((way) => way.tools.map((tool) => tool.name))).size;
  return (
    <a
      href={href}
      data-kind={kind}
      className={`flex h-full flex-col rounded-card p-5 wrap-anywhere transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${now ? "bg-kind-deep text-white" : "bg-paper"}`}
    >
      {above && <span className={`mb-2 text-[0.8125rem] font-semibold ${now ? "" : "text-kind"}`}>{above}</span>}
      <span className={`text-[1.75rem] leading-[1.1] font-extrabold tracking-[-0.04em] ${now ? "" : "text-kind"}`}>
        {one(problem.hook)}
      </span>
      <span className={`mt-1 text-[0.8125rem] ${now ? "text-white/87" : "text-muted"}`}>{one(problem.hook_note)}</span>
      <h3 className="mt-3.5 text-lg leading-snug font-bold tracking-[-0.015em]">
        <Say words={problem.title} />
      </h3>
      <span className="mt-1.5 mb-4 text-sm">{one(problem.about)}</span>
      <span
        className={`mt-auto flex flex-wrap justify-between gap-x-3 border-t pt-2.5 text-[0.8125rem] ${now ? "border-white/25 text-white/87" : "border-rule text-muted"}`}
      >
        {below ?? (
          <>
            <span>{t("{0} cách làm, {1} công cụ", problem.ways.length, tools)}</span>
            {kept && <span>{t("Đã lưu")}</span>}
          </>
        )}
      </span>
    </a>
  );
}

function FieldNews({ id }: { id: string }) {
  const { data } = useOnce(() => api.news(id), id);
  if (!data || data.length === 0) return null;
  return (
    <section aria-labelledby="field-news">
      <h2 id="field-news" className="mt-8 mb-3 text-xl font-bold tracking-[-0.02em]">
        {t("Tin gần đây hợp lĩnh vực này")}
      </h2>
      <div className={SHEET}>
        <NewsRows items={data} open={(item) => route.go(`#/news?link=${encodeURIComponent(item.link)}`)} />
      </div>
    </section>
  );
}

function Doing({ work }: { work: Work | null }) {
  return (
    <div className={`mb-3.5 ${SHEET}`}>
      <p className="text-xl font-bold">{t("AI đang tìm hiểu lĩnh vực này.")}</p>
      <p role="status" className="mt-1.5">
        {!work && t("Đang chờ tới lượt.")}
        {work?.step === "search" && t("Đang tìm bằng các cụm từ bạn đã duyệt.")}
        {work?.step === "read" && t("Đang đọc {0} trang.", work.total)}
        {work?.step === "write" &&
          (work.total ? t("Đang viết, xong {0} trên {1} bài toán.", work.done, work.total) : t("Đang chọn bài toán."))}
      </p>
      <progress
        aria-label={t("Tiến độ viết")}
        value={work?.step === "write" && work.total ? work.done : undefined}
        max={work?.total || undefined}
        className="mt-3 h-2 w-full max-w-md appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-good [&::-webkit-progress-bar]:bg-rule [&::-webkit-progress-value]:bg-good"
      />
      <p className="mt-3 text-sm text-muted">{t("Có thể mất vài phút. Bạn cứ sang trang khác, Pertune vẫn làm.")}</p>
    </div>
  );
}

/** Where a field came from, and keeping it up to date or taking it off. */
function Care({ field, update }: { field: Field; update: Props["update"] }) {
  const { busy, problem, run } = useAction();
  const [open, setOpen] = useState<"ask" | "delete">();
  const shipped = field.made === "pertune";
  const { content } = field;
  return (
    <section data-only="app" aria-label={t("Chăm sóc lĩnh vực")} className={`mt-8 ${SHEET}`}>
      <p className="text-sm text-muted">
        {shipped && t("Bộ có sẵn của Pertune, viết từ các nguồn có link ở từng bài toán.")}
        {field.made === "elsewhere" && t("Nhập từ file làm trong khung chat AI. Pertune chưa tự kiểm các số trong đó.")}
        {field.made === "here" && content && t("AI viết từ các nguồn có link ở từng bài toán, có thể sai hoặc sót ý.")}
        {field.made === "here" && content?.by && ` ${t("Model: {0}.", content.by)}`}
        {field.updated_at && ` ${t("Cập nhật lúc {0}.", moment(field.updated_at))}`}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          primary
          disabled={field.waiting}
          aria-expanded={open === "ask"}
          onClick={() => setOpen(open === "ask" ? undefined : "ask")}
        >
          {shipped ? t("Tìm bản mới hơn") : t("Cập nhật")}
        </Button>
        <Button aria-expanded={open === "delete"} onClick={() => setOpen(open === "delete" ? undefined : "delete")}>
          {t("Bỏ lĩnh vực này")}
        </Button>
      </div>
      {field.approved && (
        <div className="mt-4 max-w-md">
          <Switch
            label={t("Tự cập nhật mỗi tuần")}
            checked={field.auto}
            disabled={busy}
            onChange={(event) => {
              const auto = event.target.checked;
              void run(() => api.auto(field.id, auto), update);
            }}
          />
        </div>
      )}
      {open === "ask" && (
        <AskAgain
          field={field}
          done={(now) => {
            setOpen(undefined);
            update(now);
          }}
        />
      )}
      {open === "delete" && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          {shipped
            ? t("Cất khỏi trang này? Bạn lấy lại được ở mục Thêm lĩnh vực.")
            : t("Xoá nội dung và cụm từ của lĩnh vực này? Bài toán đã lưu trong Kho vẫn còn.")}
          <Button disabled={busy} onClick={() => void run(() => api.remove(field.id), (now) => {
            update(now);
            route.replace("#/fields");
          })}>
            {shipped ? t("Cất đi") : t("Xoá")}
          </Button>
          <Button onClick={() => setOpen(undefined)}>{t("Giữ lại")}</Button>
        </div>
      )}
      {problem && <Problem>{explainField(problem)}</Problem>}
      {!content && !field.waiting && !field.problem && (
        <p className="mt-3">
          {t("Chưa có nội dung.")} <Link href="#/fields/add">{t("Thêm lĩnh vực")}</Link>
        </p>
      )}
    </section>
  );
}
