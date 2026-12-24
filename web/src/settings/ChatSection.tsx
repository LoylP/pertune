import type { ReactNode } from "react";

import { client, settle } from "../api/client";
import { ImportField } from "../fields/ImportField";
import { t, type Words } from "../language";
import { explain } from "../news/text";
import { Button, Link, Problem, SHEET } from "../ui";
import { useAction } from "../useAction";

const PLACES: { name: string; add: Words; page: Words; link: string }[] = [
  {
    name: "Claude",
    add: "Settings → Capabilities, bật chạy code. Rồi thêm gói ở mục Skills.",
    page: "Trang thành Artifact riêng của bạn.",
    link: "https://support.claude.com/en/articles/12512180-using-skills-in-claude",
  },
  {
    name: "ChatGPT",
    add: "Gói Business trở lên: thêm ở mục Skills. Gói Plus, Pro: gửi file vào khung chat.",
    page: "Trang thành Site, cần gói Plus trở lên.",
    link: "https://help.openai.com/en/articles/20001066-skills-in-chatgpt",
  },
  {
    name: "Gemini",
    add: "Tải gói lên ở mục Skills.",
    page: "Trang mở trong Canvas.",
    link: "https://support.google.com/gemini/answer/17094296?hl=en",
  },
];

/** The other way to use Pertune: no app, no key, inside the AI the user already pays for. */
export function ChatSection() {
  const { busy, problem, run } = useAction();

  const download = () =>
    void run(
      () => settle(client.GET("/api/skill", { parseAs: "blob" })),
      (file) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file as Blob);
        link.download = "pertune.zip";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      },
    );

  return (
    <>
      <section aria-labelledby="chat" className={SHEET}>
        <h2 id="chat" className="text-xl font-bold tracking-[-0.02em]">
          {t("Pertune trong Claude, ChatGPT, Gemini")}
        </h2>
        <p className="mt-2 mb-4">
          {t("Tải một gói skill rồi đưa cho AI bạn đang dùng. AI tự tìm tin và dựng trang Pertune ngay tại đó, cùng giao diện với app này, bằng tài khoản của bạn.")}
        </p>
        <Button primary disabled={busy} onClick={download}>
          {t("Tải gói pertune.zip")}
        </Button>
        {problem && <Problem>{explain(problem)}</Problem>}
        <ol className="mt-6 grid gap-3">
          <Step at={1}>{t("Tải gói lên AI bạn dùng, xem cách làm bên dưới.")}</Step>
          <Step at={2}>{t("Nhắn: “Dựng Pertune cho nghề kế toán”.")}</Step>
          <Step at={3}>{t("Hôm sau nhắn: “Cập nhật Pertune”.")}</Step>
        </ol>
      </section>
      <ul className="mt-3.5 grid gap-3.5 @2xl:grid-cols-3">
        {PLACES.map(({ name, add, page, link }) => (
          <li key={name} className={`flex flex-col ${SHEET}`}>
            <h3 className="text-lg font-bold">{name}</h3>
            <p className="mt-2 text-[0.9375rem]">{t(add)}</p>
            <p className="mt-2 mb-3 text-sm text-muted">{t(page)}</p>
            <p className="mt-auto text-sm">
              <Link href={link} target="_blank" rel="noreferrer">
                {t("Hướng dẫn của hãng")}
              </Link>
            </p>
          </li>
        ))}
      </ul>
      <section aria-labelledby="apart" className={`mt-3.5 ${SHEET}`}>
        <h2 id="apart" className="text-lg font-bold">
          {t("Hai cách tách rời nhau")}
        </h2>
        <p className="mt-1.5 text-[0.9375rem]">
          {t("App không gửi gì sang khung chat, và gói tải về không có dữ liệu của bạn. Điều bạn kể trong khung chat nằm ở hãng AI đó, theo quy định của họ. Trang dựng trong khung chat không tự cập nhật.")}
        </p>
      </section>
      <ImportField />
    </>
  );
}

function Step({ at, children }: { at: number; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_1fr] items-baseline">
      <span aria-hidden="true" className="text-lg font-extrabold">
        {at}
      </span>
      <span>{children}</span>
    </li>
  );
}
