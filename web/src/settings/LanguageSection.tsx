import { save } from "../api/languages";
import { type Language, language, NAMES, t } from "../language";
import { explain } from "../news/text";
import { Panel, Problem, Select } from "../ui";
import { useAction } from "../useAction";

const ALL = Object.keys(NAMES) as Language[];

export function LanguageSection() {
  const { busy, problem, run } = useAction();
  return (
    <Panel
      id="language"
      title={t("Ngôn ngữ")}
      note={t("Cho nút, menu và ngày tháng. Lời bạn gõ và tin tức giữ nguyên như gốc.")}
    >
      <Select
        label={t("Ngôn ngữ của app")}
        value={language.get()}
        disabled={busy}
        onChange={(event) => {
          const next = event.target.value as Language;
          void run(() => save(next));
        }}
      >
        {ALL.map((id) => (
          <option key={id} value={id}>
            {NAMES[id]}
          </option>
        ))}
      </Select>
      {problem && <Problem>{explain(problem)}</Problem>}
    </Panel>
  );
}
