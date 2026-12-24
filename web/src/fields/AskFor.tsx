import { type FormEvent, useState } from "react";

import { ModelPicker } from "../ai/ModelPicker";
import { modelNote } from "../ai/text";
import { useModels } from "../ai/useModels";
import type { Choice } from "../api/ai";
import { type Approved, type Field, type Fields, fields as api } from "../api/fields";
import { route } from "#host";
import { t } from "../language";
import { one } from "../Say";
import { Area, Button, Field as Input, Link, Panel, Problem, SHEET } from "../ui";
import { useAction } from "../useAction";
import { explainField } from "./Fields";
import { ImportField } from "./ImportField";

type NewProps = { data: Fields; update: (fields: Fields) => void };

/** Add a field: say what it is, see and change what would be sent, then send it. */
export function NewField({ data, update }: NewProps) {
  const { busy, problem, run } = useAction();
  const [name, setName] = useState("");
  const [english, setEnglish] = useState<string>();
  const [phrases, setPhrases] = useState<string[]>();

  function suggest(event: FormEvent) {
    event.preventDefault();
    void run(
      () => api.suggest(name, english),
      (found) => {
        setEnglish(found.english);
        setPhrases(found.english ? found.phrases : undefined);
      },
    );
  }

  return (
    <>
      <Panel
        id="new-field"
        title={t("Thêm lĩnh vực")}
        note={t("Nghề của bạn, hoặc điều bạn muốn tìm hiểu. Ở bước này chưa có gì được gửi đi.")}
      >
        <form onSubmit={suggest} className="grid gap-4">
          <Input
            label={t("Tên lĩnh vực")}
            placeholder={t("Ví dụ: kế toán")}
            minLength={2}
            maxLength={60}
            required
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setEnglish(undefined);
              setPhrases(undefined);
            }}
          />
          {english !== undefined && !phrases && (
            <Input
              label={t("Tên tiếng Anh, vì phần lớn nguồn là tiếng Anh")}
              maxLength={60}
              required
              autoFocus
              value={english}
              onChange={(event) => setEnglish(event.target.value)}
            />
          )}
          {!phrases && (
            <div>
              <Button type="submit" disabled={busy}>
                {t("Tiếp")}
              </Button>
            </div>
          )}
        </form>
        {problem && <Problem>{explainField(problem)}</Problem>}
        {phrases && (
          <Approve
            name={name}
            phrases={phrases}
            send={(body) => api.add(body)}
            done={(now) => {
              const before = new Set(data.fields.map(({ id }) => id));
              update(now);
              const added = now.fields.find(({ id }) => !before.has(id));
              if (added) route.replace(`#/fields/${added.id}`);
            }}
          />
        )}
      </Panel>
      <ImportField done={update} />
      {data.hidden.length > 0 && (
        <Panel id="hidden" title={t("Bộ có sẵn đã cất")}>
          <ul className="flex flex-wrap gap-2">
            {data.hidden.map((field) => (
              <li key={field.id}>
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => api.show(field.id),
                      (now) => {
                        update(now);
                        route.replace(`#/fields/${field.id}`);
                      },
                    )
                  }
                >
                  {t("Lấy lại {0}", one(field.name))}
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

/** The same phrases once more with one press, or others after looking at them. */
export function AskAgain({ field, done }: { field: Field; done: (fields: Fields) => void }) {
  const { busy, problem, run } = useAction();
  const [changing, setChanging] = useState(!field.approved);
  const [phrases, setPhrases] = useState(field.phrases);
  const [suggested, setSuggested] = useState(field.phrases.length > 0);
  if (changing && !suggested) {
    return (
      <div className="mt-4">
        <Button
          disabled={busy}
          onClick={() =>
            void run(
              () => api.suggest(field.name["vi"] ?? one(field.name), field.name["en"]),
              (found) => {
                setPhrases(found.phrases);
                setSuggested(true);
              },
            )
          }
        >
          {t("Xem những gì sẽ gửi")}
        </Button>
        {problem && <Problem>{explainField(problem)}</Problem>}
      </div>
    );
  }
  if (changing) {
    return (
      <Approve
        name={one(field.name).slice(0, 60)}
        phrases={phrases}
        links={field.links}
        send={(body) => api.renew(field.id, body)}
        done={done}
      />
    );
  }
  return (
    <div className="mt-4 rounded-xl bg-soft p-4 text-sm">
      <p>{t("Gửi lại đúng những cụm từ bạn đã duyệt tới arXiv, GitHub, Hacker News, và gửi trang tìm được tới {0} ở {1}:", field.approved?.model ?? "", field.approved_name ?? "")}</p>
      <ul className="mt-2 list-disc pl-5 font-semibold">
        {field.phrases.map((phrase) => (
          <li key={phrase}>{phrase}</li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button primary disabled={busy} onClick={() => void run(() => api.renew(field.id), done)}>
          {t("Gửi lại")}
        </Button>
        <Button onClick={() => setChanging(true)}>{t("Sửa trước khi gửi")}</Button>
      </div>
      {problem && <Problem>{explainField(problem)}</Problem>}
    </div>
  );
}

type ApproveProps = {
  name: string;
  phrases: string[];
  links?: string[];
  send: (body: Approved) => ReturnType<typeof api.add>;
  done: (fields: Fields) => void;
};

const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

/** Everything that leaves the machine and who gets it, before it does. */
function Approve({ name, phrases, links = [], send, done }: ApproveProps) {
  const { busy, problem, run } = useAction();
  const { models } = useModels();
  const [text, setText] = useState(phrases.join("\n"));
  const [pages, setPages] = useState(links.join("\n"));
  const [picked, setPicked] = useState<Choice>();
  const usable = models?.providers.flatMap((provider) => provider.models.filter((model) => !model.problem)) ?? [];
  const provider = models?.providers.find(({ provider_id }) => provider_id === picked?.provider_id);
  const model = provider?.models.find(({ id }) => id === picked?.model);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (picked) void run(() => send({ name, phrases: lines(text), links: lines(pages), to: picked }), done);
  }

  return (
    <form onSubmit={submit} className="mt-5 grid gap-4">
      <Area
        label={t("Cụm từ sẽ tìm, mỗi dòng một cụm, tối đa 5")}
        rows={4}
        required
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Area
        label={t("Trang bạn muốn AI đọc thêm, mỗi dòng một link https (không bắt buộc)")}
        rows={2}
        value={pages}
        onChange={(event) => setPages(event.target.value)}
      />
      {models && usable.length === 0 ? (
        <p>
          {t("Chưa có model AI nào dùng được.")} <Link href="#/settings/ai">{t("Kết nối AI trong Settings")}</Link>
        </p>
      ) : (
        models && <ModelPicker label={t("AI sẽ đọc và viết")} models={models} chosen={picked ?? null} choose={setPicked} />
      )}
      <div className={`${SHEET} !bg-soft !p-4 text-sm`}>
        <p className="font-bold">{t("Khi bạn bấm gửi")}</p>
        <ul className="mt-1.5 list-disc pl-5">
          <li>{t("arXiv, GitHub và Hacker News nhận các cụm từ ở trên.")}</li>
          <li>
            {provider && model
              ? t("{0} ở {1} nhận tên lĩnh vực và các trang tìm được: {2}.", model.name, provider.name, modelNote(model))
              : t("AI bạn chọn nhận tên lĩnh vực và các trang tìm được.")}
          </li>
          <li>{t("Tên và sở thích của bạn không được gửi đi đâu.")}</li>
        </ul>
      </div>
      <div>
        <Button type="submit" disabled={busy || !picked || lines(text).length === 0}>
          {t("Đồng ý và gửi")}
        </Button>
      </div>
      {problem && <Problem>{explainField(problem)}</Problem>}
    </form>
  );
}
