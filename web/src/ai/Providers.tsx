import { useState } from "react";

import { Field, Link, Panel } from "../ui";
import type { Props } from "./AiSection";
import { matches, shortReason } from "./text";

/** What is connected, and everything that could be. */
export function Providers({ settings, state }: Props) {
  const [search, setSearch] = useState("");
  const used = new Set(settings.providers.map((provider) => provider.catalog));
  const free = settings.catalog.filter((entry) => entry.id !== "custom" && !used.has(entry.id));
  const found = free.filter((entry) => matches(search, entry.name));

  function status(id: string): string {
    if (state.connecting.has(id)) return "đang kết nối…";
    const provider = state.models?.providers.find((other) => other.provider_id === id);
    if (!provider) return "";
    if (provider.problem) return shortReason(provider.problem);
    if (!provider.loaded) return "chưa kết nối";
    const ready = provider.models.filter((model) => !model.problem).length;
    if (ready === 0 && provider.models.some((model) => model.problem === "over-limit")) {
      return "cần đặt hạn mức tháng";
    }
    return `${ready} trên ${provider.models.length} model dùng được`;
  }

  return (
    <Panel id="providers" title="Hãng AI" note="Model của mọi hãng đã kết nối hiện ở mọi chỗ chọn model.">
      <h3 className="font-bold">Đã kết nối</h3>
      {settings.providers.length === 0 ? (
        <p className="mt-1">
          Chưa có hãng nào. Nếu máy có Ollama, bắt đầu từ đó: miễn phí và không cần key.
        </p>
      ) : (
        <ul className="mt-1" aria-label="Đã kết nối">
          {settings.providers.map((provider) => (
            <li
              key={provider.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-rule py-3"
            >
              <Link href={`#/settings/provider/${provider.id}`}>{provider.name}</Link>
              <span className="text-sm text-muted">{status(provider.id)}</span>
            </li>
          ))}
        </ul>
      )}

      <h3 className="mt-8 font-bold">Thêm hãng</h3>
      <div className="mt-1">
        <Field
          label="Tìm hãng"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Thêm hãng">
        {found.map((entry) => (
          <li key={entry.id}>
            <a
              href={`#/settings/add/${entry.id}`}
              className="block rounded-lg bg-soft px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-rule motion-reduce:transition-none"
            >
              {entry.name}
            </a>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="text-base">Không có trong danh mục.</p>}
      <p className="mt-4 text-sm">
        Không thấy hãng bạn cần? <Link href="#/settings/add/custom">Thêm hãng khác</Link> bằng địa
        chỉ tương thích OpenAI.
      </p>
    </Panel>
  );
}
