import type { Pipeline } from "../api/news";
import { Button, Link, Problem } from "../ui";
import { explain, moment, runText } from "./text";
import type { PipelinesState } from "./usePipelines";

/** One line above a page: how fresh it is, and a button to renew it. */
export function Progress(props: { id: Pipeline["id"]; state: PipelinesState; action: string }) {
  const { id, state, action } = props;
  const pipeline = state.get(id);
  if (!pipeline) return state.problem ? <Problem>{explain(state.problem)}</Problem> : null;
  const last = pipeline.runs.find((run) => run.outcome !== "running");
  return (
    <div className="mt-2 text-base">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-muted" role="status">
          {pipeline.running
            ? "Đang tải…"
            : last
              ? `${runText(id, last)}, lúc ${moment(last.started_at)}.`
              : "Chưa tải lần nào."}
        </p>
        {/* Not disabled while running: that would throw away the keyboard focus. */}
        <Button primary onClick={() => void state.run(id)} aria-disabled={pipeline.running}>
          {action}
        </Button>
      </div>
      {!pipeline.running && pipeline.problems.length > 0 && (
        <p className="mt-1">
          <Link href="#/settings/pipelines">Xem chỗ bị lỗi</Link>
        </p>
      )}
      {!pipeline.enabled && (
        <p className="mt-1">
          Đang tắt tự cập nhật. <Link href="#/settings/pipelines">Bật lại</Link>
        </p>
      )}
      {state.problem && <Problem>{explain(state.problem)}</Problem>}
    </div>
  );
}
