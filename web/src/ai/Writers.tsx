import { type ReactNode, useState } from "react";

import { ai, type Choice } from "../api/ai";
import { type Job, type Writing, writing } from "../api/writing";
import { Button, Link, Problem, Select, SHEET } from "../ui";
import { useAction } from "../useAction";
import type { Props } from "./AiSection";
import { NotProven } from "./NotProven";
import { explain } from "./text";

export const CLAUDE_CODE = "claude-code";
const LEGAL = "https://code.claude.com/docs/en/legal-and-compliance";

type WritersProps = Props & { job: Job; writing: Writing; setWriting: (writing: Writing) => void };

/** The four ways to get the news of the day written, side by side. */
export function Writers(props: WritersProps) {
  const { settings, job, setWriting } = props;
  const { busy, problem, run } = useAction();
  const provider = settings.providers.find(({ id }) => id === job.chosen?.provider_id);
  const local = (id: string) => settings.catalog.find((entry) => entry.id === id)?.on_this_machine;
  const used = !job.enabled ? "none" : provider?.catalog === CLAUDE_CODE ? "claude" : local(provider?.catalog ?? "") ? "local" : "key";
  const hasLocal = settings.providers.some(({ catalog }) => local(catalog));

  return (
    <div className="mt-4 grid gap-3.5 @3xl:grid-cols-[1.5fr_1fr]">
      <Claude {...props} used={used === "claude"} />
      <div className="grid gap-3.5">
        <Way title="Model trên máy" used={used === "local"}>
          <p>Ollama hoặc LM Studio. Miễn phí, chạy cả khi không có mạng, chậm hơn.</p>
          {hasLocal ? (
            <Button onClick={() => show("job-cards")}>Chọn model ở dưới</Button>
          ) : (
            <span className="flex gap-4">
              <Link href="#/settings/add/ollama">Thêm Ollama</Link>
              <Link href="#/settings/add/lmstudio">Thêm LM Studio</Link>
            </span>
          )}
        </Way>
        <Way title="API key" used={used === "key"}>
          <p>OpenRouter, Gemini, OpenAI và nhiều hãng khác. Trả theo lượng dùng, có hạn mức tháng.</p>
          <Button onClick={() => show("providers")}>Xem các hãng</Button>
        </Way>
        <Way title="Không dùng AI" used={used === "none"}>
          <p>Vẫn đủ 25 tin, nhưng giữ tiêu đề và đoạn trích gốc, phần lớn là tiếng Anh.</p>
          {job.enabled && (
            <Button
              disabled={busy}
              onClick={() =>
                void run(() => writing.change("cards", { enabled: false, chosen: job.chosen, anyway: false }), setWriting)
              }
            >
              Tắt AI viết bản tin
            </Button>
          )}
          {problem && <Problem>{explain(problem)}</Problem>}
        </Way>
      </div>
    </div>
  );
}

const show = (id: string) =>
  document.getElementById(id)?.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" });

function Way({ title, used, children }: { title: string; used: boolean; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className={`flex flex-col items-start gap-3 text-sm ${SHEET} ${used ? "outline-2 -outline-offset-2 outline-good" : ""}`}
    >
      <h3 className="flex w-full items-baseline justify-between gap-3 text-lg leading-snug font-bold tracking-[-0.015em]">
        {title}
        {used && <span className="text-sm font-semibold tracking-normal text-good">Đang dùng</span>}
      </h3>
      {children}
    </section>
  );
}

function Claude({ settings, state, update, job, setWriting, used }: WritersProps & { used: boolean }) {
  const { busy, problem, run } = useAction();
  const [model, setModel] = useState(used ? job.chosen?.model : undefined);
  const provider = settings.providers.find(({ catalog }) => catalog === CLAUDE_CODE);
  const list = state.models?.providers.find(({ provider_id }) => provider_id === provider?.id);
  const connecting = provider !== undefined && state.connecting.has(provider.id);
  const ready = provider && list?.loaded && !list.problem && !connecting;
  const first = settings.catalog.find(({ id }) => id === CLAUDE_CODE)?.first_model;
  const wanted = model ?? first ?? list?.models[0]?.id;
  const choice: Choice | undefined = provider && wanted ? { provider_id: provider.id, model: wanted } : undefined;
  const same = used && job.chosen?.model === wanted;

  const connect = () =>
    void run(
      () => ai.add({ catalog: CLAUDE_CODE }),
      (next) => {
        update(next);
        const added = next.providers.find(({ catalog }) => catalog === CLAUDE_CODE);
        if (added) void state.connect(added.id);
      },
    );
  const turnOn = (anyway: boolean) =>
    choice && void run(() => writing.change("cards", { enabled: true, chosen: choice, anyway }), setWriting);

  return (
    <Way title="Tài khoản Claude của bạn" used={used}>
      <p className="text-base">
        Pertune gọi Claude Code bạn đã cài và đã đăng nhập trên máy này. Không cần API key. Pertune không thấy
        mật khẩu hay mã đăng nhập của bạn. Lượng dùng tính vào gói Claude của bạn: viết đủ
        40 bài bằng Sonnet tốn khoảng 150 nghìn token mỗi ngày.
      </p>
      <div className="rounded-lg bg-soft px-3.5 py-3">
        <strong>Đọc trước khi bật.</strong> Anthropic không cho ứng dụng khác chuyển yêu cầu qua gói Claude thay
        cho người dùng. Trang quy định không nói rõ về việc app tự gọi Claude Code trên máy của chính bạn như ở
        đây, nên có thể việc này không được phép. Không muốn rủi ro thì chọn một cách khác.{" "}
        <Link href={LEGAL} target="_blank" rel="noreferrer">
          Đọc quy định
        </Link>
      </div>
      <div role="status">
        {connecting && "Đang tìm Claude Code…"}
        {ready && <span className="font-semibold text-good">Đã thấy Claude Code trên máy này, đã đăng nhập.</span>}
      </div>
      {provider && !connecting && list?.problem && <Problem>{explain(list.problem)}</Problem>}
      {ready && (
        <div className="w-full max-w-xs">
          <Select label="Model" value={wanted} onChange={(event) => setModel(event.target.value)}>
            {list.models.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </div>
      )}
      {!provider && (
        <Button primary disabled={busy} onClick={connect}>
          Kết nối Claude Code
        </Button>
      )}
      {provider && !ready && !connecting && (
        <Button primary onClick={() => void state.connect(provider.id)}>
          Thử lại
        </Button>
      )}
      {ready && !same && (
        <Button primary disabled={busy} onClick={() => turnOn(false)}>
          Dùng Claude viết bản tin
        </Button>
      )}
      {problem === "model-not-proven" ? (
        <NotProven grade={null} busy={busy} anyway={() => turnOn(true)} />
      ) : (
        problem && <Problem>{explain(problem)}</Problem>
      )}
    </Way>
  );
}
