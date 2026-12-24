import { useState, type FormEvent } from "react";

import { ai, type Provider } from "../api/ai";
import { Button, Check, Field, Link, Problem, Section, SHEET, Switch } from "../ui";
import type { Props } from "./AiSection";
import { ProviderModelList } from "./ProviderModelList";
import { explain } from "./text";
import { useAction } from "../useAction";

/** One connected provider: its key, address and models. */
export function ProviderPage({ providerId, ...props }: Props & { providerId: string }) {
  const { settings, update, state } = props;
  const { busy, problem, run } = useAction();
  const provider = settings.providers.find(({ id }) => id === providerId);
  if (!provider) {
    return (
      <p>
        Hãng này không còn nữa. <Link href="#/settings/ai">Về mục AI</Link>
      </p>
    );
  }
  const { id } = provider;
  const list = state.models?.providers.find((other) => other.provider_id === id);
  const connecting = state.connecting.has(id);
  const connect = () => void state.connect(id);
  const changed = (next: typeof settings) => {
    update(next);
    connect();
  };

  return (
    <>
      <Link href="#/settings/ai">Tất cả hãng AI</Link>
      <div className={`mt-4 ${SHEET}`}>
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl leading-tight font-extrabold tracking-[-0.025em] wrap-anywhere">{provider.name}</h2>
          <Switch
            label="Bật"
            checked={provider.enabled}
            disabled={busy}
            onChange={(event) => {
              const enabled = event.target.checked;
              void run(() => ai.changeProvider(id, { enabled }), update);
            }}
          />
        </div>
        <p className="mt-1 text-sm text-muted">{DATA_RULES[provider.kind]}</p>

        <div role="status" className="mt-4">
          {connecting
            ? "Đang kết nối…"
            : list?.loaded &&
              !list.problem &&
              (provider.has_key && !provider.confirms_key
                ? "Kết nối được, nhưng nơi này không cho biết key đúng hay sai. Hãy thử một model."
                : "Kết nối được.")}
        </div>
        {!connecting && list?.problem && (
          <Problem>
            {list.problem === "bad-key" && !provider.has_key
              ? "Nơi này cần key. Hãy nhập key bên dưới."
              : explain(list.problem)}
          </Problem>
        )}
        {problem && <Problem>{explain(problem)}</Problem>}
        <div className="mt-3">
          <Button onClick={connect} disabled={connecting || !provider.enabled || !settings.enabled}>
            Tải lại model
          </Button>
        </div>
      </div>

      {list && list.models.length > 0 ? (
        <ProviderModelList list={list} pricesAt={state.models?.prices_at ?? null} changed={state.load} />
      ) : (
        !connecting &&
        list?.loaded &&
        !list.problem && (
          <p className="mt-4">
            {provider.kind === "ollama"
              ? "Ollama chưa có model nào. Tải một model bằng lệnh ollama pull, rồi bấm Tải lại model."
              : "Hãng không có model nào cho key này."}
          </p>
        )
      )}

      {provider.kind !== "claude-code" && (
        <Section id="connection" title="Kết nối">
          {provider.key !== "none" && (
            <KeyForm
              // A saved key or a new address starts the form afresh.
              key={`${provider.has_key} ${provider.base_url}`}
              provider={provider}
              available={settings.key_store_available}
              update={changed}
            />
          )}
          {(provider.kind === "gemini" || provider.kind === "custom") && (
            <div className="mt-4 text-base">
              <Check
                label="Không tính tiền: key thuộc gói miễn phí, hoặc nơi này không thu phí"
                checked={provider.free}
                disabled={busy}
                onChange={(event) => {
                  const free = event.target.checked;
                  void run(() => ai.changeProvider(id, { free }), update);
                }}
              />
              {provider.kind === "gemini" && (
                <p className="mt-1 text-muted">
                  Với gói miễn phí, Google có thể dùng nội dung gửi đi để cải thiện sản phẩm và
                  người thật có thể đọc.
                </p>
              )}
            </div>
          )}
          {provider.address_can_change ? (
            <AddressForm key={provider.base_url} provider={provider} update={changed} />
          ) : (
            <p className="mt-4 text-sm wrap-anywhere text-muted">{provider.base_url}</p>
          )}
        </Section>
      )}
      <Remove {...props} provider={provider} />
    </>
  );
}

