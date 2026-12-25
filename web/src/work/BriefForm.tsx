import { type FormEvent, useState } from "react";

import { type Task, work } from "../api/work";
import { t } from "../language";
import { explainWork } from "./text";

/** The user writes, sees the whole text, and copies it. Nothing is sent. */
export function BriefForm({ task }: { task: Task }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [text, setText] = useState<string>();
  const [copied, setCopied] = useState<"yes" | "failed">();

  async function write(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name));
    setCopied(undefined);
    setBusy(true);
    const result = await work.brief(task.id, {
      why: value("why"),
      want: value("want"),
      repo: value("repo"),
      done: value("done"),
    });
    setBusy(false);
    setProblem(result.problem);
    setText(result.data?.text);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text ?? "");
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <>
      <form className="form !mt-3" onSubmit={(event) => void write(event)} onChange={() => setText(undefined)}>
        <label className="full">
          {t("Bạn muốn có gì")}
          <textarea className="field" name="want" rows={2} maxLength={2000} required defaultValue={task.link || task.link_title ? "" : task.title} />
        </label>
        <label className="full">
          {t("Vì sao bạn cần")}
          <textarea className="field" name="why" rows={2} maxLength={2000} />
        </label>
        <label className="full">
          {t("Thế nào là xong")}
          <textarea className="field" name="done" rows={2} maxLength={2000} required />
        </label>
        <label className="full">
          {t("Repo đích (không bắt buộc)")}
          <input className="field" name="repo" maxLength={200} />
        </label>
        <div className="bar full">
          <button className="btn" disabled={busy}>
            {t("Soạn bản giao việc")}
          </button>
        </div>
      </form>
      {problem && (
        <p role="alert" className="bad mt-3">
          {explainWork(problem)}
        </p>
      )}
      {text && (
        <>
          <p className="small soft mt-4">
            {t("Đọc lại trước khi dán vào Claude Code. Khi bạn dán, nội dung này được gửi tới Claude. Chữ lấy từ trang web không được chép vào, để bài viết không ra lệnh được cho agent.")}
          </p>
          <pre
            aria-label={t("Bản giao việc")}
            tabIndex={0}
            className="mt-2 max-h-80 overflow-auto rounded-lg bg-soft p-4 font-sans text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap"
          >
            {text}
          </pre>
          <div className="bar !mt-3">
            <button type="button" className="btn go" onClick={() => void copy()}>
              {t("Sao chép")}
            </button>
            <span role="status" className="small">
              {copied === "yes" && t("Đã sao chép. Pertune chưa gửi đi đâu.")}
              {copied === "failed" && t("Trình duyệt không cho sao chép. Hãy bôi đen rồi chép.")}
            </span>
          </div>
        </>
      )}
    </>
  );
}
