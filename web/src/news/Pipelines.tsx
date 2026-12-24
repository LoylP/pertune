import type { Pipeline } from "../api/news";
import { news } from "../api/news";
import { Button, Check, Link, Problem } from "../ui";
import { useAction } from "../useAction";
import { explain, moment, PIPELINES, runText } from "./text";
import { type PipelinesState, usePipelines } from "./usePipelines";

export function PipelinesPage() {
  const state = usePipelines();
  const pipelines = (["news", "rankings", "cards"] as const).map(state.get).filter((found) => found !== undefined);
  return (
    <>
      <Link href="#/settings">Settings</Link>
      <h1 className="mt-4 text-2xl font-semibold">Pipeline</h1>
      <p className="mt-2 text-base text-muted">
        Những việc Pertune tự làm khi đang mở. Tắt Pertune thì không có gì chạy.
      </p>
      {state.problem && <Problem>{explain(state.problem)}</Problem>}
      {pipelines.map((pipeline) => (
        <Row key={pipeline.id} pipeline={pipeline} state={state} />
      ))}
    </>
  );
}

function Row({ pipeline, state }: { pipeline: Pipeline; state: PipelinesState }) {
  const { busy, problem, run } = useAction();
  const { id, runs, problems } = pipeline;
  const { name, does } = PIPELINES[id];
  const last = runs[0];
  return (
    <section aria-labelledby={id} className="mt-10 border-t border-rule pt-4">
      <h2 id={id} className="text-xl font-semibold">
        {name}
      </h2>
      <p className="mt-1 text-base">{does} {id !== "cards" && "Không dùng AI, chi phí 0 đồng."}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Check
          label={`Tự chạy mỗi ${pipeline.every_hours} giờ`}
          checked={pipeline.enabled}
          disabled={busy}
          onChange={(event) => {
            const enabled = event.target.checked;
            void run(() => news.changePipeline(id, enabled), (data) => state.take({ data }));
          }}
        />
        <Button
          disabled={!pipeline.enabled}
          aria-disabled={pipeline.running}
          onClick={() => void state.run(id)}
        >
          Chạy lại
        </Button>
      </div>
      <p className="mt-3 text-base" role="status">
        {last ? `Lần chạy cuối, ${moment(last.started_at)}: ${runText(id, last)}.` : "Chưa chạy lần nào."}
      </p>
      {problems.length > 0 && (
        <ul className="mt-2 text-base" aria-label={`Lỗi của ${name}`}>
          {problems.map((part) => (
            <li key={part.name} className="text-alert">
              {part.name}: {explain(part.problem)}
            </li>
          ))}
        </ul>
      )}
      {runs.length > 1 && (
        <details className="mt-3 text-base">
          <summary className="cursor-pointer underline underline-offset-4">
            {runs.length} lần chạy gần nhất
          </summary>
          <ul className="mt-2">
            {runs.map((past) => (
              <li key={past.started_at} className="border-b border-rule py-1">
                {runText(id, past)}
                <span className="block text-muted">
                  {moment(past.started_at)}
                  {past.seconds !== null && `, mất ${past.seconds.toLocaleString("vi-VN")} giây`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </section>
  );
}
