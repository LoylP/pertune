import { useState, type FormEvent } from "react";

import { ai, type AiSettings, type Model, type Provider, type TryResult } from "../api/ai";
import { Button, Field, Problem, Section } from "../ui";
import { dollars, explain, KIND_NAMES, modelNote, parseDollars } from "./text";
import { useAction } from "./useAction";

const SHOWN = 50;

type Props = {
  settings: AiSettings;
  update: (settings: AiSettings) => void;
  onCall: () => void;
};

export function ModelSection({ settings, update, onCall }: Props) {
  const { default_model: chosen, providers } = settings;
  const usable = providers.filter((provider) => provider.enabled);
  const provider = providers.find(({ id }) => id === chosen?.provider_id);
  const [choosing, setChoosing] = useState(false);

  return (
    <Section id="model" title="Model mặc định">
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
        <p className="mt-2">Chưa chọn model nào.</p>
      )}
      {usable.length > 0 && !choosing && (
        <div className="mt-4">
          <Button onClick={() => setChoosing(true)}>{chosen ? "Đổi model" : "Chọn model"}</Button>
        </div>
      )}
      {choosing && (
        <Picker
          providers={usable}
          close={() => setChoosing(false)}
          update={(next) => {
            setChoosing(false);
            update(next);
          }}
        />
      )}
    </Section>
  );
}

function Picker(props: {
  providers: Provider[];
  close: () => void;
  update: Props["update"];
}) {
  const { busy, problem, run } = useAction();
  const [providerId, setProviderId] = useState("");
  const [models, setModels] = useState<Model[]>();
  const [search, setSearch] = useState("");

  const kind = props.providers.find(({ id }) => id === providerId)?.kind;
  const words = search.toLowerCase().split(/\s+/);
  const found = models?.filter((model) => {
    const text = `${model.name} ${model.id}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  function load(id: string) {
    setProviderId(id);
    setModels(undefined);
    if (id) void run(() => ai.models(id), setModels);
  }

  return (
    <div className="mt-4 border-l-2 border-rule pl-4">
      <label className="block text-base">
        Hãng
        <select
          value={providerId}
          disabled={busy}
          onChange={(event) => load(event.target.value)}
          className="mt-1 block w-full rounded border border-field bg-paper px-3 py-1"
        >
          <option value="">Chọn hãng</option>
          {props.providers.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {KIND_NAMES[provider.kind]}
              {provider.kind === "custom" && ` (${provider.base_url})`}
            </option>
          ))}
        </select>
      </label>
      {busy && (
        <p role="status" className="mt-2 text-base">
          Đang tải…
        </p>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
      {models && found && kind && (
        <>
          <div className="mt-4">
            <Field
              label={`Tìm trong ${models.length} model`}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <ul className="mt-2 max-h-96 overflow-y-auto">
            {found.slice(0, SHOWN).map((model) => (
              <li key={model.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => ai.setDefault(providerId, model.id), props.update)}
                  className="block w-full cursor-pointer border-b border-rule px-1 py-2 text-left text-base wrap-anywhere hover:underline focus-visible:-outline-offset-2"
                >
                  {model.name}
                  <span className="block text-muted">{modelNote(model, kind)}</span>
                </button>
              </li>
            ))}
          </ul>
          {found.length === 0 && <p className="mt-2 text-base">Không có model nào khớp.</p>}
          {found.length > SHOWN && (
            <p className="mt-2 text-base text-muted">
              Đang hiện {SHOWN} trên {found.length} model. Gõ thêm để tìm hẹp hơn.
            </p>
          )}
        </>
      )}
      <div className="mt-3">
        <Button onClick={props.close}>Đóng</Button>
      </div>
    </div>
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
