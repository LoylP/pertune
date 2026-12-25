import { useEffect, useState } from "react";

import { type Field, type Fields, fields as api, type Problem as Solved, type Work } from "../api/fields";
import { one, t } from "../language";
import { ToTask } from "../news/NewsPage";
import { explain, moment, shortDate } from "../news/text";
import { route } from "../route";
import { Button, Chip, Link, Problem } from "../ui";
import { useAction } from "../useAction";
import { useOnce } from "../useOnce";
import { AskAgain, NewField } from "./AskFor";
import { ProblemPage } from "./ProblemPage";
import { explainField, READY } from "./text";

const WHILE_WORKING_MS = 2000;

/** What AI can do for a trade: its problems, how to solve them, and who measured it. */
export function FieldsPage({ address }: { address: string }) {
  const { data, setData, problem } = useOnce(api.list);
  const working = data?.fields.some((field) => field.waiting) || data?.working;

  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => void api.list().then((now) => now.data && setData(now.data)), WHILE_WORKING_MS);
    return () => clearInterval(timer);
  }, [working, setData]);

  const [, , , id, inside] = address.split("/");
  const field = data?.fields.find((known) => known.id === id) ?? (id === "add" ? undefined : data?.fields.at(0));
  const solved = field?.id === id ? field?.content?.problems.find((known) => known.id === inside) : undefined;
  if (field && solved) return <ProblemPage key={solved.id} field={field} solved={solved} />;
  return (
    <>
      <p className="soft mt-1">{t("Cách dùng AI cho từng nghề, mỗi cách có nguồn và ghi rõ ai đã đo.")}</p>
      {problem && <Problem>{explain(problem)}</Problem>}
      {data && (
        <>
          <nav aria-label={t("Các lĩnh vực")} className="mt-4 mb-5 flex flex-wrap gap-1">
            {data.fields.map((known) => (
              <Chip key={known.id} href={`#/news/ways/${known.id}`} on={known === field}>
                {one(known.name)}
              </Chip>
            ))}
            <Chip href="#/news/ways/add" on={id === "add"}>
              {t("+ Thêm lĩnh vực")}
            </Chip>
          </nav>
          {id === "add" && <NewField data={data} update={setData} />}
          {id !== "add" && !field && <p>{t("Chưa có lĩnh vực nào.")}</p>}
          {field && <OneField key={field.id} data={data} field={field} update={setData} />}
        </>
      )}
    </>
  );
}

type Props = { data: Fields; field: Field; update: (fields: Fields) => void };

function OneField({ data, field, update }: Props) {
  const { content } = field;
  const links = content?.problems.flatMap((p) => p.ways.flatMap((way) => way.evidence.map((e) => e.link))) ?? [];
  return (
    <>
      {field.waiting && <Doing work={data.working?.field_id === field.id ? data.working : null} />}
      {field.problem && !field.waiting && <Problem>{explainField(field.problem)}</Problem>}
      {content && (
        <>
          <p className="text-lg leading-relaxed">{one(content.verdict)}</p>
          <p className="soft small mt-2">
            {t("{0} bài toán, {1} nguồn", content.problems.length, new Set(links.filter(Boolean)).size)}
            {content.updated && `, ${t("cập nhật {0}", shortDate(content.updated))}`}
          </p>
          {READY.map(({ id, name, means }) => {
            const some = content.problems.filter((problem) => problem.ready === id);
            if (some.length === 0) return null;
            return (
              <section key={id} aria-labelledby={`ready-${id}`} className="mt-7">
                <h2 id={`ready-${id}`}>{t(name)}</h2>
                <p className="soft small mb-1">{t(means)}</p>
                <ul>
                  {some.map((problem) => (
                    <li key={problem.id} className="nw">
                      <ProblemLink href={`#/news/ways/${field.id}/${problem.id}`} problem={problem} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
      {content && content.words.length > 0 && <FieldNews id={field.id} />}
      <Care field={field} update={update} />
    </>
  );
}

function ProblemLink({ href, problem }: { href: string; problem: Solved }) {
  return (
    <a href={href}>
      <span className="t wrap-anywhere">{one(problem.title)}</span>
      <span className="small">{one(problem.about)}</span>
      <span className="small soft">
        {one(problem.hook)} {one(problem.hook_note)}
      </span>
    </a>
  );
}

function FieldNews({ id }: { id: string }) {
  const { data } = useOnce(() => api.news(id), id);
  if (!data || data.length === 0) return null;
  return (
    <section aria-labelledby="field-news" className="mt-8">
      <h2 id="field-news">{t("Tin gần đây hợp lĩnh vực này")}</h2>
      <ul>
        {data.map((item) => (
          <li key={item.link} className="border-b border-rule py-3 last:border-0">
            <a className="font-semibold wrap-anywhere hover:underline" href={item.link} target="_blank" rel="noreferrer">
              {item.title}
            </a>
            <span className="small soft block">{item.sources.join(", ")}</span>
            <div className="mt-2">
              <ToTask title={t("Đọc và thử: {0}", item.title)} link={item.link} link_title={item.title} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Doing({ work }: { work: Work | null }) {
  return (
    <div className="mb-5 rounded-card bg-soft p-5">
      <p className="text-lg font-semibold">{t("AI đang tìm hiểu lĩnh vực này.")}</p>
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
        className="mt-3 h-2 w-full max-w-md appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-pine [&::-webkit-progress-bar]:bg-rule [&::-webkit-progress-value]:bg-pine"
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
    <section aria-label={t("Chăm sóc lĩnh vực")} className="mt-8 border-t border-rule pt-5">
      <p className="text-sm text-muted">
        {shipped && t("Bộ có sẵn của Pertune, viết từ các nguồn có link ở từng bài toán.")}
        {field.made === "elsewhere" && t("Nhập từ file ở bản trước. Pertune chưa tự kiểm các số trong đó.")}
        {field.made === "here" && content && t("AI viết từ các nguồn có link ở từng bài toán, có thể sai hoặc sót ý.")}
        {field.made === "here" && content?.by && ` ${t("Model: {0}.", content.by)}`}
        {field.updated_at && ` ${t("Cập nhật lúc {0}.", moment(field.updated_at))}`}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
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
            : t("Xoá nội dung và cụm từ của lĩnh vực này? Bài toán đã lưu ở bản trước vẫn còn trong Settings, mục Dữ liệu cũ.")}
          <Button disabled={busy} onClick={() => void run(() => api.remove(field.id), (now) => {
            update(now);
            route.replace("#/news/ways");
          })}>
            {shipped ? t("Cất đi") : t("Xoá")}
          </Button>
          <Button onClick={() => setOpen(undefined)}>{t("Giữ lại")}</Button>
        </div>
      )}
      {problem && <Problem>{explainField(problem)}</Problem>}
      {!content && !field.waiting && !field.problem && (
        <p className="mt-3">
          {t("Chưa có nội dung.")} <Link href="#/news/ways/add">{t("Thêm lĩnh vực")}</Link>
        </p>
      )}
    </section>
  );
}
