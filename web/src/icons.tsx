// Drawn for Pertune on a 20 by 20 grid, one line weight.
const PATHS = {
  plus: "M10 4v12M4 10h12",
  tick: "m4.5 10.5 3.6 3.6 7.4-8",
  today: "M13.4 10a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8 6 6M14 14l1.2 1.2M4.8 15.2 6 14M14 6l1.2-1.2",
  tasks: "m3 5.6 1.3 1.3L6.8 4.2M3 13.6l1.3 1.3 2.5-2.7M10 5.7h7M10 13.7h7",
  week: "M5.5 4.2h9A2.5 2.5 0 0 1 17 6.7v7.8a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 14.5V6.7a2.5 2.5 0 0 1 2.5-2.5ZM3 8.4h14M7 2.6v3M13 2.6v3",
  notes: "M5 3h7.5L16 6.5V15a2 2 0 0 1-2 2H5a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 5 3ZM7 8.5h5.5M7 12h5.5",
  news: "M3 4.5h11v11.5H4.5A1.5 1.5 0 0 1 3 14.5zM14 8h3v6.5a1.5 1.5 0 0 1-3 0M6 8h5M6 11h5",
  settings: "M3 6h7M14 6h3M3 14h3M10 14h7M14 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M10 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  back: "m12 5-5 5 5 5",
  forward: "m8 5 5 5-5 5",
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
