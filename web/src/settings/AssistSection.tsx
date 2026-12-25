import { type FormEvent, useState } from "react";

import { assist, type ClaudeState, type Sent } from "../api/assist";
import { useAssist } from "../claude/state";
import { JOBS, seconds, tokens } from "../claude/text";
import { number, t } from "../language";
import { BOX, Button, Field, Link, Panel, Problem, Select, Switch } from "../ui";
import { useAction } from "../useAction";
import { useOnce } from "../useOnce";
import { useWork } from "../work/state";
import { explainWork } from "../work/text";
import { moment } from "../work/time";

/** The Claude Code on this computer: whether Pertune may use it, how, and everything it was sent. */
export function AssistSection() {
  const { claude, setClaude } = useAssist();
  const { busy, problem, run } = useAction();
  if (!claude) return <p>{t("Đang tải…")}</p>;
  const change = (body: Parameters<typeof assist.change>[0]) => void run(() => assist.change(body), setClaude);
  return (
    <>
      <Panel
        id="claude-code"
        title={t("Claude Code")}
        note={t("Pertune chạy Claude Code có sẵn trên máy bạn khi bạn bấm gửi. Tắt thì mọi thứ khác vẫn dùng được.")}
      >
        <Switch
          label={t("Cho Pertune gọi Claude Code")}
          checked={claude.on}
          disabled={busy}
          onChange={(event) => change({ on: event.target.checked })}
        />
        <ul className="mt-3 grid gap-1.5 text-sm text-muted">
          <li>{t("Chỉ chạy khi bạn bấm: tách ghi chú, đọc bản tin, tìm hướng giải quyết.")}</li>
          <li>{t("Bạn thấy đúng phần sẽ gửi trước mỗi lần. Phần đó tới Anthropic, ngoài máy bạn.")}</li>
          <li>{t("Claude Code được gọi mà không có công cụ nào, nên không đọc file và không chạy lệnh.")}</li>
        </ul>
        {!claude.ai_on && (
          <p className="mt-3">
            {t("AI đang tắt cho cả Pertune.")} <Link href="#/settings/ai">{t("Bật lại")}</Link>
          </p>
        )}
        {problem && <Problem>{explainWork(problem)}</Problem>}
      </Panel>
      {claude.on && (
        <>
          <Ready claude={claude} />
          <Payment claude={claude} busy={busy} change={change} />
          <Limits claude={claude} busy={busy} change={change} />
        </>
      )}
      <History />
    </>
  );
}

function Ready({ claude }: { claude: ClaudeState }) {
  const { refresh } = useAssist();
  const [busy, setBusy] = useState(false);
  const missing = claude.problem === "claude-missing";
  const signedOut = claude.problem === "claude-signed-out" || claude.problem === "key-missing";
  return (
    <Panel id="claude-ready" title={t("Kết nối")}>
      <div role="status">
        {claude.problem === null ? (
          <p>
            <b>{t("Sẵn sàng.")}</b> {t("Phiên bản {0}.", claude.version)}
          </p>
        ) : (
          <p className="font-semibold text-alert">{explainWork(claude.problem)}</p>
        )}
      </div>
      {missing && (
        <p className="mt-2">
          {t("Cài theo hướng dẫn ở")}{" "}
          <Link href="https://code.claude.com/docs/en/setup" target="_blank" rel="noreferrer">
            code.claude.com
          </Link>
          {t(", rồi mở Terminal, chạy lệnh dưới đây và đăng nhập.")}
        </p>
      )}
      {signedOut && claude.pays === "plan" && (
        <p className="mt-2">{t("Mở Terminal, chạy lệnh dưới đây rồi đăng nhập theo hướng dẫn của nó.")}</p>
      )}
      {(missing || (signedOut && claude.pays === "plan")) && (
        <pre className="mt-2 rounded-lg bg-soft p-3 font-mono text-sm">claude</pre>
      )}
      <p className="mt-2 text-sm text-muted">{t("Pertune không hỏi và không giữ thông tin đăng nhập của bạn.")}</p>
      <div className="mt-3">
        <Button
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void refresh(true).then(() => setBusy(false));
          }}
        >
          {busy ? t("Đang kiểm tra…") : t("Kiểm tra lại")}
        </Button>
      </div>
    </Panel>
  );
}

type Props = { claude: ClaudeState; busy: boolean; change: (body: Parameters<typeof assist.change>[0]) => void };

function Payment({ claude, busy, change }: Props) {
  const choice = (pays: ClaudeState["pays"], name: string, note: string) => (
    <label className="flex cursor-pointer gap-3 py-2">
      <input
        type="radio"
        name="pays"
        className="mt-1 size-4.5 shrink-0 accent-pine"
        checked={claude.pays === pays}
        disabled={busy}
        onChange={() => change({ pays })}
      />
      <span>
        <span className="font-semibold">{name}</span>
        <span className="block text-sm text-muted">{note}</span>
      </span>
    </label>
  );
  return (
    <Panel id="claude-pays" title={t("Tính vào đâu")} note={t("Bạn trả trực tiếp cho Anthropic. Pertune không đứng giữa.")}>
      <fieldset>
        <legend className="sr">{t("Tính vào đâu")}</legend>
        {choice("plan", t("Tài khoản đang đăng nhập trong Claude Code"), t("Tính vào lượt dùng của gói Claude của bạn. API key trong môi trường không được chuyển vào."))}
        {choice("key", t("API key của riêng bạn"), t("Anthropic tính tiền theo token. Pertune đọc key từ biến ANTHROPIC_API_KEY lúc được mở, không lưu lại."))}
      </fieldset>
      {claude.pays === "key" && !claude.key_found && (
        <Problem>{t("Pertune chưa thấy key. Dừng Pertune, đặt biến ANTHROPIC_API_KEY trong Terminal đó rồi mở lại.")}</Problem>
      )}
      {claude.pays === "key" && (
        <p className="mt-2 text-sm text-muted">
          {t("Mỗi lần gọi tính tiền cũng nằm trong hạn mức tháng ở mục AI.")} <Link href="#/settings/ai">{t("Xem hạn mức")}</Link>
        </p>
      )}
    </Panel>
  );
}

