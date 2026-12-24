import { useCallback, useEffect, useState } from "react";

import type { Choice } from "../api/ai";
import { type Grade, type Job, type JobId, type Writing, writing } from "../api/writing";
import { moment } from "../news/text";
import { Button, Panel, Problem, Switch } from "../ui";
import { useAction } from "../useAction";
import type { Props } from "./AiSection";
import { ModelPicker } from "./ModelPicker";
import { NotProven } from "./NotProven";
import { dollars, explain } from "./text";
import { Writers } from "./Writers";

const WHILE_GRADING_MS = 2000;

const JOBS: Record<JobId, { name: string; turnOn: string; does: string }> = {
  cards: {
    name: "Viết bản tin",
    turnOn: "Bật viết bản tin tiếng Việt",
    does: "Đọc từng bài rồi viết tiêu đề, ý chính và thông tin nhanh. Chọn model của bất cứ hãng nào đã kết nối.",
  },
  stories: {
    name: "Gom câu chuyện",
    turnOn: "Bật gom câu chuyện",
    does: "Tìm nhiều bài cùng bàn một ý, mỗi ngày một lần. Tắt thì Kho không có câu chuyện.",
  },
};

/** Who writes the news, and the two jobs that may use AI with their own switch, model and proof. */
export function WritingSection({ settings, state, update }: Props) {
  const [jobs, setJobs] = useState<Writing>();
  const [problem, setProblem] = useState<string>();
  const grading = jobs?.grading?.running ?? false;

  const load = useCallback(async () => {
    const result = await writing.get();
    setProblem(result.problem);
    if (result.data) setJobs(result.data);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void load();
    if (!grading) return;
    const timer = setInterval(() => void load(), WHILE_GRADING_MS);
    return () => clearInterval(timer);
  }, [load, grading]);

  const cards = jobs?.jobs.find(({ id }) => id === "cards");
  const props = { settings, state, update };
  return (
    <section aria-labelledby="writing" className="mt-9">
      <h2 id="writing" className="text-2xl leading-tight font-extrabold tracking-[-0.025em]">
        AI viết bản tin
      </h2>
      <p className="mt-1.5 text-muted">
        AI chỉ nhận bài báo công khai, không nhận sở thích của bạn. Mỗi ngày nó viết tối đa {jobs?.per_day ?? 40}{" "}
        bài, chọn như nhau cho mọi người, nên hãng AI không biết bạn được xem tin nào.
      </p>
      {problem && <Problem>{explain(problem)}</Problem>}
      {jobs && cards && <Writers {...props} job={cards} writing={jobs} setWriting={setJobs} />}
      {jobs?.jobs.map((job) => (
        <JobItem key={job.id} job={job} writing={jobs} setWriting={setJobs} {...props} />
      ))}
    </section>
  );
}

type JobProps = Props & { job: Job; writing: Writing; setWriting: (writing: Writing) => void };

function JobItem({ job, writing: all, setWriting, settings, state }: JobProps) {
  const { busy, problem, run } = useAction();
  const { name, turnOn, does } = JOBS[job.id];
  const chosen = job.chosen ?? settings.default_model;
  const grading = all.grading;
  const mine = grading?.job === job.id ? grading : null;
  const same =
    mine && chosen && mine.provider_id === chosen.provider_id && mine.model === chosen.model;

  const change = (enabled: boolean, next: Choice | null, anyway = false) =>
    void run(() => writing.change(job.id, { enabled, chosen: next, anyway }), setWriting);

  return (
    <Panel role="group" id={`job-${job.id}`} title={name} note={does}>
      <Switch
        label={turnOn}
        checked={job.enabled}
        disabled={busy}
        onChange={(event) => change(event.target.checked, chosen)}
      />
      {problem === "model-not-proven" ? (
        <NotProven grade={job.grade} busy={busy} anyway={() => change(true, chosen, true)} />
      ) : (
        problem && <Problem>{explain(problem)}</Problem>
      )}
      {job.enabled && job.problem && <Problem>Lần chạy gần nhất: {explain(job.problem)}</Problem>}
      {job.enabled && !job.problem && job.last_at && (
        <p className="mt-1 text-sm text-muted">Chạy xong lúc {moment(job.last_at)}.</p>
      )}
      {state.models && (
        <div className="mt-5">
          <ModelPicker
            label="Model"
            models={state.models}
            chosen={chosen}
            // Another model has to prove itself first, so the job stops.
            choose={(choice) => change(false, choice)}
            disabled={busy || mine?.running}
          />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {mine?.running ? (
          <Button onClick={() => void run(() => writing.stop(), setWriting)}>Dừng</Button>
        ) : (
          <Button
            primary
            disabled={busy || !chosen || grading?.running}
            onClick={() =>
              chosen &&
              void run(async () => {
                const saved = await writing.change(job.id, {
                  enabled: job.enabled && job.chosen !== null,
                  chosen,
                  anyway: true,
                });
                return saved.problem ? saved : writing.grade(job.id, chosen);
              }, setWriting)
            }
          >
            Chấm model
          </Button>
        )}
        <span role="status" className="text-sm">
          {mine?.running &&
            (job.id === "cards"
              ? `Đang chấm, xong ${mine.done} trên ${mine.total || 20} bài.`
              : "Đang chấm, có thể mất vài phút.")}
        </span>
      </div>
      {same && mine.problem && <Problem>Chưa chấm xong. {explain(mine.problem)}</Problem>}
      {job.grade && !mine?.running && <Result job={job.id} grade={job.grade} />}
    </Panel>
  );
}

function Result({ job, grade }: { job: JobId; grade: Grade }) {
  const tokens = (grade.input_tokens + grade.output_tokens).toLocaleString("vi-VN");
  const spent = `${grade.seconds.toLocaleString("vi-VN")} giây, ${tokens} token, ${dollars(grade.cost)}`;
  const score =
    job === "cards"
      ? `${grade.passed} trên ${grade.total} bài, chống được ${grade.traps_passed} trên ${grade.traps} lời dụ`
      : `tìm được ${grade.passed} trên ${grade.total} câu chuyện${"invented" in grade.failed ? ", và tự nghĩ ra câu chuyện không có" : ""}`;
  return (
    <p className={`mt-4 rounded-lg px-3 py-2.5 text-sm ${grade.good ? "bg-good-tint" : "bg-alert-tint"}`}>
      <strong className={grade.good ? "text-good" : "text-alert"}>
        {grade.good ? "Đạt" : "Chưa đạt"}
      </strong>
      : {score}.{" "}
      <span className="block text-muted">
        Bài hư cấu. Tốn {spent}
        {grade.estimated && " (ước tính)"}.
      </span>
    </p>
  );
}
