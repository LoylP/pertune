import { type ReactNode, useState } from "react";

import type { CatalogEntry, Provider } from "../api/ai";
import { t } from "../language";
import { Field, Link, SHEET } from "../ui";
import type { Props } from "./AiSection";
import { matches, shortReason } from "./text";

// Shown before the others: one key for many models, then the ones people ask for most.
const FIRST = ["openrouter", "openai", "gemini", "anthropic"];

/** The two ways to give Pertune an AI: a model on this machine, or a provider with a key. */
export function Providers({ settings, state }: Props) {
  const [search, setSearch] = useState("");
  const [all, setAll] = useState(false);
  const local = (catalog: string) => settings.catalog.find(({ id }) => id === catalog)?.on_this_machine ?? false;
  const used = new Set(settings.providers.map((provider) => provider.catalog));
  const free = settings.catalog.filter(({ id }) => id !== "custom" && !used.has(id));
  const keyed = free.filter((entry) => !entry.on_this_machine);
  const first = FIRST.flatMap((id) => keyed.filter((entry) => entry.id === id));
  const found = search.trim() ? keyed.filter((entry) => matches(search, entry.name)) : all ? keyed : first;

  function status(id: string): string {
    if (state.connecting.has(id)) return t("đang kết nối…");
    const provider = state.models?.providers.find((other) => other.provider_id === id);
    if (!provider) return "";
    if (provider.problem) return shortReason(provider.problem);
    if (!provider.loaded) return t("chưa kết nối");
    const ready = provider.models.filter((model) => !model.problem).length;
    if (ready === 0 && provider.models.some((model) => model.problem === "over-limit")) {
      return t("cần đặt hạn mức tháng");
    }
    return t("{0} trên {1} model dùng được", ready, provider.models.length);
  }

  const connected = (providers: Provider[]) =>
    providers.map((provider) => (
      <Choice key={provider.id} on href={`#/settings/provider/${provider.id}`} name={provider.name}>
        {status(provider.id)}
      </Choice>
    ));
  const others = (entries: CatalogEntry[], note: string) =>
    entries.map((entry) => (
      <Choice key={entry.id} href={`#/settings/add/${entry.id}`} name={entry.name}>
        {note}
      </Choice>
    ));

  return (
    <>
      <section aria-labelledby="local" className={SHEET}>
        <h2 id="local" className="text-xl font-bold tracking-[-0.02em]">
          {t("Chạy trên máy bạn")}
        </h2>
        <p className="mt-1 text-sm text-muted">{t("Miễn phí, nội dung không rời máy. Cần máy đủ mạnh, và chậm hơn.")}</p>
        <ul aria-label={t("Chạy trên máy bạn")} className={GRID}>
          {connected(settings.providers.filter(({ catalog }) => local(catalog)))}
          {others(
            free.filter((entry) => entry.on_this_machine),
            t("Chưa nối. Mở chương trình trước, rồi bấm vào đây"),
          )}
          <Choice href="#/settings/add/custom" name={t("Máy chủ của bạn")}>
            {t("Nhập địa chỉ tương thích OpenAI")}
          </Choice>
        </ul>
      </section>
      <section aria-labelledby="providers" className={`mt-3.5 ${SHEET}`}>
        <h2 id="providers" className="text-xl font-bold tracking-[-0.02em]">
          {t("Dùng API key")}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {t("Trả tiền theo lượng dùng, có hạn mức tháng. Key nằm trong kho khoá của máy.")}
        </p>
        <ul aria-label={t("Dùng API key")} className={GRID}>
          {connected(settings.providers.filter(({ catalog }) => !local(catalog)))}
          {others(found, t("Chưa nối"))}
        </ul>
        {found.length === 0 && <p className="mt-3">{t("Không có trong danh mục.")}</p>}
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="w-64 max-w-full">
            <Field
              label={t("Tìm trong {0} hãng", keyed.length)}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          {!all && !search.trim() && keyed.length > first.length && (
            <button
              type="button"
              onClick={() => setAll(true)}
              className="cursor-pointer py-2.5 text-sm font-medium underline underline-offset-4"
            >
              {t("Xem cả {0} hãng", keyed.length)}
            </button>
          )}
        </div>
        <p className="mt-4 text-sm text-muted">
          {t("Có gói Claude, ChatGPT hoặc Gemini mà không muốn mua API?")}{" "}
          <Link href="#/settings/chat">{t("Dùng Pertune trong khung chat AI")}</Link>
        </p>
      </section>
    </>
  );
}

const GRID = "mt-4 grid gap-2.5 @xl:grid-cols-2 @3xl:grid-cols-3";

function Choice(props: { href: string; name: string; on?: boolean; children: ReactNode }) {
  return (
    <li>
      <a
        href={props.href}
        className={`flex h-full flex-col rounded-xl bg-soft px-4 py-3 transition-colors hover:bg-rule motion-reduce:transition-none ${props.on ? "outline-2 -outline-offset-2 outline-good" : ""}`}
      >
        <strong className="font-bold">{props.name}</strong>
        <span className={`mt-0.5 text-[0.8125rem] ${props.on ? "font-semibold text-good" : "text-muted"}`}>
          {props.children}
        </span>
      </a>
    </li>
  );
}
