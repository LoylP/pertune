import { useState, type FormEvent } from "react";

import { ai, type AiSettings, type TryResult } from "../api/ai";
import { Button, Field, Problem, Section } from "../ui";
import { dollars, explain, KIND_NAMES, parseDollars } from "./text";
import { useAction } from "./useAction";

type Props = {
  settings: AiSettings;
  update: (settings: AiSettings) => void;
  onCall: () => void;
};

export function ModelSection({ settings, update, onCall }: Props) {
  const { default_model: chosen, providers } = settings;
  const provider = providers.find(({ id }) => id === chosen?.provider_id);

  return (
    <Section id="model" title="Model đang dùng">
      {provider && chosen ? (
        <>
          <p className="mt-2 wrap-anywhere">
            <strong>{chosen.model}</strong> của {KIND_NAMES[provider.kind]}
          </p>
          <TryModel key={`${provider.id} ${chosen.model}`} onCall={onCall} />
          {!provider.free && provider.kind !== "openrouter" && (
            <PriceForm
              key={`price ${provider.id} ${chosen.model}`}
              providerId={provider.id}
              model={chosen.model}
              price={settings.declared_price}
              local={provider.kind === "ollama"}
              update={update}
            />
          )}
        </>
      ) : (
        <p className="mt-2">
          Chưa chọn model nào. Thêm một hãng ở trên, rồi chọn từ danh sách hiện ra.
        </p>
      )}
    </Section>
  );
}

function TryModel({ onCall }: { onCall: () => void }) {
  const { busy, problem, run } = useAction();
  const [result, setResult] = useState<TryResult>();

  async function start() {
    setResult(undefined);
    await run(ai.tryModel, setResult);
    onCall();
  }

  return (
    <div className="mt-4">
      <Button onClick={() => void start()} disabled={busy}>
        Thử model
      </Button>
      {!result && (
        <span className="ml-3 text-base text-muted">
          {busy ? "Đang chờ trả lời, có thể mất một hai phút…" : "Gửi một câu mẫu công khai."}
        </span>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
      <div role="status">
        {result && (
          <dl className="mt-3 border-l-2 border-rule pl-4 text-base">
            <dt className="text-muted">Đã gửi</dt>
            <dd>{result.prompt}</dd>
            <dt className="mt-2 text-muted">Trả lời</dt>
            <dd className="whitespace-pre-wrap wrap-anywhere">{result.answer}</dd>
            <dt className="mt-2 text-muted">Thời gian và chi phí</dt>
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

function PriceForm(props: {
  providerId: string;
  model: string;
  price: AiSettings["declared_price"];
  local: boolean;
  update: Props["update"];
}) {
  const { price } = props;
  const { busy, problem, run } = useAction();
  const [invalid, setInvalid] = useState(false);
  const shown = (amount?: number) => (amount === undefined ? "" : String(amount / 1_000_000));

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = parseDollars(String(form.get("input")));
    const output = parseDollars(String(form.get("output")));
    setInvalid(input === null || output === null);
    if (input === null || output === null) return;
    void run(
      () => ai.declarePrice(props.providerId, { model: props.model, input, output }),
      props.update,
    );
  }

  return (
    <details className="mt-4 text-base">
      <summary className="cursor-pointer">
        {price
          ? `Giá bạn đã khai: vào ${dollars(price.input)}, ra ${dollars(price.output)} mỗi triệu token`
          : "Khai giá của model này"}
      </summary>
      <p className="mt-2 text-muted">
        {props.local
          ? "Chỉ cần với model Ollama trên mây. Model chạy trên máy này không tính tiền."
          : "Hãng không cho Pertune biết giá. Xem bảng giá của hãng rồi nhập vào đây, tính bằng USD cho một triệu token."}
      </p>
      <form onSubmit={save} className="mt-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Giá đầu vào" name="input" inputMode="decimal" defaultValue={shown(price?.input)} required />
          <Field label="Giá đầu ra" name="output" inputMode="decimal" defaultValue={shown(price?.output)} required />
        </div>
        <div className="mt-2">
          <Button type="submit" disabled={busy}>
            Lưu giá
          </Button>
        </div>
      </form>
      {invalid && <Problem>Giá phải là một số, ví dụ 0,3.</Problem>}
      {problem && <Problem>{explain(problem)}</Problem>}
    </details>
  );
}
