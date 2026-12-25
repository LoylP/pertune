import { type FormEvent, useState } from "react";

import { type Space, work } from "../api/work";
import { t } from "../language";
import { Button, Panel } from "../ui";
import { useWork } from "../work/state";

/** Work, study, home. A task belongs to one of them. */
export function SpacesSection() {
  const { view, act } = useWork();
  const [name, setName] = useState("");

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await act(work.addSpace(name), () => ({ text: t("Đã thêm không gian") }))) setName("");
  }

  return (
    <Panel
      id="spaces"
      title={t("Không gian")}
      note={t("Tách việc theo phần đời: công việc, học, cá nhân. Việc mới vào không gian đầu tiên.")}
    >
      <ul>
        {view?.spaces.map((space) => (
          <One key={`${space.id} ${space.name}`} space={space} />
        ))}
      </ul>
      <form onSubmit={(event) => void add(event)} className="mt-4 flex gap-2">
        <input
          className="field min-w-0"
          aria-label={t("Tên không gian mới")}
          placeholder={t("Tên không gian mới")}
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" disabled={!name.trim()}>
          {t("Thêm")}
        </Button>
      </form>
    </Panel>
  );
}

function One({ space }: { space: Space }) {
  const { act } = useWork();
  const [name, setName] = useState(space.name);
  return (
    <li className="mb-2 flex items-center gap-2">
      <form
        className="flex min-w-0 flex-1 gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void act(work.renameSpace(space.id, name), () => ({ text: t("Đã đổi tên") }));
        }}
      >
        <input
          className="field min-w-0"
          aria-label={t("Tên của {0}", space.name)}
          maxLength={60}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {name.trim() !== space.name && <Button type="submit">{t("Lưu")}</Button>}
      </form>
      <button
        type="button"
        className="quiet"
        aria-label={t("Xoá {0}", space.name)}
        onClick={() => void act(work.deleteSpace(space.id), () => ({ text: t("Đã xoá không gian") }))}
      >
        {t("Xoá")}
      </button>
    </li>
  );
}
