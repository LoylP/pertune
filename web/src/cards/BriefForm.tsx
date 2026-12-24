import { type FormEvent, useState } from "react";

import { type Card, cards } from "../api/cards";
import { explain } from "../news/text";
import { Area, Button, Field, Problem } from "../ui";
import { useAction } from "../useAction";
import { explainCard } from "./text";
import { t } from "../language";

/** The user writes, sees the whole text, and copies it. Nothing is sent. */
export function BriefForm({ card }: { card: Card }) {
  const { busy, problem, run } = useAction();
  const [text, setText] = useState<string>();
  const [copied, setCopied] = useState<"yes" | "failed">();

  function write(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name));
    setCopied(undefined);
    void run(
      () =>
        cards.brief(card.id, {
          why: value("why"),
          want: value("want"),
          repo: value("repo"),
          done: value("done"),
        }),
      (brief) => setText(brief.text),
    );
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text ?? "");
      setCopied("yes");
      void cards.mark(card.id, "briefed");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div className="mt-3 rounded-card border border-field p-5">
      <form onSubmit={write} onChange={() => setText(undefined)} className="grid gap-4">
        <Area label={t("Vì sao bạn quan tâm")} name="why" rows={2} maxLength={2000} />
        <Area label={t("Bạn muốn có gì")} name="want" rows={2} maxLength={2000} required />
        <Field label={t("Repo đích (không bắt buộc)")} name="repo" maxLength={200} />
        <Area label={t("Thế nào là xong")} name="done" rows={2} maxLength={2000} required />
        <div>
          <Button type="submit" disabled={busy}>{t("Soạn bản giao việc")}</Button>
        </div>
      </form>
      {problem && <Problem>{explainCard(problem) ?? explain(problem)}</Problem>}
      {text && (
        <>
          <p className="mt-5 text-sm text-muted">{t("Đọc lại trước khi dán vào Orca. Khi bạn dán, nội dung này sẽ được gửi tới Claude. Tiêu đề và nội dung bài không được chép vào, để bài viết không ra lệnh được cho agent.")}</p>
          <pre
            aria-label={t("Bản giao việc")}
            tabIndex={0}
            className="mt-2 rounded-lg bg-soft p-4 font-sans text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap"
          >
            {text}
          </pre>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button primary onClick={() => void copy()}>{t("Sao chép")}</Button>
            <span role="status" className="text-sm">
              {copied === "yes" && t("Đã sao chép. Pertune chưa gửi đi đâu.")}
              {copied === "failed" && t("Trình duyệt không cho sao chép. Hãy bôi đen rồi chép.")}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
