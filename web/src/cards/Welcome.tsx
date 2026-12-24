import { useEffect, useRef, useState } from "react";

import { cards, type Need, type NewProfile, type Pair, type Picked, type Profile } from "../api/cards";
import { Progress } from "../news/Progress";
import { explain } from "../news/text";
import { lastEnd, usePipelines } from "../news/usePipelines";
import { Area, Button, Problem, SHEET, Title } from "../ui";
import { useAction } from "../useAction";
import { type About, AboutFields } from "./AboutFields";
import { NeedFields } from "./NeedFields";
import { explainCard, NEEDS, splitWords } from "./text";
import { Understood } from "./Understood";

const STEPS = ["Nhu cầu", "Về bạn", "Chọn giữa hai tin", "Tôi hiểu bạn như sau"];

/** Getting to know the user, about two minutes. Only the first step is required. */
export function Welcome() {
  const { busy, problem, run } = useAction();
  const [step, setStep] = useState(0);
  const [needs, setNeeds] = useState<Need[]>([]);
  const [unwanted, setUnwanted] = useState<Need | null>(null);
  const [about, setAbout] = useState<About>({ role: "", goals: "", tools: "" });
  const [picked, setPicked] = useState<Picked[]>([]);
  const [known, setKnown] = useState<Profile>();
  const [words, setWords] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (step > 0) heading.current?.focus();
  }, [step]);

  const save = (more: Partial<NewProfile>, done: (profile: Profile) => void) =>
    void run(
      () => cards.saveProfile({ needs, unwanted, ...about, picked, ...more }),
      ({ profile }) => profile && done(profile),
    );

  function understand(choices: Picked[]) {
    setPicked(choices);
    save({ picked: choices }, (profile) => {
      setKnown(profile);
      setWords((profile.words ?? []).join(", "));
      setStep(3);
    });
  }

  return (
    <>
      <p className="mb-2 text-sm text-muted">
        Bước {step + 1} trên {STEPS.length}
      </p>
      <Title focus={heading}>{STEPS[step]}</Title>
      <div className={`mt-5 ${SHEET}`}>
        {step === 0 && (
          <>
            <NeedFields
              needs={needs}
              unwanted={unwanted}
              change={(next, not) => {
                setNeeds(next);
                setUnwanted(not);
              }}
            />
            <Actions>
              <Button primary disabled={needs.length === 0} onClick={() => setStep(1)}>
                Tiếp
              </Button>
            </Actions>
          </>
        )}
        {step === 1 && (
          <>
            <p className="mt-2 text-sm text-muted">
              Bỏ trống ô nào cũng được. Những điều này chỉ nằm trên máy và không gửi cho AI.
            </p>
            <AboutFields about={about} change={setAbout} />
            <Actions back={() => setStep(0)}>
              <Button primary onClick={() => setStep(2)}>Tiếp</Button>
            </Actions>
          </>
        )}
        {step === 2 && <Pairs busy={busy} done={understand} back={() => setStep(1)} />}
        {step === 3 && known && (
          <>
            <Understood profile={known} />
            <div className="mt-4">
              <Area
                label="Từ cần để ý, cách nhau bằng dấu phẩy"
                rows={3}
                value={words}
                onChange={(event) => setWords(event.target.value)}
              />
              <p className="mt-1 text-sm text-muted">
                Phần lớn tin là tiếng Anh, nên từ tiếng Anh và tên riêng dễ khớp nhất. Sửa lại lúc nào
                cũng được trong Settings.
              </p>
            </div>
            <Actions back={() => setStep(0)} backText="Chưa đúng, sửa lại">
              <Button
                primary
                disabled={busy}
                onClick={() => save({ words: splitWords(words) }, () => (window.location.hash = "#/"))}
              >
                Đúng rồi, chọn tin cho tôi
              </Button>
            </Actions>
          </>
        )}
        {problem && <Problem>{explainCard(problem) ?? explain(problem)}</Problem>}
      </div>
    </>
  );
}

function Actions(props: { children: React.ReactNode; back?: () => void; backText?: string }) {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      {props.children}
      {props.back && <Button onClick={props.back}>{props.backText ?? "Quay lại"}</Button>}
    </div>
  );
}

type PairsProps = { busy: boolean; done: (picked: Picked[]) => void; back: () => void };

function Pairs({ busy, done, back }: PairsProps) {
  const pipelines = usePipelines();
  const ended = lastEnd(pipelines.get("news"));
  const [pairs, setPairs] = useState<Pair[]>();
  const [picked, setPicked] = useState<Picked[]>([]);
  const [at, setAt] = useState(0);
  const question = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    // Once the first pair is answered, the questions stay as they are.
    if (at === 0) void cards.pairs().then((result) => result.data && setPairs(result.data));
  }, [ended, at]);

  useEffect(() => {
    if (at > 0) question.current?.focus();
  }, [at]);

  function answer(choice: Picked | null) {
    const all = choice ? [...picked, choice] : picked;
    setPicked(all);
    if (pairs && at + 1 < pairs.length) setAt(at + 1);
    else done(all);
  }

  const pair = pairs?.[at];
  return (
    <>
      {pairs?.length === 0 && (
        <>
          <p className="mt-4">Bước này dùng tin thật, mà chưa đủ tin để ghép cặp.</p>
          <Progress id="news" state={pipelines} action="Lấy tin ngay" />
        </>
      )}
      {pair && (
        <>
          <p ref={question} tabIndex={-1} className="mt-2 outline-none">
            Cặp {at + 1} trên {pairs?.length}. Bạn muốn đọc tin nào hơn?
          </p>
          <div className="mt-3 grid gap-3.5 @xl:grid-cols-2">
            {[pair.one, pair.other].map((side) => {
              const other = side === pair.one ? pair.other : pair.one;
              return (
                <button
                  key={side.title}
                  type="button"
                  disabled={busy}
                  onClick={() => answer({ won: side.need, lost: other.need })}
                  className="flex cursor-pointer flex-col rounded-card bg-soft p-5 text-left wrap-anywhere outline-2 -outline-offset-2 outline-transparent transition-[outline-color] hover:outline-ink focus-visible:outline-ink motion-reduce:transition-none"
                >
                  <span className="text-sm font-semibold text-muted">{NEEDS[side.need].name}</span>
                  <span className="mt-1.5 text-lg leading-snug font-bold tracking-[-0.015em]">
                    {side.title}
                  </span>
                  <span className="mt-2 line-clamp-3 text-[0.9375rem]">{side.excerpt}</span>
                  <span className="mt-auto pt-3 text-sm text-muted">{side.sources.join(", ")}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3">
            <Button disabled={busy} onClick={() => answer(null)}>
              Không chọn tin nào
            </Button>
          </div>
        </>
      )}
      <Actions back={back}>
        <Button disabled={busy} onClick={() => done(picked)}>
          Bỏ qua bước này
        </Button>
      </Actions>
    </>
  );
}
