import { type ReactNode, useState } from "react";

import type { Preview, Run, Wish } from "../api/assist";
import { Icon } from "../icons";
import { number, t } from "../language";
import { explainWork } from "../work/text";
import { useAssist, usePreview } from "./state";
import { modelName, seconds } from "./text";

/** Why Claude cannot help now, and what to do about it. */
export function NotReady({ children }: { children?: ReactNode }) {
  const { claude, refresh } = useAssist();
  const [busy, setBusy] = useState(false);
  if (!claude) return null;
  const off = !claude.ai_on || !claude.on;
  return (
    <div className="grid justify-items-start gap-3">
      <p>
        <b>{off ? t("Claude Code đang tắt.") : t("Claude Code chưa sẵn sàng.")}</b>{" "}
        {!off && claude.problem && explainWork(claude.problem)}
      </p>
      {children}
      <div className="bar !mt-0">
        <a href="#/settings/claude-code" className="btn">
          {off ? t("Xem cách bật") : t("Cách kết nối")}
        </a>
        {!off && (
          <button
            type="button"
            className="quiet"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void refresh(true).then(() => setBusy(false));
            }}
          >
            {t("Kiểm tra lại")}
          </button>
        )}
      </div>
    </div>
  );
}

/** What one press sends, how much it takes, and the press itself. */
export function useSend(wish: Wish | null, sent?: () => void) {
  const { send } = useAssist();
  const { preview, shown, problem, again } = usePreview(wish);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string>();
  const enough = !shown || shown.tokens <= shown.left;

  async function go() {
    if (!wish || !preview || busy) return;
    setBusy(true);
    const wrong = await send(wish, preview.seal);
    setBusy(false);
    setRefused(wrong);
    if (wrong === undefined) sent?.();
    else again();
  }
  return { go: () => void go(), ready: !busy && preview !== undefined && enough, preview, shown, enough, problem: refused ?? problem };
}

type Cost = Pick<ReturnType<typeof useSend>, "shown" | "enough" | "problem">;

/** "Khoảng 1.600 token. Tháng này còn 162.000 trên 200.000." */
export function CostLine({ shown, enough, problem }: Cost) {
  return (
    <>
      {problem && (
        <p className="bad" role="alert">
          {explainWork(problem)}
        </p>
      )}
      {shown && !enough && (
        <p className="bad" role="alert">
          <b>{t("Không đủ token cho lần này.")}</b>{" "}
          {t("Tháng này còn {0}, lần gửi cần khoảng {1}.", number(shown.left), number(shown.tokens))}{" "}
          <a className="linkish" href="#/settings/claude-code">
            {t("Đổi hạn mức trong Settings")}
          </a>
        </p>
      )}
      {shown && enough && (
        <p className="small soft">
          {t("Khoảng {0} token. Tháng này còn {1} trên {2}.", number(shown.tokens), number(shown.left), number(shown.limit))}
        </p>
      )}
    </>
  );
}

/** Every letter that leaves this computer. */
export const Exactly = ({ preview }: { preview: Preview | undefined }) => (
  <details className="small">
    <summary className="soft w-fit cursor-pointer py-1">{t("Xem nguyên văn phần gửi đi")}</summary>
    <pre className="sentbox" tabIndex={0}>
      {preview?.text}
    </pre>
    <p className="soft">{t("Kèm lời dặn cố định của Pertune về cách trả lời.")}</p>
  </details>
);

type StepText = { name: string; note?: string };

/** What is going on, one line for each step, as it really happens. */
export function Steps({ run, claude, next = [] }: { run: Run; claude: string; next?: string[] }) {
  const { claude: state } = useAssist();
  const words: Record<string, StepText> = {
    read: { name: t("Đọc ngày, giờ, tên người"), note: t("Quy tắc trên máy") },
    limit: { name: t("Kiểm nội dung và hạn mức"), note: t("Quy tắc trên máy") },
    claude: { name: claude, note: t("Một lần gọi, model {0}", modelName(state, run.model)) },
    fit: { name: t("Tìm giờ trống"), note: t("Quy tắc trên máy") },
  };
  const waiting = next.filter((name) => !run.steps.some((step) => step.name === name));
  return (
    <ol className="steps">
      {run.steps.map((step) => {
        // What was cut short has no tick.
        const cut = step.name === "claude" && run.state !== "done" && !step.running && run.state !== "running";
        return (
          <li key={step.name}>
            <span className="ic">
              {step.running ? <span className="spin" /> : cut ? <u /> : <Icon name="tick" size={18} />}
            </span>
            <span>{words[step.name]?.name ?? step.name}</span>
            <span className="small soft">{seconds(step.seconds)}</span>
            {words[step.name]?.note && <span className="w">{words[step.name]?.note}</span>}
          </li>
        );
      })}
      {waiting.map((name) => (
        <li key={name} className="wait">
          <span className="ic">
            <u />
          </span>
          <span>{words[name]?.name}</span>
        </li>
      ))}
    </ol>
  );
}

/** While Claude writes. Stopping ends the call for real. */
export function Running({ run, claude, next }: { run: Run; claude: string; next?: string[] }) {
  const { stop } = useAssist();
  const [busy, setBusy] = useState(false);
  return (
    <div className="run">
      <Steps run={run} claude={claude} next={next} />
      <div className="bar">
        <p className="small soft">{t("Sang màn khác thì việc này vẫn chạy.")}</p>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void stop(run).then(() => setBusy(false));
          }}
        >
          {busy ? t("Đang dừng…") : t("Dừng")}
        </button>
      </div>
    </div>
  );
}
