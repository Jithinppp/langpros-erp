// An event is "past" when its load-out (or load-in, if no load-out) is before
// today and it is still active.
export function eventEndDay(project: {
  load_in_date: string | null;
  load_out_date: string | null;
}): string | null {
  return (
    (project.load_out_date ?? project.load_in_date)?.slice(0, 10) ?? null
  );
}

export function isPastEvent(
  project: {
    load_in_date: string | null;
    load_out_date: string | null;
  },
  today: string,
): boolean {
  const end = eventEndDay(project);
  return Boolean(end && end < today);
}
