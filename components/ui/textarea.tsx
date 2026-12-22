import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full field-sizing-content rounded-[var(--radius-popover)] border-0 bg-white px-4 py-3 text-sm text-ink shadow-control transition-shadow outline-none placeholder:text-quiet focus-visible:shadow-control-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link disabled:cursor-not-allowed disabled:bg-soft disabled:text-quiet disabled:opacity-55 aria-invalid:outline-2 aria-invalid:outline-offset-2 aria-invalid:outline-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
