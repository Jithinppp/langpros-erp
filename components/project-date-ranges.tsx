import { formatWhen } from "@/lib/when";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type DatePart = {
  dateLabel: string;
  timeLabel: string | null;
};

function datePart(value: string | null | undefined): DatePart | null {
  const formatted = formatWhen(value ?? null);
  if (!formatted || formatted === "—") return null;
  const [dateText, timeText] = formatted.split(" ");
  let dateLabel = dateText ?? formatted;
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateText ?? "");
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]) - 1;
    const year = match[3];
    if (month >= 0 && month < MONTHS.length) {
      dateLabel = `${day} ${MONTHS[month]} ${year}`;
    }
  }
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeText ?? "");
  const timeLabel = timeMatch
    ? `${Number(timeMatch[1]) % 12 || 12}:${timeMatch[2]} ${
        Number(timeMatch[1]) >= 12 ? "PM" : "AM"
      }`
    : null;
  return { dateLabel, timeLabel };
}

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-[15px] w-[15px]"
    >
      <path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-[15px] w-[15px]"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-[15px] w-[15px] shrink-0 text-muted"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function DateRangeCard({
  icon,
  label,
  start,
  end,
}: {
  icon: React.ReactNode;
  label: string;
  start: DatePart | null;
  end: DatePart | null;
}) {
  if (!start && !end) return null;
  const both = Boolean(start && end);
  const hasTime = Boolean(start?.timeLabel || end?.timeLabel);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[13px] leading-[17px] font-medium text-muted">
        {icon}
        <span>{label}</span>
      </div>
      <div className="space-y-[3px] rounded-[18px] bg-soft px-3 py-3">
        {both ? (
          <>
            <div className="flex items-center gap-2 text-xs leading-4 text-muted">
              <span className="min-w-0 flex-1">From</span>
              <span className="min-w-0 flex-1 text-right">To</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm leading-5 font-medium text-ink">
                {start!.dateLabel}
              </span>
              <ArrowIcon />
              <span className="min-w-0 flex-1 truncate text-right text-sm leading-5 font-medium text-ink">
                {end!.dateLabel}
              </span>
            </div>
            {hasTime ? (
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 text-[13px] leading-[18px] text-ink">
                  {start?.timeLabel ?? ""}
                </span>
                <span className="min-w-0 flex-1 text-right text-[13px] leading-[18px] text-ink">
                  {end?.timeLabel ?? ""}
                </span>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <p className="text-xs leading-4 text-muted">
              {start ? "From" : "To"}
            </p>
            <p className="text-sm leading-5 font-medium text-ink">
              {start?.dateLabel ?? end?.dateLabel}
            </p>
            {hasTime ? (
              <p className="text-[13px] leading-[18px] text-ink">
                {start?.timeLabel ?? end?.timeLabel}
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export default function ProjectDateRanges({
  eventStart,
  eventEnd,
  loadIn,
  loadOut,
}: {
  eventStart: string | null | undefined;
  eventEnd: string | null | undefined;
  loadIn: string | null | undefined;
  loadOut: string | null | undefined;
}) {
  const event = {
    start: datePart(eventStart),
    end: datePart(eventEnd),
  };
  const load = {
    start: datePart(loadIn),
    end: datePart(loadOut),
  };
  if (!event.start && !event.end && !load.start && !load.end) return null;

  return (
    <div className="space-y-4">
      <DateRangeCard
        icon={<CalendarIcon />}
        label="Event"
        start={event.start}
        end={event.end}
      />
      <DateRangeCard
        icon={<ClockIcon />}
        label="Load window"
        start={load.start}
        end={load.end}
      />
    </div>
  );
}
