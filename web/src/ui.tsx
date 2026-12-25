import type { ComponentProps, ReactNode, Ref } from "react";

/** The name of a page. With `focus`, a script may move the focus here. */
export function Title({ children, focus }: { children: ReactNode; focus?: Ref<HTMLHeadingElement> }) {
  return (
    <h1 ref={focus} tabIndex={focus ? -1 : undefined} className="outline-none wrap-anywhere">
      {children}
    </h1>
  );
}

/** One part of a page. A line keeps it apart from the one above. */
export const PART = "mt-7 border-t border-rule pt-6 first:mt-0 first:border-0 first:pt-0";

export function Section(props: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={props.id} className={PART}>
      <h2 id={props.id} className="text-lg leading-snug">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

type PanelProps = {
  id: string;
  title: string;
  note?: ReactNode;
  role?: "group";
  children: ReactNode;
};

/** One thing to decide in Settings: what it is on the left, what to do about it on the right. */
export function Panel({ id, title, note, role, children }: PanelProps) {
  return (
    <section
      role={role}
      aria-labelledby={id}
      className={`grid gap-x-10 gap-y-3 ${PART} @2xl:grid-cols-[13rem_minmax(0,1fr)]`}
    >
      <div>
        <h2 id={id} className="text-base leading-snug">
          {title}
        </h2>
        {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Sending a form is the main thing to do there, so that button stands out by itself. */
export function Button({ primary, ...props }: ComponentProps<"button"> & { primary?: boolean }) {
  return (
    <button type="button" {...props} className={`btn shrink-0 ${(primary ?? props.type === "submit") ? "go" : ""}`} />
  );
}

export function TextButton(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className="linkish"
    />
  );
}

export function Link(props: ComponentProps<"a">) {
  return <a {...props} className="linkish" />;
}

const LABEL = "block text-sm text-muted";
export const BOX = "field mt-1 block text-base text-ink placeholder:text-muted";

export function Field(props: ComponentProps<"input"> & { label: string }) {
  const { label, ...input } = props;
  return (
    <label className={`${LABEL} min-w-0 grow`}>
      {label}
      <input {...input} className={BOX} />
    </label>
  );
}

export function Area(props: ComponentProps<"textarea"> & { label: string }) {
  const { label, ...input } = props;
  return (
    <label className={LABEL}>
      {label}
      <textarea {...input} className={BOX} />
    </label>
  );
}

export function Select(props: ComponentProps<"select"> & { label: string }) {
  const { label, ...select } = props;
  return (
    <label className={LABEL}>
      {label}
      <select {...select} className={BOX} />
    </label>
  );
}

export function Check(props: ComponentProps<"input"> & { label: string }) {
  const { label, ...input } = props;
  return (
    <label className="flex items-baseline gap-2">
      <input type="checkbox" {...input} className="size-4 shrink-0 accent-pine" />
      <span>{label}</span>
    </label>
  );
}

/** For things that take effect at once. Still a checkbox to the keyboard and screen readers. */
export function Switch(props: ComponentProps<"input"> & { label: string }) {
  const { label, ...input } = props;
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 font-semibold has-disabled:cursor-default">
      <span className="min-w-0 wrap-anywhere">{label}</span>
      <input
        type="checkbox"
        {...input}
        className="relative h-6.5 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-field transition-colors before:absolute before:top-[3px] before:left-[3px] before:size-5 before:rounded-full before:bg-paper before:transition-transform checked:bg-pine checked:before:translate-x-4.5 disabled:cursor-default motion-reduce:transition-none motion-reduce:before:transition-none forced-colors:appearance-auto"
      />
    </label>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-3 rounded-lg bg-alert-tint px-3 py-2 text-sm text-alert">
      {children}
    </p>
  );
}

type ChipProps = { on: boolean; children: ReactNode } & (
  | { href: string; onClick?: undefined }
  | { href?: undefined; onClick: () => void }
);

/** One choice in a row of them: a link when it is a page, a button when it only filters. */
export function Chip({ on, href, onClick, children }: ChipProps) {
  const look = "quiet pick1 inline-flex items-center";
  return href === undefined ? (
    <button type="button" aria-pressed={on} onClick={onClick} className={look}>
      {children}
    </button>
  ) : (
    <a href={href} aria-current={on ? "page" : undefined} className={look}>
      {children}
    </a>
  );
}
