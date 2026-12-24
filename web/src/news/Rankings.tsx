import { useEffect, useState } from "react";

import { type Board, news } from "../api/news";
import { NoSession } from "../NoSession";
import { Link, Problem, Title } from "../ui";
import { Progress } from "./Progress";
import { dateOnly, explain, score } from "./text";
import { lastEnd, usePipelines } from "./usePipelines";

export function Rankings({ address }: { address: string }) {
  const state = usePipelines();
  const [boards, setBoards] = useState<Board[]>();
  const [problem, setProblem] = useState<string>();
  const ended = lastEnd(state.get("rankings"));

  useEffect(() => {
    void news.rankings().then((result) => {
      setProblem(result.problem);
      if (result.data) setBoards(result.data);
    });
  }, [ended]);

  const wanted = address.split("/")[2];
  const board = boards?.find(({ id }) => id === wanted) ?? boards?.[0];
  return (
    <>
      <Title>Model mạnh</Title>
      {problem === "no-session" ? (
        <NoSession />
      ) : (
        <>
          <Progress id="rankings" state={state} action="Tải lại bảng" />
          {problem && <Problem>{explain(problem)}</Problem>}
          {boards && board && (
            <>
              <nav aria-label="Loại việc" className="mt-6 flex flex-wrap gap-1.5">
                {boards.map(({ id, title }) => (
                  <a
                    key={id}
                    href={`#/models/${id}`}
                    aria-current={id === board.id ? "page" : undefined}
                    className="rounded-lg px-3 py-1.5 text-[0.9375rem] font-medium text-muted transition-colors hover:bg-soft hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:font-semibold aria-[current=page]:text-paper motion-reduce:transition-none"
                  >
                    {title}
                  </a>
                ))}
              </nav>
              <Ranking board={board} />
            </>
          )}
        </>
      )}
    </>
  );
}

function Ranking({ board }: { board: Board }) {
  return (
    <section aria-labelledby="board" className="mt-8">
      <h2 id="board" className="text-xl font-extrabold tracking-[-0.02em]">
        {board.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{board.note}</p>
      {board.old && (
        <p className="mt-2 text-sm text-alert">
          Nguồn công bố bảng này đã hơn 30 ngày, nên có thể đã cũ.
        </p>
      )}
      {board.problem && (
        <Problem>
          Lần tải gần nhất bị lỗi. {explain(board.problem)}
          {board.ranked.length > 0 && " Đây là bảng của lần trước."}
        </Problem>
      )}
      {board.ranked.length === 0 ? (
        <p className="mt-4">Chưa có bảng này.</p>
      ) : (
        <table className="mt-4 w-full">
          <thead className="border-b border-rule text-sm text-muted">
            <tr>
              <th className="w-12 py-2 text-left font-medium">Hạng</th>
              <th className="py-2 pl-4 text-left font-medium">Model</th>
              <th className="py-2 pl-3 text-right font-medium">Điểm</th>
            </tr>
          </thead>
          <tbody>
            {board.ranked.map((row) => (
              <tr key={`${row.rank} ${row.model}`} className="border-b border-rule">
                <td className="py-3 align-top text-xl leading-snug font-extrabold tabular-nums">{row.rank}</td>
                <th scope="row" className="py-3 pl-4 text-left align-top font-semibold wrap-anywhere">
                  {row.model}
                  <span className="block text-sm font-normal text-muted">{row.organization}</span>
                </th>
                <td className="py-3 pl-3 text-right align-top tabular-nums">{score(row.score)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-3 text-sm text-muted">
        Nguồn:{" "}
        <Link href={board.page} target="_blank" rel="noreferrer">
          {board.source}
        </Link>
        , giấy phép {board.license}.{" "}
        {board.published
          ? `Công bố ngày ${dateOnly(Date.parse(`${board.published}T12:00:00`) / 1000)}.`
          : board.fetched_at !== null &&
            `Nguồn không ghi ngày công bố, Pertune tải ngày ${dateOnly(board.fetched_at)}.`}
      </p>
    </section>
  );
}
