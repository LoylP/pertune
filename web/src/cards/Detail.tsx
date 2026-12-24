import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { inChat } from "#host";
import { type Card, cards } from "../api/cards";
import { dateOnly, explain, moment, sourceName } from "../news/text";
import { Button, Link, Problem } from "../ui";
import { useAction } from "../useAction";
import { BriefForm } from "./BriefForm";
import { explainCard, KINDS, reason } from "./text";
import type { OpenCard } from "./useOpenCard";
import { t } from "../language";
import { Say, told, toldPoints } from "../Say";

type Props = { open: OpenCard; update: (card: Card) => void };

/** One piece of news, told inside the app. What makes it worth reading comes first. */
export function Detail({ open, update }: Props) {
  const { card } = open;
  return card ? <Dialog open={open} card={card} update={update} /> : null;
}

function Dialog({ open, card, update }: Props & { card: Card }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressed = useRef<EventTarget>(null);
  const { close, previous, next } = open;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  useEffect(() => {
    dialog.current?.scrollTo(0, 0);
    document.getElementById("news-title")?.focus({ preventScroll: true });
    if (!card.opened) {
      void cards.mark(card.id, "opened").then((result) => result.data && update(result.data));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each piece of news
  }, [card.id]);

  function press(event: KeyboardEvent) {
    const typing = event.target instanceof HTMLElement && event.target.matches("input, textarea, pre");
    if (typing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft") previous?.();
    if (event.key === "ArrowRight") next?.();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="news-title"
      onKeyDown={press}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onPointerDown={(event) => {
        pressed.current = event.target;
      }}
      // Only a whole click beside the page closes it, not selecting text that ends there.
      onClick={(event) => {
        if (event.target === dialog.current && pressed.current === dialog.current) close();
      }}
      className="m-auto max-h-[calc(100dvh-1rem)] w-[min(65rem,calc(100vw-1rem))] max-w-none overflow-y-auto overscroll-contain rounded-card bg-paper text-ink backdrop:bg-black/70"
    >
      <div className="sticky top-0 z-10 h-0">
        <div className="absolute top-3 right-3 flex gap-1.5">
          <Control label={t("Tin trước")} onClick={previous}>
            ←
          </Control>
          <Control label={t("Tin sau")} onClick={next}>
            →
          </Control>
          <Control onClick={close}>{t("Đóng")}</Control>
        </div>
      </div>
      <Content key={card.id} card={card} update={update} next={next ?? close} />
    </dialog>
  );
}

function Control(props: { label?: string; onClick?: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      disabled={!props.onClick}
      className="h-9 min-w-10 cursor-pointer rounded-lg bg-black/75 px-2.5 text-sm font-semibold text-white transition-colors hover:bg-black focus-visible:outline-white disabled:cursor-default disabled:text-white/50"
    >
      {props.children}
    </button>
  );
}

function Content({ card, update, next }: { card: Card; update: (card: Card) => void; next: () => void }) {
  const { busy, problem, run } = useAction();
  const [briefing, setBriefing] = useState(false);
  const [broken, setBroken] = useState(false);
  const here = useRef<HTMLElement>(null);
  const picture = !broken && card.picture;
  const facts = [
    ...card.facts,
    { name: t("Nguồn"), value: card.sources.map(sourceName).join(", ") },
    // In a chat it is always when the article was published, sometimes only the day.
    !card.dated && inChat
      ? { name: t("Ngày đăng"), value: dateOnly(card.published_at) }
      : { name: card.dated ? t("Đăng lúc") : t("Thấy lúc"), value: moment(card.published_at) },
  ];
  return (
    <article ref={here} className="@container wrap-anywhere">
      <header data-kind={card.kind} className={`grid bg-kind-deep text-white ${picture ? "@2xl:grid-cols-[1.25fr_1fr]" : ""}`}>
        {picture && (
          <img
            src={picture}
            alt=""
            onError={() => setBroken(true)}
            className="h-48 w-full object-cover @2xl:order-1 @2xl:h-full @2xl:max-h-[28rem]"
          />
        )}
        <div className="p-5 @2xl:p-8">
          <p className={`text-sm font-semibold ${picture ? "" : "flex min-h-7 items-center pr-40"}`}>{t(KINDS[card.kind])}</p>
          <h2
            id="news-title"
            tabIndex={-1}
            className="mt-2 text-2xl leading-[1.16] font-extrabold tracking-[-0.03em] outline-none @2xl:text-[2rem]"
          >
            <Say words={told(card, "title")} />
          </h2>
          {card.hook && (
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
              <strong className="text-[2.25rem] leading-none font-extrabold tracking-[-0.04em] @2xl:text-[2.5rem]">
                {card.hook}
              </strong>
              <span className="max-w-[26ch] text-sm">{card.hook_note}</span>
            </p>
          )}
          {(card.value || (card.points.length > 0 && card.text)) && (
            <p className="mt-4 text-[1.0625rem] leading-relaxed">
              <Say words={told(card, card.value ? "value" : "text")} />
            </p>
          )}
        </div>
      </header>

      <div className="grid gap-x-9 gap-y-7 p-5 @2xl:grid-cols-[1.25fr_1fr] @2xl:p-8">
        <div>
          {card.points.length > 0 ? (
            <>
              <h3 className="font-bold">{t("Ý chính")}</h3>
              <ul className="mt-3 grid gap-3 leading-relaxed">
                {toldPoints(card).map((point, at) => (
                  <li key={at}>
                    <Say words={point} as={(text) => <Highlighted text={text} />} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <h3 className="font-bold">{card.written_by ? t("Tóm tắt") : t("Chữ gốc của nguồn")}</h3>
              <p className="mt-3 leading-relaxed">{card.text ? <Say words={told(card, "text")} /> : t("Nguồn chỉ gửi tiêu đề.")}</p>
              {!card.written_by && (
                <p className="mt-3 text-sm text-muted">{t("AI chưa viết lại tin này.")}{" "}<Link href="#/settings/ai">{t("Xem mục AI viết bản tin")}</Link>
                </p>
              )}
            </>
          )}
        </div>
        <div>
          <h3 className="font-bold">{t("Thông tin nhanh")}</h3>
          <dl className="mt-2 text-sm">
            {facts.map(({ name, value }) => (
              <div key={name} className="grid grid-cols-[42%_1fr] gap-2.5 border-b border-rule py-2">
                <dt className="text-muted">{name}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {card.keywords.length > 0 && (
            <ul aria-label={t("Từ khoá")} className="mt-4 flex flex-wrap gap-1.5 text-[0.8125rem]">
              {card.keywords.map((word) => (
                <li key={word} className="rounded-md bg-soft px-2.5 py-1">
                  {word}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <footer className="px-5 pb-6 @2xl:px-8">
        <div className="flex flex-wrap gap-2">
          <Button primary aria-expanded={briefing} onClick={() => setBriefing(!briefing)}>{t("Giao việc")}</Button>
          <Button
            disabled={busy}
            aria-pressed={card.followed}
            onClick={() => void run(() => cards.mark(card.id, "followed", !card.followed), update)}
          >
            {card.followed ? t("Đang theo dõi") : t("Theo dõi")}
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              void run(
                () => cards.mark(card.id, "skipped", !card.skipped),
                (changed) => {
                  update(changed);
                  // Closed before the answer came: do not open the next one.
                  if (changed.skipped && here.current) next();
                },
              )
            }
          >
            {card.skipped ? t("Hiện lại") : t("Bỏ qua")}
          </Button>
        </div>
        {problem && <Problem>{explainCard(problem) ?? explain(problem)}</Problem>}
        {briefing && <BriefForm card={card} />}
        <p className="mt-6 text-sm text-muted">{reason(card)}</p>
        {card.written_by && (
          <details className="mt-1 text-sm text-muted">
            <summary className="cursor-pointer">{t("AI viết từ bài gốc, có thể sai hoặc sót ý. Xem chữ gốc")}</summary>
            <p className="mt-2 font-semibold">{card.original_title}</p>
            {card.original_text && <p>{card.original_text}</p>}
            <p className="mt-1">{t("Model: {0}", card.written_by)}</p>
          </details>
        )}
        <p className="mt-4">
          <Link href={card.link} target="_blank" rel="noreferrer">{t("Đọc bài gốc ở {0}", card.sources[0]?.split(",")[0])}</Link>
        </p>
      </footer>
    </article>
  );
}

/** The words between ** are the important ones. Everything else is plain text. */
function Highlighted({ text }: { text: string }) {
  return text
    .split("**")
    .map((part, index) =>
      index % 2 === 1 ? (
        <mark key={index} className="rounded-sm bg-mark px-1 py-0.5 font-semibold text-ink">
          {part}
        </mark>
      ) : (
        part
      ),
    );
}
