import { useState } from "react";

import { type Evidence, type Field, type Fields, fields as api, type Problem as Solved, type Way } from "../api/fields";
import { type Board, news } from "../api/news";
import { Head } from "../Head";
import { t } from "../language";
import { one, Say, type Told } from "../Say";
import { Button, Link, Problem, SHEET } from "../ui";
import { useAction } from "../useAction";
import { useOnce } from "../useOnce";
import { boardName } from "../news/text";
import { explainField } from "./Fields";
import { LEVELS, READY } from "./text";

type Props = { data: Fields; field: Field; solved: Solved; update: (fields: Fields) => void };

/** One problem: what it is worth, how to do it, with what, and who measured that. */
export function ProblemPage({ data, field, solved, update }: Props) {
  const { busy, problem, run } = useAction();
  const { data: boards } = useOnce(news.rankings);
  const [at, setAt] = useState(0);
  const way = solved.ways[at] ?? solved.ways[0];
  const kept = data.saved.some((saved) => saved.field_id === field.id && saved.problem.id === solved.id);
  const ready = READY.find(({ id }) => id === solved.ready);
  const { content } = field;
  return (
    <>
      <Head title={<span className="text-base font-semibold tracking-normal">
        <Link href={`#/fields/${field.id}`}>← {one(field.name)}</Link>
      </span>} />
      <article className="wrap-anywhere">
        <header
          data-kind={content?.color}
          className="mt-4 grid gap-x-10 gap-y-6 rounded-card bg-kind-deep p-6 text-white @2xl:grid-cols-[1.5fr_1fr] @2xl:p-8"
        >
          <div>
            <p className="text-sm font-semibold">{ready && t(ready.name)}</p>
            <h2 className="mt-2 text-2xl leading-[1.16] font-extrabold tracking-[-0.03em] @2xl:text-[2rem]">
              <Say words={solved.title} />
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed">
              <Say words={solved.advice} />
            </p>
          </div>
          <p className="self-end">
            <strong className="block text-[2.5rem] leading-none font-extrabold tracking-[-0.045em]">{one(solved.hook)}</strong>
            <span className="mt-2 block text-sm">
              <Say words={solved.hook_note} />
            </span>
          </p>
        </header>
        <div className="mt-3.5 grid gap-3.5 @2xl:grid-cols-2">
          <Points title={t("AI làm tốt")} points={solved.good} sign="+" color="text-good" />
          <Points title={t("Cần cẩn thận")} points={solved.careful} sign="!" color="text-alert" />
        </div>
        <h3 className="mt-8 mb-3 text-xl font-bold tracking-[-0.02em]">{t("Cách làm")}</h3>
        <div className="grid items-start gap-3.5 @3xl:grid-cols-[17rem_minmax(0,1fr)]">
          <div role="group" aria-label={t("Chọn cách làm")} className="grid gap-2">
            {solved.ways.map((other, index) => (
              <button
                key={index}
                type="button"
                aria-pressed={other === way}
                onClick={() => setAt(index)}
                className="cursor-pointer rounded-xl bg-paper px-4 py-3 text-left transition-colors hover:bg-rule aria-pressed:bg-ink aria-pressed:text-paper motion-reduce:transition-none"
              >
                <span className="block font-bold">{one(other.title)}</span>
                <span className="mt-0.5 block text-sm">{one(other.when)}</span>
              </button>
            ))}
          </div>
          {way && <OneWay way={way} boards={boards} />}
        </div>
      </article>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button
          primary
          disabled={busy}
          aria-pressed={kept}
          onClick={() => void run(() => api.save(field.id, solved.id, !kept), update)}
        >
          {kept ? t("Bỏ khỏi Kho") : t("Lưu vào Kho")}
        </Button>
        {content?.by && (
          <span className="text-sm text-muted">
            {t("AI viết từ các nguồn trên, ngày {0}. Có thể sai hoặc sót ý.", content.updated.split("-").reverse().join("/"))}
          </span>
        )}
      </div>
      {problem && <Problem>{explainField(problem)}</Problem>}
    </>
  );
}

