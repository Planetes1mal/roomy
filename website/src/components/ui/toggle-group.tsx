import * as React from "react"
import { cn } from "@/lib/utils"
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui"
import { motion } from "motion/react"
import { M, transition } from "@/motion"

const ToggleGroupContext = React.createContext<{ mark?: string; value?: string | string[] }>({})

function ToggleGroup({
  className,
  children,
  value,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  const mark = React.useId()
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      value={value as never}
      className={cn("flex w-fit flex-row items-center gap-2 rounded-lg", className)}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ mark, value }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  )
}

function ToggleGroupItem({
  className,
  children,
  value,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  const context = React.useContext(ToggleGroupContext)

  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      className={cn(
        "inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-lg bg-transparent px-2.5 text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] outline-none hover:bg-muted hover:text-foreground focus:z-10 focus-visible:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-pressed:bg-muted data-[state=on]:bg-muted dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      value={value}
      {...props}
    >
      {context.value === value && <motion.span layoutId={context.mark} className="toggle-mark" transition={transition(M.indicator)} />}
      <span className="toggle-label">{children}</span>
    </ToggleGroupPrimitive.Item>
  )
}

export { ToggleGroup, ToggleGroupItem }
