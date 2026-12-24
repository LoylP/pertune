import { inChat } from "#host";
import { fields, type Fields } from "../api/fields";
import { type Board, news } from "../api/news";
import { Head } from "../Head";
import { t } from "../language";
import { NoSession } from "../NoSession";
import { one } from "../Say";
import { Link, Problem, SHEET } from "../ui";
import { useOnce } from "../useOnce";
import { Progress } from "./Progress";
import { boardName, boardNote, dateOnly, explain, score } from "./text";
import { lastEnd, usePipelines } from "./usePipelines";

type Ranked = Board["ranked"][number];

/** Pick the work, see who leads, by how much, and which of them the user can already use. */
export function Rankings({ address }: { address: string }) {
  const state = usePipelines();
  const ended = lastEnd(state.get("rankings"));
  const { data: boards, problem } = useOnce(news.rankings, ended);
  const { data: known } = useOnce(fields.list);

  const wanted = address.split("/")[2];
  const board = boards?.find(({ id }) => id === wanted) ?? boards?.[0];
  return (
    <>
      <Head
        title={t("Model mạnh")}
        note={t("Chọn việc bạn cần làm để biết model nào đang đứng đầu.")}
      />
      {problem === "no-session" ? (
        <NoSession />
      ) : (
        <>
          <Progress id="rankings" state={state} action={t("Tải lại bảng")} />
          {problem && <Problem>{explain(problem)}</Problem>}
          {boards && board && (
            <>
              <nav aria-label={t("Loại việc")} className="mt-5 grid grid-cols-2 gap-2.5 @xl:grid-cols-4 @4xl:grid-cols-7">
                {boards.map((other) => (
                  <a
                    key={other.id}
                    href={`#/models/${other.id}`}
                    aria-current={other === board ? "page" : undefined}
                    className="flex flex-col rounded-xl bg-paper px-3.5 py-3 wrap-anywhere transition-colors hover:bg-rule aria-[current=page]:bg-ink aria-[current=page]:text-paper motion-reduce:transition-none"
                  >
                    <span className="text-xs">{boardName(other)}</span>
                    <strong className="mt-1 text-sm leading-snug">{other.ranked[0]?.model ?? t("Chưa có bảng này.")}</strong>
                  </a>
                ))}
              </nav>
              <OneBoard board={board} fields={known} />
            </>
          )}
        </>
      )}
    </>
  );
}

