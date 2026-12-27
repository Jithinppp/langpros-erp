import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full field-sizing-content rounded-[8px] border border-ink bg-page px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-quiet focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-soft disabled:text-quiet disabled:opacity-60 aria-invalid:border-negative",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
