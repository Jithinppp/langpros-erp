import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "min-h-10 w-full min-w-0 rounded-full border-0 bg-white px-4 py-2 text-sm text-ink shadow-control transition-shadow outline-none file:mr-3 file:inline-flex file:h-7 file:items-center file:rounded-full file:border-0 file:bg-soft file:px-3 file:text-xs file:font-medium file:text-ink placeholder:text-quiet focus-visible:shadow-control-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link disabled:cursor-not-allowed disabled:bg-soft disabled:text-quiet disabled:opacity-55 aria-invalid:outline-2 aria-invalid:outline-offset-2 aria-invalid:outline-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