const DATA_RULES = {
  gemini: "Chỉ nhận nội dung công khai.",
  openrouter:
    "Nhận nội dung công khai và chủ đề bạn đã duyệt. Với chủ đề, Pertune yêu cầu không lưu dữ liệu.",
  ollama:
    "Model chạy trên máy này nhận nội dung công khai và chủ đề bạn đã duyệt. Model trên mây chỉ nhận nội dung công khai.",
  custom: "Chỉ nhận nội dung công khai.",
  "claude-code":
    "Chương trình bạn đã cài trên máy này. Chỉ nhận nội dung công khai, và gửi tới Anthropic bằng tài khoản của bạn. Lượng dùng tính vào gói Claude.",
};

type FormProps = { provider: Provider; update: Props["update"] };

function KeyForm({ provider, available, update }: FormProps & { available: boolean }) {
  const { busy, problem, run } = useAction();
  const [editing, setEditing] = useState(!provider.has_key);

  if (!available) return <Problem>{explain("key-store-unavailable")}</Problem>;
  if (!editing) {
    return (
      <p className="mt-3 flex items-center gap-3">
        Đã có key trong kho khoá của máy.
        <Button onClick={() => setEditing(true)}>Thay key</Button>
      </p>
    );
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const key = String(new FormData(form).get("key")).trim();
    // Empty the field at once, so the key does not stay in the page.
    form.reset();
    void run(
      () => ai.saveKey(provider.id, key),
      (settings) => {
        setEditing(false);
        update(settings);
      },
    );
  }

  return (
    <form onSubmit={save} className="mt-3">
      <Field
        label={provider.key === "required" ? "Key" : "Key, nếu nơi này cần"}
        name="key"
        type="password"
        autoComplete="off"
        required
      />
      <div className="mt-2 flex gap-3">
        <Button type="submit" disabled={busy}>
          Lưu key
        </Button>
        {provider.has_key && <Button onClick={() => setEditing(false)}>Thôi</Button>}
      </div>
      {problem && <Problem>{explain(problem)}</Problem>}
    </form>
  );
}

function AddressForm({ provider, update }: FormProps) {
  const { busy, problem, run } = useAction();
  const [address, setAddress] = useState(provider.base_url);
  const changed = address.trim() !== provider.base_url;
  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault();
        void run(() => ai.changeProvider(provider.id, { base_url: address }), update);
      }}
    >
      <Field
        label="Địa chỉ"
        value={address}
        onChange={(event) => setAddress(event.target.value)}
        spellCheck={false}
        required
      />
      {changed && (
        <div className="mt-2">
          <Button type="submit" disabled={busy}>
            Lưu địa chỉ
          </Button>
          {provider.has_key && (
            <p className="mt-1 text-sm text-muted">
              Đổi địa chỉ sẽ xoá key đang lưu, để key không bị gửi tới nơi khác.
            </p>
          )}
        </div>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </form>
  );
}

function Remove({ provider, update }: FormProps) {
  const { busy, problem, run } = useAction();
  const [asking, setAsking] = useState(false);
  return (
    <div className="mt-6">
      {asking ? (
        <div className="flex flex-wrap items-center gap-3 text-base">
          {provider.has_key ? "Xoá cả cấu hình và key?" : "Xoá cấu hình này?"}
          <Button
            disabled={busy}
            onClick={() =>
              void run(
                () => ai.remove(provider.id),
                (settings) => {
                  window.location.replace("#/settings/ai");
                  update(settings);
                },
              )
            }
          >
            Xoá
          </Button>
          <Button onClick={() => setAsking(false)}>Giữ lại</Button>
        </div>
      ) : (
        <Button onClick={() => setAsking(true)}>Xoá hãng</Button>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </div>
  );
}
