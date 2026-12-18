import type { ReactNode } from "react";

type Props = { eyebrow: string; title: string; children?: ReactNode; as?: "h1" | "h2" };

export function SectionHead({ eyebrow, title, children, as: Heading = "h2" }: Props) {
  return (
    <div className="mx-auto mb-10 max-w-[650px] text-center">
      <div className="eyebrow text-gold-dark">{eyebrow}</div>
      <Heading className="my-3 text-3xl font-extrabold tracking-tight text-navy sm:text-[34px]">{title}</Heading>
      {children ? <p className="leading-relaxed text-muted">{children}</p> : null}
    </div>
  );
}
