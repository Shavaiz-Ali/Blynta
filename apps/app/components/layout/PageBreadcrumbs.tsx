import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";

export function PageBreadcrumbs({
  parents,
  current,
  vertical = false,
}: {
  parents: { title: string; href: string }[];
  current: string;
  vertical?: boolean;
}) {
  const ancestors = [{ title: "Home", href: "/dashboard" }, ...parents];
  const Divider = vertical ? ChevronDown : ChevronRight;
  return (
    <nav aria-label="Breadcrumb" className="workspace-breadcrumb">
      <ol
        className={`flex min-h-8 min-w-0 text-xs text-muted-foreground ${vertical ? "flex-col items-start gap-0.5" : "flex-wrap items-center gap-2"}`}
      >
        {ancestors.map(({ title, href }) => (
          <li key={href} className="flex shrink-0 items-center gap-2">
            <Link
              href={href}
              className={`inline-flex items-center gap-1.5 rounded-sm hover:text-foreground hover:underline ${vertical ? "py-0.5" : "py-1.5"}`}
            >
              {title}
            </Link>
            <Divider className="size-3" aria-hidden="true" />
          </li>
        ))}
        <li aria-current="page" className="min-w-0 truncate text-foreground">
          {current}
        </li>
      </ol>
    </nav>
  );
}
