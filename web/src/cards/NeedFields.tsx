import type { Need } from "../api/cards";
import { Select } from "../ui";
import { NEED_IDS, NEEDS } from "./text";
import { t } from "../language";

const MOST = 3;

type Props = {
  needs: Need[];
  unwanted: Need | null;
  change: (needs: Need[], unwanted: Need | null) => void;
};

export function NeedFields({ needs, unwanted, change }: Props) {
  return (
    <>
      <fieldset>
        <legend className="font-semibold">{t("Bạn cần gì nhất ở bản tin? Chọn tối đa 3.")}</legend>
        <ul className="mt-3 grid gap-2 @xl:grid-cols-2">
          {NEED_IDS.map((id) => {
            const chosen = needs.includes(id);
            return (
              <li key={id}>
                <label
                  className="flex h-full cursor-pointer items-start gap-3 rounded-card bg-soft p-4 outline-2 -outline-offset-2 outline-transparent transition-[outline-color] has-checked:outline-pine has-disabled:cursor-default has-disabled:opacity-55 has-focus-visible:outline-pine motion-reduce:transition-none"
                >
                  <input
                    type="checkbox"
                    checked={chosen}
                    disabled={!chosen && needs.length >= MOST}
                    onChange={() =>
                      change(
                        chosen ? needs.filter((need) => need !== id) : [...needs, id],
                        unwanted === id ? null : unwanted,
                      )
                    }
                    className="mt-1 size-4 shrink-0 accent-pine outline-none"
                  />
                  <span>
                    <span className="font-bold">{t(NEEDS[id].name)}</span>
                    <span className="block text-sm">{t(NEEDS[id].means)}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="mt-6">
        <Select
          label={t("Loại bạn không cần")}
          value={unwanted ?? ""}
          onChange={(event) => change(needs, (event.target.value || null) as Need | null)}
        >
          <option value="">{t("Không có")}</option>
          {NEED_IDS.filter((id) => !needs.includes(id)).map((id) => (
            <option key={id} value={id}>
              {t(NEEDS[id].name)}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}