function Points(props: { title: string; points: Told[]; sign: string; color: string }) {
  if (props.points.length === 0) return null;
  return (
    <section className={SHEET}>
      <h3 className="font-bold">{props.title}</h3>
      <ul className="mt-3 grid gap-2.5">
        {props.points.map((point, index) => (
          <li key={index} className="grid grid-cols-[1.25rem_1fr]">
            <span aria-hidden="true" className={`font-bold ${props.color}`}>
              {props.sign}
            </span>
            <span>
              <Say words={point} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const PART = "mt-6 mb-2.5 text-sm font-semibold text-muted first:mt-0";
const TILES = "grid gap-2.5 @sm:grid-cols-2 @3xl:grid-cols-3";

function OneWay({ way, boards }: { way: Way; boards: Board[] | undefined }) {
  const board = boards?.find(({ id }) => id === way.skill);
  return (
    <div className={`@container ${SHEET}`}>
      <h4 className={PART}>{t("Phương pháp")}</h4>
      <ol className="grid gap-3">
        {way.steps.map((step, index) => (
          <li key={index} className="grid grid-cols-[2rem_1fr] items-baseline">
            <span aria-hidden="true" className="text-lg font-extrabold">
              {index + 1}
            </span>
            <span>
              <Say words={step} />
            </span>
          </li>
        ))}
      </ol>
      <h4 className={PART}>{t("Công cụ")}</h4>
      {way.tools.length === 0 ? (
        <p>{t("Các nguồn không nhắc công cụ cụ thể nào.")}</p>
      ) : (
        <ul className={TILES}>
          {way.tools.map((tool) => (
            <li key={tool.name} className="rounded-xl bg-soft px-3.5 py-3">
              <strong className="block">{tool.name}</strong>
              <span className="text-sm">
                <Say words={tool.note} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <h4 className={PART}>{t("Model AI đang mạnh nhất cho việc này")}</h4>
      {board && board.ranked.length > 0 ? (
        <>
          <ol className={TILES}>
            {board.ranked.slice(0, 3).map((row) => (
              <li key={row.model} className="rounded-xl bg-soft px-3.5 py-3">
                <strong className="block">
                  {row.rank}. {row.model}
                </strong>
                <span className="text-sm">{row.organization}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-sm text-muted">
            {t("Theo bảng {0}, tự đổi khi bảng đổi.", boardName(board))}{" "}
            <Link href={`#/models/${board.id}`}>{t("Xem bảng")}</Link>
          </p>
        </>
      ) : (
        <p>
          {t("Chưa tải bảng xếp hạng.")} <Link href="#/models">{t("Model mạnh")}</Link>
        </p>
      )}
      <h4 className={PART}>{t("Ai đã đo")}</h4>
      <ul className="grid gap-3">
        {way.evidence.map((entry, index) => (
          <Measured key={index} evidence={entry} />
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted">{t("Số đo của người khác chỉ là gợi ý. Hãy thử trên việc thật của bạn.")}</p>
    </div>
  );
}

function Measured({ evidence }: { evidence: Evidence }) {
  const { level, says, source, date, link } = evidence;
  const good = level === "independent" || level === "project";
  return (
    <li className="grid gap-x-5 gap-y-1 border-t border-rule pt-3 @lg:grid-cols-[10rem_minmax(0,1fr)]">
      <span className={`text-sm font-semibold ${good ? "text-good" : "text-alert"}`}>{t(LEVELS[level])}</span>
      <span>
        <Say words={says} />
        {link && (
          <span className="mt-1 block text-sm">
            <Link href={link} target="_blank" rel="noreferrer">
              {source}
            </Link>
            <span className="text-muted">, {date ? date.split("-").reverse().join("/") : t("không ghi ngày")}</span>
          </span>
        )}
      </span>
    </li>
  );
}
