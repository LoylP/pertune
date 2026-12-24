import { useCallback, useEffect, useState, type FormEvent } from "react";

import { ai, type AiSettings } from "../api/ai";
import { Button, Check, Field, Link, Problem, Section } from "../ui";
import { AddProvider } from "./AddProvider";
import { ModelSection } from "./ModelSection";
import { ProviderPage } from "./ProviderPage";
import { Providers } from "./Providers";
import { dollars, explain, parseDollars } from "./text";
import { useAction } from "../useAction";
import { WritingSection } from "./WritingSection";
import { type ModelsState, useModels } from "./useModels";

export type Props = {
  settings: AiSettings;
  update: (settings: AiSettings) => void;
  state: ModelsState;
};

/** Everything about AI in Settings. `lost` runs when the session has ended. */
export function AiSection({ address, lost }: { address: string; lost: () => void }) {
  const [settings, setSettings] = useState<AiSettings>();
  const [problem, setProblem] = useState<string>();
  const state = useModels();
  const { load } = state;

  const refresh = useCallback(async () => {
    const current = await ai.get();
    if (current.problem === "no-session") return lost();
    setProblem(current.problem);
    if (current.data) setSettings(current.data);
  }, [lost]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void refresh();
  }, [refresh]);

  // Which models can be used depends on the switches, keys and limit.
  const update = useCallback(
    (next: AiSettings) => {
      setSettings(next);
      void load();
    },
    [load],
  );

  if (!settings) {
    return problem ? <Problem>{explain(problem)}</Problem> : <p className="mt-4">Đang tải…</p>;
  }
  const props = { settings, update, state };
  const [, , page, id] = address.split("/");
  if (page === "add") return <AddProvider key={id} catalogId={id ?? ""} {...props} />;
  if (page === "provider") return <ProviderPage key={id} providerId={id ?? ""} {...props} />;
  return (
    <>
      {state.problem && <Problem>{explain(state.problem)}</Problem>}
      <Switch {...props} />
      <Providers {...props} />
      <ModelSection {...props} onCall={() => void refresh()} />
      <WritingSection {...props} />
      <Limit {...props} />
    </>
  );
}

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
        AI chỉ dùng cho viết thẻ và gom câu chuyện, khi bạn bật ở dưới, cùng nút Thử model và Chấm
        model. Dữ liệu riêng tư của bạn không bao giờ được gửi
        cho AI, kể cả AI chạy trên máy này.
      </p>
      {problem && <Problem>{explain(problem)}</Problem>}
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
        Tháng này đã dùng {dollars(settings.spent)} trên {dollars(settings.monthly_limit)}.{" "}
        <Link href="#/usage">Xem chi tiết</Link>
      </p>
      <p className="mt-1 text-base text-muted">
        {settings.monthly_limit === 0
          ? "Ở mức 0, chỉ model miễn phí hoặc chạy trên máy dùng được."
          : "Giá tham khảo có thể sai, nên hãy đặt thêm hạn mức ở trang của hãng."}
      </p>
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
