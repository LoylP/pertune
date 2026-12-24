import type { ComponentProps, ReactNode } from "react";

export function Section(props: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={props.id} className="mt-12">
      <h2 id={props.id} className="text-xl font-semibold">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

export function Button(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className="shrink-0 cursor-pointer rounded border border-ink px-3 py-1 text-base font-medium disabled:cursor-default disabled:border-rule disabled:text-muted"
    />
  );
}

export function Link(props: ComponentProps<"a">) {
  return <a {...props} className="underline underline-offset-4" />;
}

export function Field(props: ComponentProps<"input"> & { label: string }) {
  const { label, ...input } = props;
  return (
    <label className="block text-base">
      {label}
      <input
        {...input}
        className="mt-1 block w-full rounded border border-field bg-transparent px-3 py-1"
      />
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

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-2 text-base text-alert">
      {children}
    </p>
  );
}

export function Area(props: ComponentProps<"textarea"> & { label: string }) {
  const { label, ...input } = props;
  return (
    <label className="block text-base">
      {label}
      <textarea
        {...input}
        className="mt-1 block w-full rounded border border-field bg-transparent px-3 py-1"
      />
    </label>
  );
}
