import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "dm-action group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap outline-none select-none disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "",
        primary: "",
        secondary: "secondary",
        outline: "secondary",
        soft: "soft",
        ghost: "ghost",
        destructive: "destructive",
        link: "ghost text-primary",
        icon: "icon",
      },
      size: {
        default: "",
        xs: "compact",
        sm: "compact",
        lg: "",
        icon: "icon",
        "icon-xs": "icon compact",
        "icon-sm": "icon compact",
        "icon-lg": "icon",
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
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
