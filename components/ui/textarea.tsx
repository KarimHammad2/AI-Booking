import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-20 w-full rounded-[9px] border border-input bg-white px-3 py-2.5 text-base shadow-[0_1px_2px_#122B2209] transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-[#76BCA8] disabled:cursor-not-allowed disabled:bg-[#EFF2F0] disabled:text-[#778C83] aria-invalid:border-[#CF5D50] aria-invalid:ring-2 aria-invalid:ring-destructive/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
