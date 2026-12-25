import { type FormEvent, useState } from "react";

import { cards, type Profile } from "../api/cards";
import { t } from "../language";
import { explain } from "../news/text";
import { Area, Button, Panel, Problem } from "../ui";
import { useAction } from "../useAction";
import { useOnce } from "../useOnce";
import { AboutFields } from "./AboutFields";
import { NeedFields } from "./NeedFields";
import { splitWords } from "./text";

const NOBODY: Profile = { needs: [], unwanted: null, role: "", goals: "", tools: "", words: [], picked: [] };

/** What to look for in the news. All of it is optional. */
export function ProfilePart() {
  const { data, setData, problem } = useOnce(cards.profile);
  const known = data?.profile ?? null;
  return (
    <>
      {problem && <Problem>{explain(problem)}</Problem>}
      {data && (
        <>
          <Panel
            id="interests"
            title={t("Ưu tiên tin nào")}
            note={t("Không bắt buộc. Không chọn gì thì Pertune lấy tin mới nhất và tin nhiều nguồn cùng đưa.")}
          >
            <Edit key={known ? "known" : "new"} profile={known ?? NOBODY} saved={setData} />
          </Panel>
          {known && <Forget done={() => setData({ profile: null })} />}
        </>
      )}
    </>
  );
}

function Edit({ profile, saved: update }: { profile: Profile; saved: (known: { profile: Profile | null }) => void }) {
  const { busy, problem, run } = useAction();
  const [draft, setDraft] = useState(profile);
  const [words, setWords] = useState((profile.words ?? []).join(", "));
  const [saved, setSaved] = useState(false);
  const { role = "", goals = "", tools = "" } = draft;

  function change(next: Partial<Profile>) {
    setSaved(false);
    setDraft({ ...draft, ...next });
  }

  function save(event: FormEvent) {
    event.preventDefault();
    void run(
      () => cards.saveProfile({ ...draft, words: splitWords(words) }),
      (known) => {
        setSaved(true);
        update(known);
      },
    );
  }

  return (
    <form onSubmit={save}>
      <NeedFields
        needs={draft.needs}
        unwanted={draft.unwanted ?? null}
        change={(needs, unwanted) => change({ needs, unwanted })}
      />
      <AboutFields about={{ role, goals, tools }} change={change} />
      <div className="mt-4">
        <Area
          label={t("Từ cần để ý, cách nhau bằng dấu phẩy")}
          rows={3}
          value={words}
          onChange={(event) => {
            setSaved(false);
            setWords(event.target.value);
          }}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy || draft.needs.length === 0}>
          {t("Lưu")}
        </Button>
        <span role="status" className="text-sm">
          {saved
            ? t("Đã lưu. Tin từ ngày mai sẽ theo lựa chọn mới.")
            : draft.needs.length === 0 && t("Chọn ít nhất một điều bạn cần ở trên để lưu.")}
        </span>
      </div>
      {problem && <Problem>{explain(problem)}</Problem>}
    </form>
  );
}

function Forget({ done }: { done: () => void }) {
  const { busy, problem, run } = useAction();
  const [sure, setSure] = useState(false);
  return (
    <Panel
      id="forget"
      title={t("Dữ liệu đọc tin")}
      note={t("Gồm các lựa chọn trên, tin đã hiện, và tin bạn đã mở, bỏ qua hoặc theo dõi. Nằm trên máy này, không được gửi đi.")}
    >
      {!sure && <Button onClick={() => setSure(true)}>{t("Xoá hết")}</Button>}
      {sure && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="w-full">
            {t("Sở thích, tin các ngày trước và tin đang theo dõi sẽ mất. Việc và ghi chú không bị ảnh hưởng. Bản sao lưu cũ vẫn còn.")}
          </p>
          <Button disabled={busy} onClick={() => void run(() => cards.forget(), done)}>
            {t("Xoá, không lấy lại được")}
          </Button>
          <Button onClick={() => setSure(false)}>{t("Giữ lại")}</Button>
        </div>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </Panel>
  );
}
