import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm leading-5 font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link disabled:pointer-events-none disabled:opacity-50 aria-invalid:outline-2 aria-invalid:outline-offset-2 aria-invalid:outline-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_2px_8px_-2px_rgba(0,0,0,0.16)] hover:bg-primary-hover",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-soft-hover",
        ghost:
          "bg-transparent text-ink-black hover:bg-soft",
        outline:
          "bg-soft text-ink-black hover:bg-soft-hover",
        destructive:
          "bg-negative text-white shadow-[0_2px_8px_-2px_rgba(0,0,0,0.16)] hover:bg-negative-dark",
        link:
          "min-h-0 px-0 text-link hover:text-link-hover hover:underline",
      },
      size: {
        default: "min-h-10 px-4",
        xs: "min-h-7 gap-1 px-3 text-xs",
        sm: "min-h-9 gap-1.5 px-3.5 text-[13px] leading-[17px]",
        lg: "min-h-11 px-5 text-[15px]",
        icon: "size-10 p-0",
        "icon-xs": "size-7 p-0",
        "icon-sm": "size-9 p-0",
        "icon-lg": "size-11 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
