import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = {
  gold: "bg-gold text-navy hover:bg-gold-light hover:-translate-y-px",
  outline: "border border-[#d9c28f] text-white hover:bg-white/10",
  light: "bg-[#eef1f5] text-[#263650] hover:bg-[#e2e7ee]",
  navy: "bg-navy text-white hover:bg-navy-2",
} as const;

export type ButtonVariant = keyof typeof variants;

export const buttonClasses = (variant: ButtonVariant = "gold", className?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-extrabold transition duration-200",
    variants[variant],
    className,
  );

type Props = ComponentProps<typeof Link> & { variant?: ButtonVariant };

export function ButtonLink({ variant = "gold", className, ...props }: Props) {
  return <Link className={buttonClasses(variant, className)} {...props} />;
}
