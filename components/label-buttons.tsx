"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// Client island for the label print page: the buttons need onClick, and the
// auto-print on load needs window, neither of which a Server Component can do.
export default function LabelButtons({ autoPrint }: { autoPrint: boolean }) {
  useEffect(() => {
    if (autoPrint) window.print();
  }, [autoPrint]);

  return (
    <div className="flex items-center gap-3">
      <Button type="button" onClick={() => window.print()} className="btn-primary">
        Print label
      </Button>
      <Button variant="secondary" type="button" onClick={() => window.close()} className="btn-ghost">
        Close
      </Button>
    </div>
  );
}
