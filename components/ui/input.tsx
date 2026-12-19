import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "min-h-11 w-full min-w-0 rounded-full border-0 bg-white px-4 py-2 text-sm text-ink shadow-[0_2px_8px_-2px_rgba(0,0,0,0.14)] transition-shadow outline-none file:mr-3 file:inline-flex file:h-7 file:items-center file:rounded-full file:border-0 file:bg-soft file:px-3 file:text-xs file:font-medium file:text-ink placeholder:text-quiet focus-visible:shadow-[0_2px_10px_-2px_rgba(0,0,0,0.22)] disabled:pointer-events-none disabled:bg-soft disabled:text-quiet aria-invalid:outline-2 aria-invalid:outline-offset-2 aria-invalid:outline-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
