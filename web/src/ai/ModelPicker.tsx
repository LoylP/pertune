import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import type { Choice, Model, Models, ProviderModels } from "../api/ai";
import { BOX, Link } from "../ui";
import { matches, modelNote, shortReason } from "./text";
import { t } from "../language";

const SHOWN_EACH = 50;

type Props = {
  label: string;
  models: Models;
  chosen: Choice | null;
  choose: (choice: Choice) => void;
  disabled?: boolean;
};

/** The one way to pick a model anywhere in Pertune: every usable model of every provider. */
export function ModelPicker({ label, models, chosen, choose, disabled }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const groups = models.providers
    .map((provider) => {
      const usable = provider.models.filter(
        (model) => !model.problem && matches(search, provider.name, model.name, model.id),
      );
      return { provider, shown: usable.slice(0, SHOWN_EACH), hidden: Math.max(0, usable.length - SHOWN_EACH) };
    })
    .filter(({ shown }) => shown.length > 0);
  const options = groups.flatMap(({ provider, shown }) => shown.map((model) => ({ provider, model })));
  const current = Math.min(active, options.length - 1);
  const optionId = (index: number) => `${id}-${index}`;

  useEffect(() => {
    if (open) document.getElementById(`${id}-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [open, id, current]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function pick(provider: ProviderModels, model: Model) {
    choose({ provider_id: provider.provider_id, model: model.id });
    close();
  }

  function press(event: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    const step = steps[event.key];
    const option = options[current];
    // Enter also finishes a word when typing Vietnamese; that is not a choice.
    if (event.nativeEvent.isComposing) return;
    if (step && options.length > 0) setActive((current + step + options.length) % options.length);
    else if (event.key === "Enter" && option) pick(option.provider, option.model);
    else return;
    event.preventDefault();
  }

  const owner = models.providers.find(({ provider_id }) => provider_id === chosen?.provider_id);
  const name = owner?.models.find((model) => model.id === chosen?.model)?.name ?? chosen?.model;
  let index = 0;

  return (
    <div
      ref={box}
      className="relative text-base"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) close();
      }}
      onBlur={(event) => {
        if (!box.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <span id={`${id}-label`} className="text-sm font-semibold">{label}</span>
      <button
        ref={button}
        type="button"
        id={`${id}-button`}
        aria-labelledby={`${id}-label ${id}-button`}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          setSearch("");
          setActive(0);
          setOpen(!open);
        }}
        className="mt-1 flex w-full cursor-pointer items-baseline justify-between gap-3 rounded-lg border border-field px-3 py-2 text-left disabled:cursor-default disabled:text-muted"
      >
        <span className="wrap-anywhere">
          {chosen ? `${name}${owner ? `, ${owner.name}` : ""}` : t("Chọn model")}
        </span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        // Focusable, so a click on empty space inside does not count as leaving.
        <div
          tabIndex={-1}
          className="absolute inset-x-0 z-10 mt-1 rounded-card border border-field bg-paper p-3 shadow-xl shadow-ink/10 outline-none"
        >
          <input
            autoFocus
            type="search"
            role="combobox"
            aria-label={t("Tìm trong tất cả model")}
            placeholder={t("Tìm trong tất cả model")}
            aria-expanded="true"
            aria-controls={`${id}-list`}
            aria-activedescendant={options.length > 0 ? optionId(current) : undefined}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setActive(0);
            }}
            onKeyDown={press}
            className={BOX}
          />
          <div id={`${id}-list`} role="listbox" aria-label={label} className="mt-2 max-h-80 overflow-y-auto">
            {groups.map(({ provider, shown, hidden }) => (
              <div key={provider.provider_id} role="group" aria-label={provider.name}>
                <p aria-hidden="true" className="px-2 pt-3 pb-1 text-sm font-bold">
                  {provider.name}
                </p>
                {shown.map((model) => {
                  const mine = index++;
                  const selected =
                    chosen?.provider_id === provider.provider_id && chosen.model === model.id;
                  return (
                    <div
                      key={model.id}
                      id={optionId(mine)}
                      role="option"
                      aria-selected={selected}
                      // Keep the focus in the search box.
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(provider, model)}
                      className={`cursor-pointer rounded-lg px-2 py-1.5 wrap-anywhere hover:bg-soft ${mine === current ? "bg-soft" : ""}`}
                    >
                      {model.name}
                      {selected && <strong>{t("(đang chọn)")}</strong>}
                      <span className="block text-sm text-muted">{modelNote(model)}</span>
                    </div>
                  );
                })}
                {hidden > 0 && (
                  <p className="px-2 py-1 text-muted">{t("Còn {0} model nữa. Gõ để tìm.", hidden)}</p>
                )}
              </div>
            ))}
          </div>
          {options.length === 0 && (
            <p className="py-2">
              {search ? t("Không có model nào khớp.") : t("Chưa có model nào dùng được.")}
            </p>
          )}
          <Unusable models={models} search={search} />
        </div>
      )}
    </div>
  );
}

/** What is missing from the list, why, and where to fix it. */
function Unusable({ models, search }: { models: Models; search: string }) {
  const rows = models.providers.flatMap((provider) => {
    const blocked = provider.models.filter(
      (model) => model.problem && matches(search, provider.name, model.name, model.id),
    );
    if (provider.problem) {
      return blocked.length > 0 || matches(search, provider.name)
        ? [{ provider, reason: provider.problem, names: t("tất cả model") }]
        : [];
    }
    return [...Map.groupBy(blocked, (model) => model.problem ?? "")].map(([reason, some]) => ({
      provider,
      reason,
      names:
        some.length <= 3
          ? some.map((model) => model.name).join(", ")
          : t("{0} model, gồm {1}", some.length, some[0]?.name),
    }));
  });
  if (rows.length === 0) return null;
  return (
    <details className="mt-3 border-t border-rule pt-2">
      <summary className="cursor-pointer">{t("Chưa dùng được")}</summary>
      <ul className="max-h-48 overflow-y-auto">
        {rows.map(({ provider, reason, names }) => (
          <li key={`${provider.provider_id} ${reason}`} className="py-1 wrap-anywhere">
            <strong className="font-semibold">{provider.name}</strong>: {names}
            <span className="block text-sm text-muted">
              {shortReason(reason)}.{" "}
              {reason !== "ai-off" && reason !== "over-limit" && (
                <Link href={`#/settings/provider/${provider.provider_id}`}>{t("Sửa")}</Link>
              )}
              {reason === "over-limit" && t("Tăng hạn mức ở Settings, mục AI.")}
              {reason === "ai-off" && t("Bật lại ở Settings, mục AI.")}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
