import { useState } from "react";

import type { Evidence, Field, Problem as Solved, Way } from "../api/fields";
import { type Board, news } from "../api/news";
import { one, t, type Told } from "../language";
import { ToTask } from "../news/NewsPage";
import { boardName } from "../news/text";
import { Chip, Link } from "../ui";
import { useOnce } from "../useOnce";
import { LEVELS, READY } from "./text";

/** One problem: what it is worth, how to do it, with what, and who measured that. */
export function ProblemPage({ field, solved }: { field: Field; solved: Solved }) {
  const { data: boards } = useOnce(news.rankings);
  const [at, setAt] = useState(0);
  const way = solved.ways[at] ?? solved.ways[0];
  const ready = READY.find(({ id }) => id === solved.ready);
  const { content } = field;
  const source = way?.evidence.find(({ link }) => /^https?:/.test(link));
  return (
    <article className="mt-5 wrap-anywhere">
      <Link href={`#/news/ways/${field.id}`}>{t("Về {0}", one(field.name))}</Link>
      <h2 className="mt-4 text-2xl leading-tight tracking-[-0.02em]">{one(solved.title)}</h2>
      <p className="soft small mt-1">{ready && t(ready.name)}</p>
      <p className="mt-4 text-lg leading-relaxed">{one(solved.advice)}</p>
      <p className="mt-3">
        <strong className="text-xl font-semibold text-pine">{one(solved.hook)}</strong> {one(solved.hook_note)}
      </p>
      <div className="mt-5">
        <ToTask title={t("Thử: {0}", one(solved.title))} link={source?.link ?? null} link_title={source?.source ?? ""} />
      </div>
      <div className="mt-7 grid gap-x-8 gap-y-6 @2xl:grid-cols-2">
        <Points title={t("AI làm tốt")} points={solved.good} sign="+" color="text-pine" />
        <Points title={t("Cần cẩn thận")} points={solved.careful} sign="!" color="text-late" />
      </div>
      <section aria-labelledby="ways" className="mt-8 border-t border-rule pt-5">
        <h3 id="ways" className="text-lg font-semibold">
          {t("Cách làm")}
        </h3>
        {solved.ways.length > 1 && (
          <div role="group" aria-label={t("Chọn cách làm")} className="mt-2 -ml-2.5 flex flex-wrap gap-1">
            {solved.ways.map((other, index) => (
              <Chip key={index} on={other === way} onClick={() => setAt(index)}>
                {one(other.title)}
              </Chip>
            ))}
          </div>
        )}
        {way && <OneWay way={way} boards={boards} />}
      </section>
      {content?.by && (
        <p className="soft small mt-6">
          {t("AI viết từ các nguồn trên, ngày {0}. Có thể sai hoặc sót ý.", content.updated.split("-").reverse().join("/"))}
        </p>
      )}
    </article>
  );
}

function Points(props: { title: string; points: Told[]; sign: string; color: string }) {
  if (props.points.length === 0) return null;
  return (
    <section>
      <h3 className="font-semibold">{props.title}</h3>
      <ul className="mt-3 grid gap-2.5">
        {props.points.map((point, index) => (
          <li key={index} className="grid grid-cols-[1.25rem_1fr]">
            <span aria-hidden="true" className={`font-bold ${props.color}`}>
              {props.sign}
            </span>
            <span>
              {one(point)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const PART = "mt-6 mb-2.5 text-sm font-semibold text-muted ";
const TILES = "grid gap-2.5 @sm:grid-cols-2 @3xl:grid-cols-3";

function OneWay({ way, boards }: { way: Way; boards: Board[] | undefined }) {
  const board = boards?.find(({ id }) => id === way.skill);
  return (
    <div className="@container mt-4">
      <p>{one(way.when)}</p>
      <h4 className={PART}>{t("Phương pháp")}</h4>
      <ol className="grid gap-3">
        {way.steps.map((step, index) => (
          <li key={index} className="grid grid-cols-[2rem_1fr] items-baseline">
            <span aria-hidden="true" className="text-lg font-semibold text-pine">
              {index + 1}
            </span>
            <span>
              {one(step)}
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
                {one(tool.note)}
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
            <Link href={`#/settings/models/${board.id}`}>{t("Xem bảng")}</Link>
          </p>
        </>
      ) : (
        <p>
          {t("Chưa tải bảng xếp hạng.")} <Link href="#/settings/models">{t("Model mạnh")}</Link>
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
      <span className={`text-sm font-semibold ${good ? "text-pine" : "text-late"}`}>{t(LEVELS[level])}</span>
      <span>
        {one(says)}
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
