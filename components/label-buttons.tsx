"use client";

import { useEffect } from "react";

// Client island for the label print page: the buttons need onClick, and the
// auto-print on load needs window, neither of which a Server Component can do.
export default function LabelButtons({ autoPrint }: { autoPrint: boolean }) {
  useEffect(() => {
    if (autoPrint) window.print();
  }, [autoPrint]);

  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => window.print()} className="btn-primary">
        Print label
      </button>
      <button type="button" onClick={() => window.close()} className="btn-ghost">
        Close
      </button>
    </div>
  );
}
