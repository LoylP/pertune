import type { Pipeline } from "../api/news";
import { news } from "../api/news";
import { Button, Link, Panel, Problem, Switch } from "../ui";
import { useAction } from "../useAction";
import { explain, moment, PIPELINES, runText, sourceName } from "./text";
import { type PipelinesState, usePipelines } from "./usePipelines";
import { locale, t } from "../language";

export function PipelinesPage() {
  const state = usePipelines();
  const pipelines = (["news", "rankings", "fields"] as const).map(state.get).filter((found) => found !== undefined);
  return (
    <>
      <Link href="#/settings/news/sources">{t("Nguồn tin")}</Link>
      <h2 className="mt-4 text-xl">{t("Pipeline")}</h2>
      <p className="mt-2 mb-7 text-sm text-muted">{t("Những việc Pertune tự làm khi đang mở. Tắt Pertune thì không có gì chạy.")}</p>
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
    <Panel
      id={id}
      title={t(name)}
      note={id === "fields" ? t(does) : `${t(does)} ${t("Không dùng AI, chi phí 0 đồng.")}`}
    >
      <Switch
        label={pipeline.every_hours === null ? t("Cho phép chạy khi bạn bấm") : t("Tự chạy mỗi {0} giờ", pipeline.every_hours)}
        checked={pipeline.enabled}
        disabled={busy}
        onChange={(event) => {
          const enabled = event.target.checked;
          void run(() => news.changePipeline(id, enabled), (data) => state.take({ data }));
        }}
      />
      {pipeline.every_hours !== null && (
        <div className="mt-3">
          <Button disabled={!pipeline.enabled} aria-disabled={pipeline.running} onClick={() => void state.run(id)}>
            {t("Chạy lại")}
          </Button>
        </div>
      )}
      <p className="mt-3 text-sm" role="status">
        {last ? t("Lần chạy cuối, {0}: {1}.", moment(last.started_at), runText(id, last)) : t("Chưa chạy lần nào.")}
      </p>
      {problems.length > 0 && (
        <ul className="mt-2 text-sm" aria-label={t("Lỗi của {0}", t(name))}>
          {problems.map((part) => (
            <li key={part.name} className="text-alert">
              {sourceName(part.name)}: {explain(part.problem)}
            </li>
          ))}
        </ul>
      )}
      {runs.length > 1 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer underline underline-offset-4">{t("{0} lần chạy gần nhất", runs.length)}</summary>
          <ul className="mt-2">
            {runs.map((past) => (
              <li key={past.started_at} className="border-b border-rule py-1">
                {runText(id, past)}
                <span className="block text-muted">
                  {moment(past.started_at)}
                  {past.seconds !== null && t(", mất {0} giây", past.seconds.toLocaleString(locale()))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </Panel>
  );
}
