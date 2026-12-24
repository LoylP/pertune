import type { ComponentProps, ReactNode, Ref } from "react";

/** The name of a page. With `focus`, a script may move the focus here. */
export function Title({ children, focus }: { children: ReactNode; focus?: Ref<HTMLHeadingElement> }) {
  return (
    <h1
      ref={focus}
      tabIndex={focus ? -1 : undefined}
      className="outline-none text-3xl leading-[1.12] font-extrabold tracking-[-0.035em] wrap-anywhere @xl:text-[2.125rem]"
    >
      {children}
    </h1>
  );
}

const HEADING = "text-xl leading-snug font-bold tracking-[-0.02em] wrap-anywhere";

/** A sheet that lies on the page. */
export const SHEET = "rounded-card bg-paper p-5 @2xl:p-7";

/** With `bare` it has no sheet of its own, for news that brings its own boxes. */
export function Section(props: { id: string; title: string; bare?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={props.id} className={props.bare ? "mt-9" : `mt-3.5 ${SHEET}`}>
      <h2 id={props.id} className={HEADING}>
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
      className={`mt-3.5 grid gap-x-10 gap-y-3 ${SHEET} @2xl:grid-cols-[15rem_minmax(0,1fr)]`}
    >
      <div>
        <h2 id={id} className="text-lg leading-snug font-bold tracking-[-0.015em]">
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
  const look =
    (primary ?? props.type === "submit")
      ? "bg-ink text-paper hover:bg-ink/85"
      : "bg-current/10 hover:bg-current/20 aria-pressed:bg-current/20";
  return (
    <button
      type="button"
      {...props}
      className={`shrink-0 cursor-pointer rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors active:translate-y-px disabled:cursor-default disabled:opacity-45 motion-reduce:transition-none ${look}`}
    />
  );
}

export function TextButton(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className="cursor-pointer font-medium underline underline-offset-4 hover:decoration-2"
    />
  );
}

export function Link(props: ComponentProps<"a">) {
  return <a {...props} className="font-medium underline underline-offset-4 hover:decoration-2" />;
}

const LABEL = "block text-sm font-semibold";
export const BOX =
  "mt-1 block w-full rounded-lg border border-field bg-paper px-3 py-2 text-base font-normal text-ink placeholder:text-muted";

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
      <input type="checkbox" {...input} className="size-4 shrink-0 accent-ink" />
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
        className="relative h-6.5 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-field transition-colors before:absolute before:top-[3px] before:left-[3px] before:size-5 before:rounded-full before:bg-paper before:transition-transform checked:bg-good checked:before:translate-x-4.5 focus-visible:outline-ink disabled:cursor-default motion-reduce:transition-none motion-reduce:before:transition-none forced-colors:appearance-auto"
      />
    </label>
  );
}

/** Links that switch between parts of a page. */
export function Tabs(props: { label: string; tabs: { href: string; name: string; here: boolean }[] }) {
  return (
    <nav aria-label={props.label} className="mt-5 mb-4 flex flex-wrap gap-2">
      {props.tabs.map(({ href, name, here }) => (
        <a
          key={href}
          href={href}
          aria-current={here ? "page" : undefined}
          className="rounded-lg bg-paper px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:font-semibold aria-[current=page]:text-paper motion-reduce:transition-none"
        >
          {name}
        </a>
      ))}
    </nav>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-3 rounded-lg bg-alert-tint px-3 py-2 text-sm text-alert">
      {children}
    </p>
  );
}
