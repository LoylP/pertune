import type { Need } from "../api/cards";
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
      <fieldset className="mt-4">
        <legend className="font-semibold">Bạn cần gì nhất ở tin AI? Chọn tối đa 3.</legend>
        <ul className="mt-2 grid gap-2">
          {NEED_IDS.map((id) => {
            const chosen = needs.includes(id);
            return (
              <li key={id}>
                <label className="flex items-baseline gap-2">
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
                    className="size-4 shrink-0 accent-ink"
                  />
                  <span>
                    {NEEDS[id].name}
                    <span className="text-base text-muted">: {NEEDS[id].means.toLowerCase()}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <label className="mt-6 block text-base">
        Loại bạn không cần
        <select
          value={unwanted ?? ""}
          onChange={(event) => change(needs, (event.target.value || null) as Need | null)}
          className="mt-1 block w-full rounded border border-field bg-paper px-3 py-1.5"
        >
          <option value="">Không có</option>
          {NEED_IDS.filter((id) => !needs.includes(id)).map((id) => (
            <option key={id} value={id}>
              {NEEDS[id].name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
