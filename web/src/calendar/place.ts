import type { Block, Meeting, Work } from "../api/work";

export const STEP = 15;
const EARLY = 8 * 60;
const LATE = 21 * 60;

/** One thing on the grid, and which part of the width it gets. */
export type Placed = { day: string; start: number; minutes: number; lane: number; lanes: number } & (
  | { block: Block; meeting?: undefined }
  | { meeting: Meeting; block?: undefined }
);
export type Move = { id: number; day: string; start: number };

/** From when to when to draw, in whole hours. Wide enough for work hours and for everything on these days. */
export function range(view: Work, days: string[], drag?: Move): [number, number] {
  const spans = [
    ...view.hours.days.filter((hours) => hours !== null),
    ...[...view.blocks, ...view.meetings]
      .filter(({ day }) => days.includes(day))
      .map(({ start, minutes }): [number, number] => [start, start + minutes]),
    ...(drag ? [[drag.start, drag.start + STEP] as [number, number]] : []),
  ];
  const from = Math.min(EARLY, ...spans.map(([start]) => start));
  const to = Math.max(LATE, ...spans.map(([, end]) => end));
  return [Math.floor(from / 60) * 60, Math.min(24 * 60, Math.ceil(to / 60) * 60)];
}

/** What is at the same time stands side by side. */
export function placed(view: Work, day: string, moved?: Move): Placed[] {
  const all: Placed[] = [
    ...view.blocks
      .map((block) => (block.id === moved?.id ? { ...block, day: moved.day, start: moved.start } : block))
      .filter((block) => block.day === day)
      .map((block) => ({ block, day, start: block.start, minutes: block.minutes, lane: 0, lanes: 1 })),
    ...view.meetings
      .filter((meeting) => meeting.day === day)
      .map((meeting) => ({ meeting, day, start: meeting.start, minutes: meeting.minutes, lane: 0, lanes: 1 })),
  ].sort((a, b) => a.start - b.start || b.minutes - a.minutes);

  let group: Placed[] = [];
  let ends: number[] = [];
  const close = () => {
    for (const one of group) one.lanes = ends.length;
    [group, ends] = [[], []];
  };
  for (const one of all) {
    if (ends.length > 0 && ends.every((end) => end <= one.start)) close();
    const free = ends.findIndex((end) => end <= one.start);
    one.lane = free < 0 ? ends.length : free;
    ends[one.lane] = one.start + one.minutes;
    group.push(one);
  }
  close();
  return all;
}
