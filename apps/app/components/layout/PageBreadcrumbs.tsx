import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function PageBreadcrumbs({
  parents,
  current,
}: {
  parents: { title: string; href: string }[];
  current: string;
}) {
  const ancestors = [{ title: "Home", href: "/dashboard" }, ...parents];
  return (
    <nav aria-label="Breadcrumb" className="workspace-breadcrumb">
      <ol className="flex min-h-8 min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {ancestors.map(({ title, href }) => (
          <li key={href} className="flex shrink-0 items-center gap-2">
            <Link
              href={href}
              className="inline-flex items-center gap-1.5 rounded-sm py-1.5 hover:text-foreground hover:underline"
            >
              {title}
            </Link>
            <ChevronRight className="size-3" aria-hidden="true" />
          </li>
        ))}
        <li aria-current="page" className="min-w-0 truncate text-foreground">
          {current}
        </li>
      </ol>
    </nav>
  );
}
