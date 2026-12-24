import { useState } from "react";

import { ai, type AiSettings, type Choice, type Models, type TryResult } from "../api/ai";
import { Button, Panel, Problem } from "../ui";
import type { Props } from "./AiSection";
import { ModelPicker } from "./ModelPicker";
import { dollars, explain, shortReason } from "./text";
import { useAction } from "../useAction";

export function ModelSection({ settings, update, state, onCall }: Props & { onCall: () => void }) {
  const { problem, run } = useAction();
  const { models, connecting } = state;
  const chosen = settings.default_model;
  if (!models) return null;
  const trouble = chosen && !connecting.has(chosen.provider_id) && defaultTrouble(models, chosen);

  return (
    <Panel id="model" title="Model" note="Model mặc định được chọn sẵn cho việc nào chưa chọn model riêng.">
      <div>
        <ModelPicker
          label="Model mặc định"
          models={models}
          chosen={chosen}
          choose={(choice) => void run(() => ai.setDefault(choice), update)}
        />
      </div>
      {trouble && <Problem>Model mặc định không dùng được: {trouble}. Hãy chọn model khác.</Problem>}
      {problem && <Problem>{explain(problem)}</Problem>}
      <TryModel models={models} settings={settings} onCall={onCall} />
    </Panel>
  );
}

function defaultTrouble(models: Models, chosen: Choice): string | undefined {
  const provider = models.providers.find(({ provider_id }) => provider_id === chosen.provider_id);
  if (!provider) return undefined;
  if (provider.problem) return shortReason(provider.problem);
  if (!provider.loaded) return undefined;
  const model = provider.models.find(({ id }) => id === chosen.model);
  if (!model) return "hãng không còn model này";
  return model.problem ? shortReason(model.problem) : undefined;
}

function TryModel(props: { models: Models; settings: AiSettings; onCall: () => void }) {
  const { models, settings, onCall } = props;
  const { busy, problem, run } = useAction();
  const [other, setOther] = useState<Choice>();
  const [result, setResult] = useState<TryResult>();
  // Forget a choice whose provider has been removed.
  const known = models.providers.some(({ provider_id }) => provider_id === other?.provider_id);
  const chosen = (known && other) || settings.default_model;

  async function start(choice: Choice) {
    setResult(undefined);
    await run(() => ai.tryModel(choice), setResult);
    onCall();
  }

  return (
    <div className="mt-6">
      <ModelPicker
        label="Model để thử, không đổi model mặc định"
        models={models}
        chosen={chosen}
        choose={(choice) => {
          setResult(undefined);
          setOther(choice);
        }}
        disabled={busy}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={() => chosen && void start(chosen)} disabled={busy || !chosen}>
          Thử model
        </Button>
        {!result && (
          <span className="text-sm text-muted">
            {busy ? "Đang chờ trả lời, có thể mất một hai phút…" : "Gửi một câu mẫu công khai."}
          </span>
        )}
      </div>
      {problem && <Problem>{explain(problem)}</Problem>}
      <div role="status">
        {result && (
          <dl className="mt-4 rounded-lg bg-soft p-4 text-[0.9375rem]">
            <dt className="text-sm text-muted">Đã gửi tới {result.model}</dt>
            <dd>{result.prompt}</dd>
            <dt className="mt-3 text-sm text-muted">Trả lời</dt>
            <dd className="whitespace-pre-wrap wrap-anywhere">{result.answer}</dd>
            <dt className="mt-3 text-sm text-muted">Thời gian và chi phí</dt>
            <dd>
              {result.seconds.toLocaleString("vi-VN")} giây, {dollars(result.cost)}
              {result.estimated && " (ước tính)"}
            </dd>
          </dl>
        )}
      </div>
    </div>
  );
}
