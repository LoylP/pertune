import { useCallback, useEffect, useState, type FormEvent } from "react";

import { ai, type AiSettings } from "../api/ai";
import { Button, Field, Link, Panel, Problem, Switch } from "../ui";
import { AddProvider } from "./AddProvider";
import { ModelSection } from "./ModelSection";
import { ProviderPage } from "./ProviderPage";
import { Providers } from "./Providers";
import { dollars, explain, parseDollars } from "./text";
import { useAction } from "../useAction";
import { type ModelsState, useModels } from "./useModels";
import { t } from "../language";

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
    return problem ? <Problem>{explain(problem)}</Problem> : <p className="mt-4">{t("Đang tải…")}</p>;
  }
  const props = { settings, update, state };
  const [, , page, id] = address.split("/");
  if (page === "add") return <AddProvider key={id} catalogId={id ?? ""} {...props} />;
  if (page === "provider") return <ProviderPage key={id} providerId={id ?? ""} {...props} />;
  return (
    <>
      {state.problem && <Problem>{explain(state.problem)}</Problem>}
      <Providers {...props} />
      <Allow {...props} />
      <ModelSection {...props} onCall={() => void refresh()} />
      <Limit {...props} />
    </>
  );
}

function Allow({ settings, update }: Props) {
  const { busy, problem, run } = useAction();
  return (
    <Panel
      id="ai"
      title={t("Dùng AI")}
      note={t("Việc và ghi chú của bạn không bao giờ tới các hãng ở trang này. Chỉ Claude Code nhận, khi bạn xem trước rồi bấm gửi.")}
    >
      <Switch
        label={t("Cho phép Pertune gọi AI")}
        checked={settings.enabled}
        disabled={busy}
        onChange={(event) => {
          const enabled = event.target.checked;
          void run(() => ai.change({ enabled }), update);
        }}
      />
      <p className="mt-2 text-sm text-muted">{t("Tắt ở đây thì Claude Code cũng ngừng. Model ở trang này chỉ dùng cho cách làm bạn bấm tìm trong Bản tin, và nút Thử model.")}</p>
      {problem && <Problem>{explain(problem)}</Problem>}
    </Panel>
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
    <Panel
      id="limit"
      title={t("Hạn mức tháng")}
      note={
        settings.monthly_limit === 0
          ? t("Ở mức 0, chỉ model miễn phí hoặc chạy trên máy dùng được.")
          : t("Giá tham khảo có thể sai, nên hãy đặt thêm hạn mức ở trang của hãng.")
      }
    >
      <p>{t("Tháng này đã dùng {0} trên {1}.", dollars(settings.spent), dollars(settings.monthly_limit))}{" "}<Link href="#/settings/usage">{t("Xem chi tiết")}</Link>
      </p>
      <form onSubmit={save} className="mt-4 flex items-end gap-3">
        <Field
          key={settings.monthly_limit}
          label={t("Hạn mức mới, tính bằng USD")}
          name="limit"
          inputMode="decimal"
          defaultValue={String(settings.monthly_limit / 1_000_000)}
          required
        />
        <Button type="submit" disabled={busy}>{t("Lưu")}</Button>
      </form>
      {invalid && <Problem>{t("Hạn mức phải là một số, ví dụ 5 hoặc 2,5.")}</Problem>}
      {problem && <Problem>{explain(problem)}</Problem>}
    </Panel>
  );
}
