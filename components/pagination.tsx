import Link from "next/link";
import { Icon } from "@/components/icons";

const arrow =
  "inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[rgba(166,168,171,0.18)] text-ink transition-colors hover:bg-[rgba(166,168,171,0.28)]";
const arrowOff = `${arrow} pointer-events-none opacity-40`;

function Chevron({
  paths,
}: {
  paths: string[];
}) {
  return (
    <Icon>
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </Icon>
  );
}

// Shared pager: first, previous, page count, next, last.
export default function Pagination({
  page,
  pages,
  href,
  className = "flex items-center justify-between gap-3",
  scroll = true,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
  className?: string;
  scroll?: boolean;
}) {
  if (pages <= 1) return null;
  const link = (
    target: number,
    label: string,
    paths: string[],
    enabled: boolean,
  ) =>
    enabled ? (
      <Link
        href={href(target)}
        scroll={scroll}
        aria-label={label}
        title={label}
        className={arrow}
      >
        <Chevron paths={paths} />
      </Link>
    ) : (
      <span aria-hidden="true" className={arrowOff}>
        <Chevron paths={paths} />
      </span>
    );

  return (
    <nav aria-label="Pagination" className={className}>
      <div className="flex items-center gap-1.5">
        {link(1, "First page", ["m11 17-5-5 5-5", "m18 17-5-5 5-5"], page > 1)}
        {link(
          page - 1,
          "Previous page",
          ["m15 18-6-6 6-6"],
          page > 1,
        )}
      </div>
      <span className="muted">
        Page {page} of {pages}
      </span>
      <div className="flex items-center gap-1.5">
        {link(
          page + 1,
          "Next page",
          ["m9 18 6-6-6-6"],
          page < pages,
        )}
        {link(
          pages,
          "Last page",
          ["m13 17 5-5-5-5", "m6 17 5-5-5-5"],
          page < pages,
        )}
      </div>
    </nav>
  );
}
