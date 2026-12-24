import type { Need, Profile } from "../api/cards";
import { NEEDS } from "./text";

const list = (names: string[]) => new Intl.ListFormat("vi", { type: "conjunction" }).format(names);

/** What Pertune believes, in sentences the user can check. */
export function Understood({ profile }: { profile: Profile }) {
  const names = profile.needs.map((need) => NEEDS[need].name);
  const won = new Map<Need, number>();
  for (const pick of profile.picked ?? []) {
    won.set(pick.won, (won.get(pick.won) ?? 0) + 1);
    won.set(pick.lost, (won.get(pick.lost) ?? 0) - 1);
  }
  const leaning = [...won].filter(([, times]) => times > 0).map(([need]) => NEEDS[need].name);
  return (
    <ul className="mt-3 list-disc pl-5">
      <li>Bạn cần nhất: {list(names)}.</li>
      {profile.unwanted && <li>Bạn không cần: {NEEDS[profile.unwanted].name}.</li>}
      {profile.role && <li>Bạn làm: {profile.role}.</li>}
      {profile.goals && <li>Bạn đang muốn: {profile.goals}</li>}
      {leaning.length > 0 && <li>Khi chọn giữa các cặp tin, bạn nghiêng về {list(leaning)}.</li>}
      <li>
        {(profile.words ?? []).length > 0
          ? "Pertune sẽ ưu tiên tin có các từ ở ô dưới."
          : "Pertune chưa có từ nào để ưu tiên."}
      </li>
    </ul>
  );
}
