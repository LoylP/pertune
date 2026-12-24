import { type FormEvent, useEffect, useState } from "react";

import { cards, type Profile } from "../api/cards";
import { explain } from "../news/text";
import { Area, Button, Link, Problem, Section } from "../ui";
import { useAction } from "../useAction";
import { AboutFields } from "./AboutFields";
import { NeedFields } from "./NeedFields";
import { explainCard, NEEDS, splitWords } from "./text";

function useProfile() {
  // undefined: still asking. null: the user has not introduced themselves.
  const [profile, setProfile] = useState<Profile | null>();
  const [problem, setProblem] = useState<string>();
  useEffect(() => {
    void cards.profile().then((result) => {
      setProblem(result.problem);
      if (result.data) setProfile(result.data.profile);
    });
  }, []);
  return { profile, setProfile, problem };
}

export function ProfileSection() {
  const { profile, problem } = useProfile();
  return (
    <Section id="profile" title="Sở thích">
      {problem && <Problem>{explain(problem)}</Problem>}
      {profile && (
        <p className="mt-2">
          Bạn cần nhất: {profile.needs.map((need) => NEEDS[need].name).join(", ")}.
        </p>
      )}
      {profile !== undefined && (
        <p className="mt-1">
          {profile ? (
            <Link href="#/settings/profile">Xem, sửa hoặc xoá</Link>
          ) : (
            <Link href="#/welcome">Cho Pertune biết bạn cần gì</Link>
          )}
        </p>
      )}
    </Section>
  );
}

export function ProfilePage() {
  const { profile, setProfile, problem } = useProfile();
  return (
    <>
      <Link href="#/settings">Settings</Link>
      <h1 className="mt-4 text-2xl font-semibold">Sở thích</h1>
      {problem && <Problem>{explain(problem)}</Problem>}
      {profile === null && (
        <p className="mt-4">
          Chưa có gì. <Link href="#/welcome">Bắt đầu làm quen</Link>
        </p>
      )}
      {profile && (
        <>
          <Edit profile={profile} />
          <Forget done={() => setProfile(null)} />
        </>
      )}
    </>
  );
}

function Edit({ profile }: { profile: Profile }) {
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
      () => setSaved(true),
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
          label="Từ cần để ý, cách nhau bằng dấu phẩy"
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
          Lưu
        </Button>
        <span role="status" className="text-base">
          {saved && "Đã lưu. Thẻ từ ngày mai sẽ theo lựa chọn mới."}
        </span>
      </div>
      {problem && <Problem>{explainCard(problem) ?? explain(problem)}</Problem>}
    </form>
  );
}

function Forget({ done }: { done: () => void }) {
  const { busy, problem, run } = useAction();
  const [sure, setSure] = useState(false);
  return (
    <Section id="forget" title="Dữ liệu về bạn">
      <p className="mt-2 text-base">
        Ngoài các ô trên, Pertune ghi lại trên máy này: thẻ nào đã hiện, và thẻ nào bạn đã mở, bỏ
        qua, theo dõi hoặc giao việc. Không có gì trong số này được gửi đi.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {!sure && <Button onClick={() => setSure(true)}>Xoá hết</Button>}
        {sure && (
          <>
            <p className="w-full text-base">
              Sở thích, thẻ các ngày trước và thẻ đang theo dõi sẽ mất. Bản sao lưu cũ trong thư mục
              dữ liệu vẫn còn.
            </p>
            <Button disabled={busy} onClick={() => void run(() => cards.forget(), done)}>
              Xoá, không lấy lại được
            </Button>
            <Button onClick={() => setSure(false)}>Giữ lại</Button>
          </>
        )}
      </div>
      {problem && <Problem>{explain(problem)}</Problem>}
    </Section>
  );
}
