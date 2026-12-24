import { useState, type FormEvent } from "react";

import { ai, type AiSettings, type Provider } from "../api/ai";
import { Button, Check, Field, Problem } from "../ui";
import { ModelList } from "./ModelList";
import { explain, KIND_NAMES } from "./text";
import { useAction } from "./useAction";

type Props = {
  provider: Provider;
  keyStoreAvailable: boolean;
  /** Just added by the user, so show its models without another click. */
  isNew: boolean;
  chosenModel: string | undefined;
  update: (settings: AiSettings) => void;
};

export function ProviderCard({ provider, keyStoreAvailable, isNew, chosenModel, update }: Props) {
  const { id, kind } = provider;
  const { busy, problem, run } = useAction();
  const [checked, setChecked] = useState<string>();
  const [removing, setRemoving] = useState(false);
  const needsKey = kind === "gemini" || kind === "openrouter";
  const editable = kind === "ollama" || kind === "custom";
  // The number changes to load the list afresh. Null: closed.
  const [list, setList] = useState<number | null>(isNew && !needsKey ? 0 : null);
  const openList = () => setList((current) => (current ?? 0) + 1);

  function check(then?: () => void) {
    setChecked(undefined);
    void run(
      () => ai.check(id),
      ({ key_confirmed }) => {
        setChecked(
          key_confirmed
            ? "Kết nối được."
            : "Kết nối được, nhưng chưa chắc key đúng. Hãy chọn model rồi bấm Thử model.",
        );
        then?.();
      },
    );
  }

  function keySaved(settings: AiSettings) {
    update(settings);
    setList(null);
    // Some providers list models even for a wrong key, so check the key first.
    check(openList);
  }

  function addressSaved(settings: AiSettings) {
    update(settings);
    setChecked(undefined);
    openList();
  }

  return (
    <li className="border-b border-rule py-6" aria-label={KIND_NAMES[kind]}>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-semibold">{KIND_NAMES[kind]}</h3>
        <Check
          label="Bật"
          checked={provider.enabled}
          disabled={busy}
          onChange={(event) => {
            const enabled = event.target.checked;
            void run(() => ai.changeProvider(id, { enabled }), update);
          }}
        />
      </div>
      {!editable && (
        <p className="text-base wrap-anywhere text-muted">{provider.base_url}</p>
      )}
      <DataRule kind={kind} />

      {kind !== "ollama" && (
        <KeyForm
          // A saved key or a new address starts the form afresh.
          key={`${provider.has_key} ${provider.base_url}`}
          provider={provider}
          optional={!needsKey}
          available={keyStoreAvailable}
          update={keySaved}
        />
      )}
      {(kind === "gemini" || kind === "custom") && (
        <div className="mt-4 text-base">
          <Check
            label={
              kind === "gemini" ? "Key này thuộc gói miễn phí" : "Địa chỉ này không tính tiền"
            }
            checked={provider.free}
            disabled={busy}
            onChange={(event) => {
              const free = event.target.checked;
              void run(() => ai.changeProvider(id, { free }), update);
            }}
          />
          {kind === "gemini" && (
            <p className="mt-1 text-muted">
              Với gói miễn phí, Google có thể dùng nội dung gửi đi để cải thiện sản phẩm và
              người thật có thể đọc.
            </p>
          )}
        </div>
      )}
      {editable && <AddressForm key={provider.base_url} provider={provider} update={addressSaved} />}

      {list !== null && provider.enabled && (
        <ModelList
          key={list}
          provider={provider}
          chosen={chosenModel}
          update={update}
          close={() => setList(null)}
        />
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {list === null && (
          <Button onClick={openList} disabled={!provider.enabled || (needsKey && !provider.has_key)}>
            {chosenModel ? "Đổi model" : "Chọn model"}
          </Button>
        )}
        <Button onClick={() => check()} disabled={busy || (needsKey && !provider.has_key)}>
          Kiểm tra kết nối
        </Button>
        {removing ? (
          <>
            <span className="text-base">
              {provider.has_key ? "Xoá cả cấu hình và key?" : "Xoá cấu hình này?"}
            </span>
            <Button disabled={busy} onClick={() => void run(() => ai.remove(id), update)}>
              Xoá
            </Button>
            <Button onClick={() => setRemoving(false)}>Giữ lại</Button>
          </>
        ) : (
          <Button onClick={() => setRemoving(true)}>Xoá hãng</Button>
        )}
      </div>
      <p role="status" className="mt-2 text-base empty:hidden">
        {busy ? "Đang làm…" : checked}
      </p>
      {problem && <Problem>{explain(problem)}</Problem>}
    </li>
  );
}

function DataRule({ kind }: { kind: Provider["kind"] }) {
  const rules = {
    gemini: "Chỉ nhận nội dung công khai.",
    openrouter:
      "Nhận nội dung công khai và chủ đề bạn đã duyệt. Với chủ đề, Pertune yêu cầu không lưu dữ liệu.",
    ollama:
      "Model chạy trên máy này nhận nội dung công khai và chủ đề bạn đã duyệt. Model trên mây chỉ nhận nội dung công khai.",
    custom: "Chỉ nhận nội dung công khai.",
  };
  return <p className="mt-1 text-base text-muted">{rules[kind]}</p>;
}

function KeyForm(props: {
  provider: Provider;
  optional: boolean;
  available: boolean;
  update: Props["update"];
}) {
  const { provider, optional, available, update } = props;
  const { busy, problem, run } = useAction();
  const [editing, setEditing] = useState(!provider.has_key);

  if (!available) return <Problem>{explain("key-store-unavailable")}</Problem>;
  if (!editing) {
    return (
      <p className="mt-4 flex items-center gap-3 text-base">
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
    <form onSubmit={save} className="mt-4">
      <Field
        label={optional ? "Key, nếu địa chỉ này cần" : "Key"}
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

function AddressForm({ provider, update }: Pick<Props, "provider" | "update">) {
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
            <p className="mt-1 text-base text-muted">
              Đổi địa chỉ sẽ xoá key đang lưu, để key không bị gửi tới nơi khác.
            </p>
          )}
        </div>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </form>
  );
}
