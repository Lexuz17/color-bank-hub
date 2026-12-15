import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm border border-transparent px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        success: "bg-success text-success-foreground",
        warning: "bg-warning text-warning-foreground",
        info: "bg-info text-info-foreground",
        warm: "bg-[#fff0d8] text-[#83541c] dark:bg-[#49371f] dark:text-[#f2d5a2]",
        neutral: "bg-[#eaf2e0] text-[#4f7138] dark:bg-[#2e3c28] dark:text-[#bfd5a7]",
        cool: "bg-[#e5f2fc] text-[#2f6592] dark:bg-[#263b4d] dark:text-[#b5d5ee]",
        spring: "bg-[#fff0d8] text-[#915f22] dark:bg-[#49371f] dark:text-[#f2d5a2]",
        summer: "bg-[#efe8ff] text-[#6740a0] dark:bg-[#382c4c] dark:text-[#d4bdff]",
        autumn: "bg-[#f8e5df] text-[#994d3d] dark:bg-[#492f2a] dark:text-[#f0b6a5]",
        winter: "bg-[#e6effb] text-[#315f91] dark:bg-[#29384c] dark:text-[#bdd1ef]",
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary: "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        outline: "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost: "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({ className, variant = "default", render, ...props }: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge, badgeVariants };
