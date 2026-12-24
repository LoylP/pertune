import { useCallback, useEffect, useState } from "react";

import type { Choice } from "../api/ai";
import { type Grade, type Job, type JobId, type Writing, writing } from "../api/writing";
import { moment } from "../news/text";
import { Button, Check, Problem, Section } from "../ui";
import { useAction } from "../useAction";
import type { Props } from "./AiSection";
import { ModelPicker } from "./ModelPicker";
import { dollars, explain } from "./text";

const WHILE_GRADING_MS = 2000;

const JOBS: Record<JobId, { name: string; does: string }> = {
  cards: {
    name: "Viết thẻ tiếng Việt",
    does: "Tắt thì thẻ hiện tiêu đề và đoạn trích gốc, phần lớn là tiếng Anh.",
  },
  stories: {
    name: "Gom câu chuyện",
    does: "Tìm nhiều bài cùng bàn một ý, mỗi ngày một lần. Tắt thì Kho không có câu chuyện.",
  },
};

/** The two jobs that may use AI, each with its own switch, model and proof. */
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

  return (
    <Section id="writing" title="Việc dùng AI">
      <p className="mt-2 text-base text-muted">
        AI chỉ đọc tin công khai. Mỗi ngày nó viết tối đa {jobs?.per_day ?? 24} bài, chọn như nhau
        cho mọi người, nên hãng AI không biết bạn được xem thẻ nào.
      </p>
      {problem && <Problem>{explain(problem)}</Problem>}
      {jobs?.jobs.map((job) => (
        <JobItem
          key={job.id}
          job={job}
          writing={jobs}
          setWriting={setJobs}
          settings={settings}
          update={update}
          state={state}
        />
      ))}
    </Section>
  );
}

type JobProps = Props & { job: Job; writing: Writing; setWriting: (writing: Writing) => void };

function JobItem({ job, writing: all, setWriting, settings, state }: JobProps) {
  const { busy, problem, run } = useAction();
  const { name, does } = JOBS[job.id];
  const chosen = job.chosen ?? settings.default_model;
  const grading = all.grading;
  const mine = grading?.job === job.id ? grading : null;
  const same =
    mine && chosen && mine.provider_id === chosen.provider_id && mine.model === chosen.model;

  const change = (enabled: boolean, next: Choice | null, anyway = false) =>
    void run(() => writing.change(job.id, { enabled, chosen: next, anyway }), setWriting);

  return (
    <div role="group" aria-label={name} className="mt-6 border-t border-rule pt-4">
      <Check
        label={name}
        checked={job.enabled}
        disabled={busy}
        onChange={(event) => change(event.target.checked, chosen)}
      />
      <p className="mt-1 text-base text-muted">{does}</p>
      {problem === "model-not-proven" ? (
        <div className="mt-2">
          <Problem>
            {job.grade
              ? "Model này chưa đạt bài chấm, nên có thể viết sai hoặc nghe theo lời dụ trong bài."
              : "Model này chưa được chấm. Bạn nên bấm Chấm model trước."}
          </Problem>
          <div className="mt-2">
            <Button disabled={busy} onClick={() => change(true, chosen, true)}>
              Vẫn bật
            </Button>
          </div>
        </div>
      ) : (
        problem && <Problem>{explain(problem)}</Problem>
      )}
      {job.enabled && job.problem && <Problem>Lần chạy gần nhất: {explain(job.problem)}</Problem>}
      {job.enabled && !job.problem && job.last_at && (
        <p className="mt-1 text-base text-muted">Chạy xong lúc {moment(job.last_at)}.</p>
      )}
      {state.models && (
        <div className="mt-3">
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
        <span role="status" className="text-base">
          {mine?.running &&
            (job.id === "cards"
              ? `Đang chấm, xong ${mine.done} trên ${mine.total || 20} bài.`
              : "Đang chấm, có thể mất vài phút.")}
        </span>
      </div>
      {same && mine.problem && <Problem>Chưa chấm xong. {explain(mine.problem)}</Problem>}
      {job.grade && !mine?.running && <Result job={job.id} grade={job.grade} />}
    </div>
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
    <p className={`mt-2 text-base ${grade.good ? "" : "text-alert"}`}>
      {grade.good ? "Đạt" : "Chưa đạt"}: {score}.{" "}
      <span className="text-muted">
        Bài hư cấu. Tốn {spent}
        {grade.estimated && " (ước tính)"}.
      </span>
    </p>
  );
}
