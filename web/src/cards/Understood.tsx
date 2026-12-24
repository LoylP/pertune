import type { Need, Profile } from "../api/cards";
import { NEEDS } from "./text";
import { locale, t } from "../language";

const list = (names: string[]) => new Intl.ListFormat(locale(), { type: "conjunction" }).format(names);

/** What Pertune believes, in sentences the user can check. */
export function Understood({ profile }: { profile: Profile }) {
  const names = profile.needs.map((need) => t(NEEDS[need].name));
  const won = new Map<Need, number>();
  for (const pick of profile.picked ?? []) {
    won.set(pick.won, (won.get(pick.won) ?? 0) + 1);
    won.set(pick.lost, (won.get(pick.lost) ?? 0) - 1);
  }
  const leaning = [...won].filter(([, times]) => times > 0).map(([need]) => t(NEEDS[need].name));
  return (
    <ul className="mt-3 list-disc pl-5">
      <li>{t("Bạn cần nhất: {0}.", list(names))}</li>
      {profile.unwanted && <li>{t("Bạn không cần: {0}.", t(NEEDS[profile.unwanted].name))}</li>}
      {profile.role && <li>{t("Bạn làm: {0}.", profile.role)}</li>}
      {profile.goals && <li>{t("Bạn đang muốn: {0}", profile.goals)}</li>}
      {leaning.length > 0 && <li>{t("Khi chọn giữa các cặp tin, bạn nghiêng về {0}.", list(leaning))}</li>}
      <li>
        {(profile.words ?? []).length > 0
          ? t("Pertune sẽ ưu tiên tin có các từ ở ô dưới.")
          : t("Pertune chưa có từ nào để ưu tiên.")}
      </li>
    </ul>
  );
}
