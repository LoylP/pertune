import { useEffect, useState } from "react";

import { news, type Source } from "../api/news";
import { Link, Section } from "../ui";
import { moment, PIPELINES, runText } from "./text";
import { usePipelines } from "./usePipelines";

/** The part of Settings that leads to sources and pipelines. */
export function NewsSection() {
  const state = usePipelines();
  const [sources, setSources] = useState<Source[]>();

  useEffect(() => {
    void news.sources().then((result) => setSources(result.data));
  }, []);

  const on = sources?.filter((source) => source.enabled) ?? [];
  const broken = on.filter((source) => source.problem).length;
  return (
    <>
      <Section id="sources" title="Nguồn tin">
        {sources && (
          <p className="mt-2">
            {on.length} trên {sources.length} nguồn đang bật
            {broken > 0 && `, ${broken} nguồn bị lỗi`}.
          </p>
        )}
        <p className="mt-1">
          <Link href="#/settings/sources">Xem và thêm nguồn</Link>
        </p>
      </Section>
      <Section id="pipelines" title="Pipeline">
        <ul className="mt-2">
          {(["news", "rankings", "cards"] as const).map((id) => {
            const pipeline = state.get(id);
            const last = pipeline?.runs[0];
            return (
              <li key={id} className="border-b border-rule py-2">
                {PIPELINES[id].name}
                <span className="block text-base text-muted">
                  {pipeline &&
                    (!pipeline.enabled
                      ? "Đang tắt"
                      : last
                        ? `${runText(id, last)}, ${moment(last.started_at)}`
                        : "Chưa chạy lần nào")}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2">
          <Link href="#/settings/pipelines">Xem, bật tắt và chạy lại</Link>
        </p>
      </Section>
    </>
  );
}
