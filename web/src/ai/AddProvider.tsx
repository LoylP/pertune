import { type FormEvent, useState } from "react";

import { route } from "#host";

import { ai } from "../api/ai";
import { Button, Field, Link, Problem, SHEET } from "../ui";
import type { Props } from "./AiSection";
import { explain } from "./text";
import { t } from "../language";

/** One form for every provider: only asks for what that provider needs. */
export function AddProvider({ catalogId, settings, update, state }: Props & { catalogId: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const entry = settings.catalog.find(({ id }) => id === catalogId);
  if (!entry) return <Problem>{t("Không có hãng này trong danh mục.")}</Problem>;
  const custom = entry.id === "custom";
  const noKeyStore = entry.key === "required" && !settings.key_store_available;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim() || undefined;
    const key = text("key");
    // Empty the field at once, so the key does not stay in the page.
    const field = event.currentTarget.elements.namedItem("key");
    if (field instanceof HTMLInputElement) field.value = "";
    setBusy(true);
    setProblem(undefined);
    const added = await ai.add({ catalog: catalogId, name: text("name"), base_url: text("address") });
    const id = added.data?.providers.at(-1)?.id;
    if (!added.data || !id) {
      setBusy(false);
      return setProblem(added.problem);
    }
    const saved = key ? await ai.saveKey(id, key) : added;
    if (!saved.data) {
      // Leave nothing half connected behind.
      await ai.remove(id);
      setBusy(false);
      return setProblem(saved.problem);
    }
    update(saved.data);
    void state.connect(id);
    route.replace(`#/settings/provider/${id}`);
  }

  return (
    <>
      <Link href="#/settings/ai">{t("Tất cả hãng AI")}</Link>
      <div className={`mt-4 ${SHEET}`}>
        <h2 className="text-2xl leading-tight font-extrabold tracking-[-0.025em]">
          {custom ? t("Thêm hãng khác") : t("Thêm {0}", entry.name)}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {custom
            ? t("Dùng được với mọi nơi tương thích OpenAI, qua HTTPS hoặc trên chính máy này.")
            : entry.on_this_machine
              ? t("Mở {0} trên máy trước, rồi kết nối. Địa chỉ dưới đây thường không phải sửa.", entry.name)
              : t("Kết nối xong, model của hãng tự hiện ra.")}
        </p>
        {noKeyStore ? (
          <Problem>{explain("key-store-unavailable")}</Problem>
        ) : (
          <form onSubmit={(event) => void save(event)} className="mt-6 grid max-w-xl gap-4">
            {custom && <Field label={t("Tên")} name="name" maxLength={60} required />}
            {entry.address !== null && (
              <Field
                label={custom ? t("Địa chỉ, ví dụ https://ai.example/v1") : t("Địa chỉ")}
                name="address"
                defaultValue={entry.address}
                spellCheck={false}
                required
              />
            )}
            {entry.key !== "none" && settings.key_store_available && (
              <div>
                <Field
                  label={entry.key === "required" ? "Key" : t("Key, nếu nơi này cần")}
                  name="key"
                  type="password"
                  autoComplete="off"
                  required={entry.key === "required"}
                />
                <p className="mt-2 text-sm text-muted">
                  {entry.key_url && (
                    <>
                      <Link href={entry.key_url} target="_blank" rel="noreferrer">{t("Lấy key ở trang của {0}", entry.name)}</Link>
                      .{" "}
                    </>
                  )}{t("Nên tạo key riêng cho Pertune và đặt hạn mức cả ở phía hãng. Key nằm trong kho khoá của máy, nhưng chương trình khác chạy bằng cùng bản Python vẫn có thể đọc được.")}</p>
              </div>
            )}
            <div className="flex items-center gap-4">
              <Button type="submit" disabled={busy}>
                {busy ? t("Đang kết nối…") : t("Kết nối")}
              </Button>
              <Link href="#/settings/ai">{t("Thôi")}</Link>
            </div>
          </form>
        )}
        {problem && <Problem>{explain(problem)}</Problem>}
      </div>
    </>
  );
}
