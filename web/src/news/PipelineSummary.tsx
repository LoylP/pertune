import { Link, Panel } from "../ui";
import { moment, PIPELINES, runText } from "./text";
import { usePipelines } from "./usePipelines";

/** What Pertune does by itself, in one line each. */
export function PipelineSummary() {
  const state = usePipelines();
  return (
    <Panel id="pipelines" title="Pipeline" note="Những việc Pertune tự làm khi đang mở.">
      <ul>
        {(["news", "pages", "rankings", "cards"] as const).map((id) => {
          const pipeline = state.get(id);
          const last = pipeline?.runs[0];
          return (
            <li key={id} className="border-b border-rule py-3 first:pt-0">
              <span className="font-semibold">{PIPELINES[id].name}</span>
              <span className="block text-sm text-muted">
                {pipeline &&
                  (!pipeline.enabled
                    ? "Đang tắt"
                    : last
                      ? `${runText(id, last)}, ${moment(last.started_at)}`
                      : "Chưa chạy lần nào")}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3">
        <Link href="#/settings/pipelines">Xem, bật tắt và chạy lại</Link>
      </p>
    </Panel>
  );
}