function Limits({ claude, busy, change }: Props) {
  const [invalid, setInvalid] = useState(false);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const limit = Number(String(new FormData(event.currentTarget).get("limit")).replace(/[.,\s]/g, ""));
    const good = Number.isInteger(limit) && limit >= 0 && limit <= 100_000_000;
    setInvalid(!good);
    if (good) change({ limit });
  }
  return (
    <Panel id="claude-limit" title={t("Model và hạn mức")} note={t("Tới hạn mức thì Pertune ngừng gọi, tháng sau tính lại từ 0.")}>
      <p>
        {t("Tháng này đã dùng {0} trên {1} token.", number(claude.used), number(claude.limit))}{" "}
        <Link href="#/settings/usage">{t("Xem chi tiết")}</Link>
      </p>
      <form onSubmit={save} className="mt-4 flex items-end gap-3">
        <Field
          key={claude.limit}
          label={t("Hạn mức mới, tính bằng token")}
          name="limit"
          inputMode="numeric"
          defaultValue={number(claude.limit)}
          required
        />
        <Button type="submit" disabled={busy}>
          {t("Lưu")}
        </Button>
      </form>
      {invalid && <Problem>{t("Hạn mức phải là một số, ví dụ 200.000.")}</Problem>}
      <div className="mt-5">
        <Select label={t("Model")} value={claude.model} disabled={busy} onChange={(event) => change({ model: event.target.value })}>
          {claude.models.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
        <p className="mt-1 text-sm text-muted">{t("Haiku nhẹ nhất, Opus dùng nhiều lượt nhất. Pertune đã thử trên Sonnet.")}</p>
      </div>
    </Panel>
  );
}

/** Everything that was sent, word for word, for as long as it is kept. */
function History() {
  const { view, say } = useWork();
  const { ended } = useAssist();
  const { data, setData, problem } = useOnce(assist.runs, ended);
  const [sure, setSure] = useState(false);
  const today = view?.today ?? "";

  async function remove(run?: Sent) {
    const result = await (run ? assist.remove(run.id) : assist.removeAll());
    if (result.problem !== undefined) return say(explainWork(result.problem), [], true);
    setSure(false);
    setData((now) => (run ? now?.filter(({ id }) => id !== run.id) : []));
    say(t("Đã xoá. Việc bạn đã nhận vẫn còn."));
  }

  return (
    <Panel id="claude-history" title={t("Đã gửi những gì")} note={t("Giữ 90 ngày trên máy này, rồi tự xoá.")}>
      {problem && <Problem>{explainWork(problem)}</Problem>}
      {data?.length === 0 && <p className="text-muted">{t("Chưa gửi lần nào.")}</p>}
      <ul>
        {data?.map((run) => (
          <li key={run.id} className="border-t border-rule first:border-0">
            <details>
              <summary className="cursor-pointer py-2.5">
                <span className="font-semibold wrap-anywhere">
                  {t(JOBS[run.job])}
                  {run.title && `: ${run.title}`}
                </span>
                <span className="block text-sm text-muted">
                  {[moment(run.started_at, today), tokens(run), outcome(run)].filter(Boolean).join(", ")}
                </span>
              </summary>
              <pre className={`${BOX} sentbox`} tabIndex={0} aria-label={t("Phần đã gửi")}>
                {run.sent}
              </pre>
              <div className="flex items-center gap-3 pb-3">
                <button
                  type="button"
                  className="quiet -ml-2.5"
                  disabled={run.state === "running"}
                  onClick={() => void remove(run)}
                >
                  {t("Xoá lần này")}
                </button>
                <span className="text-sm text-muted">{t("Chạy {0}", seconds(run.seconds))}</span>
              </div>
            </details>
          </li>
        ))}
      </ul>
      {data && data.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-rule pt-3">
          {sure ? (
            <>
              <span>{t("Xoá cả {0} lần, cùng đề xuất chưa nhận?", data.length)}</span>
              <Button onClick={() => void remove()}>{t("Xoá hết")}</Button>
              <button type="button" className="quiet" onClick={() => setSure(false)}>
                {t("Thôi")}
              </button>
            </>
          ) : (
            <button type="button" className="quiet -ml-2.5" onClick={() => setSure(true)}>
              {t("Xoá hết lịch sử gửi")}
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}

function outcome(run: Sent): string {
  switch (run.state) {
    case "running":
      return t("đang chạy");
    case "stopped":
      return t("bạn đã dừng");
    case "failed":
    case "interrupted":
      return t("không xong");
    default:
      return t("nhận {0} trên {1} đề xuất", run.taken, run.found);
  }
}
