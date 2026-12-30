import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full field-sizing-content rounded-[var(--radius-popover)] border-[1.5px] border-line bg-white px-4 py-3 text-sm text-ink outline-none placeholder:text-quiet focus-visible:border-link focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-soft disabled:text-quiet disabled:opacity-55 aria-invalid:border-destructive aria-invalid:outline-none",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
