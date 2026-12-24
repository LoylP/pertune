import { Area, Field } from "../ui";
import { t } from "../language";

export type About = { role: string; goals: string; tools: string };

export function AboutFields({ about, change }: { about: About; change: (about: About) => void }) {
  return (
    <div className="mt-4 grid gap-4">
      <Field
        label={t("Bạn làm gì")}
        placeholder={t("Ví dụ: kiểm thử phần mềm")}
        maxLength={200}
        value={about.role}
        onChange={(event) => change({ ...about, role: event.target.value })}
      />
      <Area
        label={t("Bạn đang muốn làm được điều gì với AI")}
        placeholder={t("Ví dụ: xây agent tự viết test")}
        rows={3}
        maxLength={1000}
        value={about.goals}
        onChange={(event) => change({ ...about, goals: event.target.value })}
      />
      <Field
        label={t("Công cụ đang dùng, cách nhau bằng dấu phẩy")}
        placeholder={t("Ví dụ: Claude Code, Ollama")}
        maxLength={500}
        value={about.tools}
        onChange={(event) => change({ ...about, tools: event.target.value })}
      />
    </div>
  );
}
