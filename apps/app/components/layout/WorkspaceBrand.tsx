import Link from "next/link";

export function WorkspaceBrand({
  className,
  onNavigate,
}: {
  className: string;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href="/dashboard"
      aria-label="Blynta home"
      className={`workspace-brand ${className}`}
      onClick={onNavigate}
    >
      <span className="workspace-brand-mark" aria-hidden="true" />
      <span className="workspace-brand-label" aria-hidden="true">
        Blynta
      </span>
    </Link>
  );
}
