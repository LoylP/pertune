import { useCallback, useEffect, useState, type FormEvent } from "react";

import { ai, type AiSettings, type Call, type Kind } from "../api/ai";
import { Button, Check, Field, Problem, Section } from "../ui";
import { ModelSection } from "./ModelSection";
import { ProviderCard } from "./ProviderCard";
import { dollars, explain, KIND_NAMES, outcome, parseDollars } from "./text";
import { useAction } from "./useAction";

/** Everything about AI in Settings. `lost` runs when the session has ended. */
export function AiSection({ lost }: { lost: () => void }) {
  const [settings, setSettings] = useState<AiSettings>();
  const [calls, setCalls] = useState<Call[]>([]);
  const [problem, setProblem] = useState<string>();

  const refresh = useCallback(async () => {
    const [current, log] = await Promise.all([ai.get(), ai.calls()]);
    if (current.problem === "no-session") return lost();
    setProblem(current.problem ?? log.problem);
    if (current.data) setSettings(current.data);
    if (log.data) setCalls(log.data);
  }, [lost]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void refresh();
  }, [refresh]);

  if (!settings) {
    return problem ? <Problem>{explain(problem)}</Problem> : <p className="mt-4">Đang tải…</p>;
  }
  return (
    <>
      <Switch settings={settings} update={setSettings} />
      <Providers settings={settings} update={setSettings} />
      <ModelSection settings={settings} update={setSettings} onCall={() => void refresh()} />
      <Limit settings={settings} update={setSettings} />
      <Log calls={calls} />
    </>
  );
}

type Props = { settings: AiSettings; update: (settings: AiSettings) => void };

function Switch({ settings, update }: Props) {
  const { busy, problem, run } = useAction();
  return (
    <Section id="ai" title="AI">
      <div className="mt-2">
        <Check
          label="Cho phép Pertune gọi AI"
          checked={settings.enabled}
          disabled={busy}
          onChange={(event) => {
            const enabled = event.target.checked;
            void run(() => ai.change({ enabled }), update);
          }}
        />
      </div>
      <p className="mt-2 text-base text-muted">
        Hiện chỉ có nút Thử model dùng AI. Dữ liệu riêng tư của bạn không bao giờ được gửi
        cho AI, kể cả AI chạy trên máy này.
      </p>
      {problem && <Problem>{explain(problem)}</Problem>}
    </Section>
  );
}

function Providers({ settings, update }: Props) {
  const { busy, problem, run } = useAction();
  const [address, setAddress] = useState<string>();
  const kinds: Kind[] = ["ollama", "gemini", "openrouter"];
  const missing = kinds.filter((kind) => !settings.providers.some((p) => p.kind === kind));

  return (
    <Section id="providers" title="Hãng AI">
      {settings.providers.length === 0 && (
        <p className="mt-2">
          Chưa có hãng nào. Nếu máy có Ollama, bắt đầu từ đó: miễn phí và không cần key.
        </p>
      )}
      <ul>
        {settings.providers.map((provider) => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            keyStoreAvailable={settings.key_store_available}
            update={update}
          />
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-3">
        {missing.map((kind) => (
          <Button key={kind} disabled={busy} onClick={() => void run(() => ai.add(kind), update)}>
            Thêm {KIND_NAMES[kind]}
          </Button>
        ))}
        {address === undefined && (
          <Button onClick={() => setAddress("")}>Thêm địa chỉ khác</Button>
        )}
      </div>
      {address !== undefined && (
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void run(
              () => ai.add("custom", address),
              (next) => {
                setAddress(undefined);
                update(next);
              },
            );
          }}
        >
          <Field
            label="Địa chỉ tương thích OpenAI, ví dụ https://ai.example/v1"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            spellCheck={false}
            required
          />
          <div className="mt-2 flex gap-3">
            <Button type="submit" disabled={busy}>
              Thêm địa chỉ
            </Button>
            <Button onClick={() => setAddress(undefined)}>Thôi</Button>
          </div>
        </form>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
      {settings.providers.some((provider) => provider.kind !== "ollama") && (
        <p className="mt-4 text-base text-muted">
          Nên tạo key riêng cho Pertune và đặt hạn mức cả ở phía hãng. Key nằm trong kho khoá
          của máy, nhưng chương trình khác chạy bằng cùng bản Python vẫn có thể đọc được.
        </p>
      )}
    </Section>
  );
}

function Limit({ settings, update }: Props) {
  const { busy, problem, run } = useAction();
  const [invalid, setInvalid] = useState(false);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = parseDollars(String(new FormData(event.currentTarget).get("limit")));
    setInvalid(amount === null);
    if (amount !== null) void run(() => ai.change({ monthly_limit: amount }), update);
  }

  return (
    <Section id="limit" title="Hạn mức tháng">
      <p className="mt-2">
        Tháng này đã dùng {dollars(settings.spent)} trên {dollars(settings.monthly_limit)}.
      </p>
      {settings.monthly_limit === 0 && (
        <p className="mt-1 text-base text-muted">
          Ở mức 0, chỉ model miễn phí hoặc chạy trên máy dùng được.
        </p>
      )}
      <form onSubmit={save} className="mt-3 flex items-end gap-3">
        <Field
          key={settings.monthly_limit}
          label="Hạn mức mới, tính bằng USD"
          name="limit"
          inputMode="decimal"
          defaultValue={String(settings.monthly_limit / 1_000_000)}
          required
        />
        <Button type="submit" disabled={busy}>
          Lưu
        </Button>
      </form>
      {invalid && <Problem>Hạn mức phải là một số, ví dụ 5 hoặc 2,5.</Problem>}
      {problem && <Problem>{explain(problem)}</Problem>}
    </Section>
  );
}

function Log({ calls }: { calls: Call[] }) {
  return (
    <Section id="log" title="Nhật ký gọi AI">
      <p className="mt-2 text-base text-muted">
        20 lần gần nhất, không lưu câu hỏi và câu trả lời.
      </p>
      {calls.length === 0 && <p className="mt-2">Chưa có lần nào.</p>}
      <ul className="mt-2 text-base">
        {calls.map((call, index) => (
          <li key={index} className="border-b border-rule py-2 wrap-anywhere">
            <span className={call.outcome === "ok" ? "" : "text-alert"}>
              {outcome(call.outcome)}
            </span>
            <span className="block text-muted">
              {new Date(call.started_at).toLocaleString("vi-VN")} · {KIND_NAMES[call.provider_kind]} ·{" "}
              {call.model} · {dollars(call.cost)}
              {call.estimated && " (ước tính)"}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