function OneBoard({ board, fields: known }: { board: Board; fields: Fields | undefined }) {
  const { ranked } = board;
  return (
    <>
      {ranked.length >= 3 && (
        <ol aria-label={t("Ba model đứng đầu")} className="mt-3.5 grid gap-3.5 @2xl:grid-cols-3">
          {ranked.slice(0, 3).map((row, at) => (
            <li
              key={row.model}
              data-kind="model"
              className={`flex flex-col rounded-card p-5 wrap-anywhere ${at === 0 ? "bg-kind-deep text-white" : "bg-paper"}`}
            >
              <span className={`text-[2rem] leading-none font-extrabold tracking-[-0.04em] ${at === 0 ? "" : "text-kind"}`}>
                {row.rank}
              </span>
              <strong className="mt-2.5 text-xl leading-tight font-extrabold tracking-[-0.02em]">{row.model}</strong>
              <span className="mt-0.5 mb-3 text-sm">
                {row.organization}, {t("{0} điểm", score(row.score))}
              </span>
              {!inChat && (
                <span data-only="app" className="mt-auto text-sm font-semibold">
                  <Usable row={row} />
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      <section aria-labelledby="board" className={`mt-3.5 ${SHEET}`}>
        <h2 id="board" className="text-xl font-extrabold tracking-[-0.02em]">
          {boardName(board)}
        </h2>
        <p className="mt-1 text-sm text-muted">{boardNote(board)}</p>
        {board.old && (
          <p className="mt-2 text-sm text-alert">
            {t("Nguồn công bố bảng này đã hơn 30 ngày, nên có thể đã cũ.")}
          </p>
        )}
        {board.problem && (
          <Problem>
            {t("Lần tải gần nhất bị lỗi.")} {explain(board.problem)}
            {ranked.length > 0 && ` ${t("Đây là bảng của lần trước.")}`}
          </Problem>
        )}
        {ranked.length === 0 ? <p className="mt-4">{t("Chưa có bảng này.")}</p> : <Table ranked={ranked} />}
        <p className="mt-4 text-sm text-muted">
          {t("Nguồn:")}{" "}
          <Link href={board.page} target="_blank" rel="noreferrer">
            {board.source}
          </Link>
          {board.license && `, ${t("giấy phép {0}", board.license)}`}.{" "}
          {board.published
            ? t("Công bố ngày {0}.", dateOnly(Date.parse(`${board.published}T12:00:00`) / 1000))
            : board.fetched_at !== null &&
              t("Nguồn không ghi ngày công bố, lấy về ngày {0}.", dateOnly(board.fetched_at))}
        </p>
        <UsedBy id={board.id} fields={known} />
      </section>
    </>
  );
}

function Table({ ranked }: { ranked: Ranked[] }) {
  const [first, last] = [ranked[0]?.score ?? 0, ranked.at(-1)?.score ?? 0];
  const behind = (row: Ranked) => first - row.score;
  const share = (row: Ranked) => (first === last ? 0 : Math.max(1, (behind(row) / (first - last)) * 100));
  return (
    <table className="mt-4 w-full">
      <thead className="border-b border-rule text-sm text-muted">
        <tr>
          <th className="w-10 py-2 text-left font-medium">{t("Hạng")}</th>
          <th className="py-2 pl-3 text-left font-medium">Model</th>
          <th className="w-[38%] py-2 pl-4 text-left font-medium @max-xl:hidden">{t("Kém hạng 1 bao nhiêu")}</th>
          <th className="py-2 pl-3 text-right font-medium">{t("Điểm")}</th>
        </tr>
      </thead>
      <tbody>
        {ranked.map((row, at) => (
          <tr key={`${row.rank} ${row.model}`} className="border-b border-rule transition-colors last:border-0 hover:bg-soft">
            <td className="py-3 align-top text-lg leading-snug font-extrabold tabular-nums">{row.rank}</td>
            <th scope="row" className="py-3 pl-3 text-left align-top font-semibold wrap-anywhere">
              {row.model}
              <span className="block text-sm font-normal text-muted">
                {row.organization}
                {!inChat && at >= 3 && row.usable && `, ${t("dùng được qua {0}", row.usable.provider)}`}
              </span>
            </th>
            <td className="py-3 pl-4 align-top text-sm @max-xl:hidden">
              {at === 0 || behind(row) === 0 ? (
                <span className="font-semibold text-good">{t("Dẫn đầu")}</span>
              ) : (
                <span className="flex items-center gap-2.5 pt-0.5" data-kind="model">
                  <span aria-hidden="true" className="flex-1">
                    <span className="block h-2.5 rounded-r-[4px] bg-kind" style={{ width: `${share(row)}%` }} />
                  </span>
                  <span className="w-14 text-right text-muted tabular-nums">−{score(behind(row))}</span>
                </span>
              )}
            </td>
            <td className="py-3 pl-3 text-right align-top tabular-nums">{score(row.score)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Usable({ row }: { row: Ranked }) {
  if (row.usable) return t("Dùng được qua {0} đang nối", row.usable.provider);
  return (
    <>
      {t("Chưa nối.")} <Link href="#/settings/ai">{t("Nối trong Settings")}</Link>
    </>
  );
}

function UsedBy({ id, fields: known }: { id: string; fields: Fields | undefined }) {
  const problems = (known?.fields ?? []).flatMap((field) =>
    (field.content?.problems ?? [])
      .filter((problem) => problem.ways.some((way) => way.skill === id))
      .map((problem) => ({ field, problem })),
  );
  if (problems.length === 0) return null;
  return (
    <>
      <h3 className="mt-5 text-sm font-semibold">{t("Bài toán cần loại model này")}</h3>
      <ul className="mt-2 flex flex-wrap gap-2 text-sm">
        {problems.slice(0, 8).map(({ field, problem }) => (
          <li key={`${field.id} ${problem.id}`}>
            <a href={`#/fields/${field.id}/${problem.id}`} className="block rounded-lg bg-soft px-3 py-1.5 hover:bg-rule">
              {one(problem.title)} <span className="text-muted">{one(field.name)}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
