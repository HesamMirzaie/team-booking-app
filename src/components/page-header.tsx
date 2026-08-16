import type { ReactNode } from "react";

export function PageHeader({ title, description, action, eyebrow = "Workspace" }: { title: string; description: string; action?: ReactNode; eyebrow?: string }) {
  return (
    <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between" data-reveal>
      <div className="grid gap-3">
        <span className="font-mono text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">{eyebrow}</span>
        <h1 className="max-w-4xl text-4xl leading-[1.04] font-medium tracking-tight sm:text-5xl lg:text-6xl">{title}</h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {action ?? null}
    </header>
  );
}
