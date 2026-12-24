import type { Need } from "../api/cards";
import { Select } from "../ui";
import { NEED_IDS, NEEDS } from "./text";

const MOST = 3;

type Props = {
  needs: Need[];
  unwanted: Need | null;
  change: (needs: Need[], unwanted: Need | null) => void;
};

export function NeedFields({ needs, unwanted, change }: Props) {
  return (
    <>
      <fieldset className="mt-6">
        <legend className="font-semibold">Bạn cần gì nhất ở tin AI? Chọn tối đa 3.</legend>
        <ul className="mt-3 grid gap-2 @xl:grid-cols-2">
          {NEED_IDS.map((id) => {
            const chosen = needs.includes(id);
            return (
              <li key={id}>
                <label
                  data-need={id}
                  className="flex h-full cursor-pointer items-start gap-3 rounded-card bg-need-tint p-4 outline-2 -outline-offset-2 outline-transparent transition-[outline-color] has-checked:outline-need has-disabled:cursor-default has-disabled:opacity-55 has-focus-visible:outline-ink motion-reduce:transition-none"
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
                    className="mt-1 size-4 shrink-0 accent-need outline-none"
                  />
                  <span>
                    <span className="font-bold text-need">{NEEDS[id].name}</span>
                    <span className="block text-sm">{NEEDS[id].means}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="mt-6">
        <Select
          label="Loại bạn không cần"
          value={unwanted ?? ""}
          onChange={(event) => change(needs, (event.target.value || null) as Need | null)}
        >
          <option value="">Không có</option>
          {NEED_IDS.filter((id) => !needs.includes(id)).map((id) => (
            <option key={id} value={id}>
              {NEEDS[id].name}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}
