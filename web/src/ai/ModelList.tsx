import { useEffect, useState } from "react";

import { ai, type AiSettings, type Model, type Provider } from "../api/ai";
import { Button, Field, Problem } from "../ui";
import { explain, modelNote } from "./text";
import { useAction } from "./useAction";

const SHOWN = 50;

type Props = {
  provider: Provider;
  chosen: string | undefined;
  update: (settings: AiSettings) => void;
  close: () => void;
};

/** Loads what this provider offers as soon as it appears. */
export function ModelList({ provider, chosen, update, close }: Props) {
  const { busy, problem, run } = useAction();
  const [models, setModels] = useState<Model[]>();
  const [loadProblem, setLoadProblem] = useState<string>();
  const [search, setSearch] = useState("");

  useEffect(() => {
    let current = true;
    void ai.models(provider.id).then((result) => {
      if (!current) return;
      setModels(result.data);
      setLoadProblem(result.problem);
    });
    return () => {
      current = false;
    };
  }, [provider.id]);

  const words = search.toLowerCase().split(/\s+/);
  const found = (models ?? []).filter((model) => {
    const text = `${model.name} ${model.id}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  return (
    <div className="mt-4 border-l-2 border-rule pl-4">
      {!models && !loadProblem && (
        <p role="status" className="text-base">
          Đang tải danh sách model…
        </p>
      )}
      {loadProblem && (
        <Problem>
          {loadProblem === "bad-key" && !provider.has_key
            ? "Địa chỉ này cần key. Nhập key ở trên, danh sách model sẽ tự hiện."
            : explain(loadProblem)}
        </Problem>
      )}
      {models?.length === 0 && (
        <p className="text-base">
          {provider.kind === "ollama"
            ? "Ollama chưa có model nào. Tải một model bằng lệnh ollama pull, rồi mở lại danh sách."
            : "Hãng không có model nào cho key này."}
        </p>
      )}
      {models && models.length > 0 && (
        <>
          <p className="text-base font-medium">Chọn một model để dùng</p>
          {models.length > 8 && (
            <div className="mt-2">
              <Field
                label={`Tìm trong ${models.length} model`}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          )}
          <ul className="mt-2 max-h-96 overflow-y-auto" aria-label="Model">
            {found.slice(0, SHOWN).map((model) => (
              <li key={model.id}>
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={model.id === chosen}
                  onClick={() =>
                    void run(
                      () => ai.setDefault(provider.id, model.id),
                      (settings) => {
                        update(settings);
                        close();
                      },
                    )
                  }
                  className="block w-full cursor-pointer border-b border-rule px-1 py-2 text-left text-base wrap-anywhere hover:underline focus-visible:-outline-offset-2"
                >
                  {model.name}
                  {model.id === chosen && <strong> (đang dùng)</strong>}
                  <span className="block text-muted">{modelNote(model, provider.kind)}</span>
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
      {problem && <Problem>{explain(problem)}</Problem>}
      <div className="mt-3">
        <Button onClick={close}>Đóng danh sách</Button>
      </div>
    </div>
  );
}
