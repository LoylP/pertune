import { type FormEvent, useState } from "react";

import { ai, type Model, type ProviderModels } from "../api/ai";
import { Button, Check, Field, Problem, Section } from "../ui";
import { explain, matches, modelNote, parseDollars } from "./text";
import { useAction } from "../useAction";

const SHOWN = 50;

type Props = {
  list: ProviderModels;
  pricesAt: number | null;
  changed: () => Promise<unknown>;
};

/** Turn models on and off, and correct prices. */
export function ProviderModelList({ list, pricesAt, changed }: Props) {
  const [search, setSearch] = useState("");
  const found = list.models.filter((model) => matches(search, model.name, model.id));
  const usesReference = list.models.some((model) => model.price_source === "reference");
  return (
    <Section id="models" title="Model">
      <p className="mt-1 text-base text-muted">
        Model đang bật và biết giá sẽ có trong mọi chỗ chọn model.
        {usesReference &&
          pricesAt !== null &&
          ` Giá tham khảo lấy từ models.dev ngày ${new Date(pricesAt * 1000).toLocaleDateString("vi-VN")}, có thể sai.`}
      </p>
      {list.models.length > 8 && (
        <div className="mt-3">
          <Field
            label={`Tìm trong ${list.models.length} model`}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      )}
      <ul className="mt-2" aria-label="Model">
        {found.slice(0, SHOWN).map((model) => (
          <Row key={model.id} providerId={list.provider_id} model={model} changed={changed} />
        ))}
      </ul>
      {found.length === 0 && <p className="mt-2 text-base">Không có model nào khớp.</p>}
      {found.length > SHOWN && (
        <p className="mt-2 text-base text-muted">
          Đang hiện {SHOWN} trên {found.length} model. Gõ thêm để tìm hẹp hơn.
        </p>
      )}
    </Section>
  );
}

function Row(props: { providerId: string; model: Model; changed: Props["changed"] }) {
  const { providerId, model, changed } = props;
  const { busy, problem, run } = useAction();
  const [pricing, setPricing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const canPrice = model.price_source !== "provider" && !model.on_this_machine;
  const shown = (amount?: number) => (amount === undefined ? "" : String(amount / 1_000_000));

  function savePrice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = parseDollars(String(form.get("input")));
    const output = parseDollars(String(form.get("output")));
    setInvalid(input === null || output === null);
    if (input === null || output === null) return;
    void run(
      () => ai.declarePrice(providerId, { model: model.id, input, output }),
      () => {
        setPricing(false);
        void changed();
      },
    );
  }

  return (
    <li className="border-b border-rule py-2 text-base wrap-anywhere" aria-label={model.name}>
      <Check
        label={model.name}
        checked={model.enabled}
        disabled={busy}
        onChange={(event) => {
          const enabled = event.target.checked;
          void run(() => ai.switchModel(providerId, { model: model.id, enabled }), () => void changed());
        }}
      />
      <p className="pl-6 text-muted">
        {modelNote(model)}
        {canPrice && !pricing && (
          <>
            {" · "}
            <button
              type="button"
              onClick={() => setPricing(true)}
              aria-label={`${model.price ? "Sửa giá" : "Nhập giá"} của ${model.name}`}
              className="cursor-pointer text-ink underline underline-offset-4"
            >
              {model.price ? "Sửa giá" : "Nhập giá"}
            </button>
          </>
        )}
      </p>
      {pricing && (
        <form onSubmit={savePrice} className="mt-2 pl-6">
          <p className="text-muted">Tính bằng USD cho một triệu token, theo bảng giá của hãng.</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Field label="Giá đầu vào" name="input" inputMode="decimal" defaultValue={shown(model.price?.input)} required />
            <Field label="Giá đầu ra" name="output" inputMode="decimal" defaultValue={shown(model.price?.output)} required />
          </div>
          <div className="mt-2 flex gap-3">
            <Button type="submit" disabled={busy}>
              Lưu giá
            </Button>
            <Button onClick={() => setPricing(false)}>Thôi</Button>
          </div>
          {invalid && <Problem>Giá phải là một số, ví dụ 0,3.</Problem>}
        </form>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </li>
  );
}
