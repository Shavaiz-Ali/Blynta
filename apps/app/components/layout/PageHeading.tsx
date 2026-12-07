import type { ReactNode } from "react";

export function PageHeading({
  title,
  description,
  actions,
  id,
  className,
  titleClassName = "mineral-heading",
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  id?: string;
  className?: string;
  titleClassName?: string;
}) {
  return (
    <header
      className={`flex flex-wrap items-center justify-between gap-x-5 gap-y-3 ${className ?? ""}`}
    >
      <div className="min-w-0">
        <h1
          id={id}
          className={`text-balance wrap-break-word ${titleClassName}`}
        >
          {title}
        </h1>
        {description != null && description !== false && (
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions}
    </header>
  );
}
