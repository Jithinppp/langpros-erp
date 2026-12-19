import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full field-sizing-content rounded-[22px] border-0 bg-white px-4 py-3 text-sm text-ink shadow-[0_2px_8px_-2px_rgba(0,0,0,0.14)] transition-shadow outline-none placeholder:text-quiet focus-visible:shadow-[0_2px_10px_-2px_rgba(0,0,0,0.22)] disabled:cursor-not-allowed disabled:bg-soft disabled:text-quiet aria-invalid:outline-2 aria-invalid:outline-offset-2 aria-invalid:outline-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
