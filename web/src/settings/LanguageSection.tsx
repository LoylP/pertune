import { save } from "../api/languages";
import { type Language, languages, NAMES, t } from "../language";
import { explain } from "../news/text";
import { Say, type Told } from "../Say";
import { Panel, Problem, Select } from "../ui";
import { useAction } from "../useAction";
import { EXAMPLE } from "./example";

const ALL = Object.keys(NAMES) as Language[];

/** Which two languages the user reads, and how that will look. */
export function LanguageSection() {
  const { busy, problem, run } = useAction();
  const now = languages.get();
  const { main, second } = now;
  return (
    <>
      <Panel
        id="language"
        title={t("Song ngữ")}
        note={t("Hai ngôn ngữ hiện cùng lúc, hoặc đổi nhanh bằng nút ở đầu mỗi trang.")}
      >
        <div className="grid gap-4 @xl:grid-cols-2">
          <Select
            label={t("Ngôn ngữ chính")}
            value={main}
            disabled={busy}
            onChange={(event) => {
              const next = event.target.value as Language;
              // Choosing the second one as the main one swaps them.
              void run(() => save({ ...now, main: next, second: next === second ? main : second }));
            }}
          >
            {ALL.map((id) => (
              <option key={id} value={id}>
                {NAMES[id]}
              </option>
            ))}
          </Select>
          <Select
            label={t("Ngôn ngữ thứ hai")}
            value={second ?? ""}
            disabled={busy}
            onChange={(event) => {
              const next = (event.target.value || null) as Language | null;
              void run(() => save({ ...now, second: next, show: next ? "both" : "main" }));
            }}
          >
            <option value="">{t("Không dùng")}</option>
            {ALL.filter((id) => id !== main).map((id) => (
              <option key={id} value={id}>
                {NAMES[id]}
              </option>
            ))}
          </Select>
        </div>
        {problem && <Problem>{explain(problem)}</Problem>}
        <p className="mt-4 text-sm text-muted">
          {t("Đổi cặp ngôn ngữ thì tin viết từ lúc đó theo cặp mới, tin cũ giữ như đang có. Viết thêm ngôn ngữ thứ hai tốn thêm token.")}
        </p>
        <p className="mt-2 text-sm text-muted">
          {t("Nút và menu có tiếng Việt và tiếng Anh. Ngôn ngữ khác dùng nút và menu tiếng Anh.")}
        </p>
      </Panel>
      <Panel id="example" title={t("Tin sẽ trông như thế này")}>
        <div data-kind="model" className="max-w-64 rounded-card bg-kind-deep p-5 text-[1.1875rem] leading-tight font-extrabold text-white">
          <Say words={EXAMPLE as Told} />
        </div>
      </Panel>
    </>
  );
}
