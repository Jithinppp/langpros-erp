// Project load-in → load-out windows, used for double-booking checks.
// Values are date or datetime strings; a missing side collapses to the other.
// A project with no dates at all has an unknown window, so it conflicts with
// every other window rather than silently calling its gear free.

export function windowsOverlap(
  aIn: string | null,
  aOut: string | null,
  bIn: string | null,
  bOut: string | null,
): boolean {
  const aStart = aIn ?? aOut;
  const aEnd = aOut ?? aIn;
  const bStart = bIn ?? bOut;
  const bEnd = bOut ?? bIn;
  if (!aStart || !aEnd || !bStart || !bEnd) return true;
  // Touching windows (load-out day = another load-in day) still clash: the
  // gear is physically in two places on the same day.
  return aStart <= bEnd && bStart <= aEnd;
}

export type HoldWindow = { start: string | null; end: string | null };

export function holdWindow(project: {
  load_in_date: string | null;
  load_out_date: string | null;
  event_start_date?: string | null;
  event_end_date?: string | null;
}): HoldWindow {
  const start = project.load_in_date ?? project.event_start_date ?? null;
  const end = project.load_out_date ?? project.event_end_date ?? null;
  if (start === null && end === null) return { start: null, end: null };
  return { start: start ?? end, end: end ?? start };
}

// The project's own date rules, one source for the live form and the
// server actions: the event sits inside the load window.
export type ProjectDateErrors = {
  event_start_date?: string;
  event_end_date?: string;
  load_in_date?: string;
  load_out_date?: string;
};

export function validateProjectDates(input: {
  event_start_date?: string | null;
  event_end_date?: string | null;
  load_in_date?: string | null;
  load_out_date?: string | null;
}): ProjectDateErrors {
  const { event_start_date: es, event_end_date: ee, load_in_date: li, load_out_date: lo } =
    input;
  const errors: ProjectDateErrors = {};

  if (es && ee && ee < es) {
    errors.event_end_date = "Event end can't be before event start.";
  }
  if (li && es && li > es) {
    errors.load_in_date = "Load-in can't be after the event starts.";
  }
  if (lo && ee && lo < ee) {
    errors.load_out_date = "Load-out can't be before the event ends.";
  }
  if (li && lo && lo < li) {
    errors.load_out_date =
      errors.load_out_date ?? "Load-out can't be before load-in.";
  }

  return errors;
}

export type DateBounds = { minDate?: string; maxDate?: string };

function firstIso(...values: Array<string | null | undefined>) {
  return values.filter((value): value is string => Boolean(value)).sort()[0];
}

function lastIso(...values: Array<string | null | undefined>) {
  return values.filter((value): value is string => Boolean(value)).sort().at(-1);
}

// Bounds for the calendar pickers so invalid orderings are disabled before
// the server ever sees them.
export function projectDateBounds(input: {
  event_start_date?: string | null;
  event_end_date?: string | null;
  load_in_date?: string | null;
  load_out_date?: string | null;
}): Record<keyof ProjectDateErrors, DateBounds> {
  const {
    event_start_date: es,
    event_end_date: ee,
    load_in_date: li,
    load_out_date: lo,
  } = input;
  return {
    event_start_date: {
      minDate: li || undefined,
      maxDate: ee || undefined,
    },
    event_end_date: {
      minDate: es || undefined,
      maxDate: lo || undefined,
    },
    load_in_date: {
      maxDate: firstIso(es, lo),
    },
    load_out_date: {
      minDate: lastIso(ee, li),
    },
  };
}
