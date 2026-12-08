import { Check, Circle } from "lucide-react";
import { passwordRequirements } from "@/lib/validators/auth.schema";

export function PasswordRequirements({
  id,
  password,
  signup = false,
}: {
  id: string;
  password: string;
  signup?: boolean;
}) {
  return (
    <ul
      id={id}
      className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
    >
      {(signup ? passwordRequirements.slice(0, 1) : passwordRequirements).map(
        ({ label, test }) => {
          const met = test(password);
          const Icon = met ? Check : Circle;
          return (
            <li
              key={label}
              className={
                met
                  ? "flex items-center gap-2 text-success"
                  : "flex items-center gap-2"
              }
            >
              <Icon className="size-3 shrink-0" aria-hidden="true" />
              {label}
              <span className="sr-only">{met ? " (met)" : " (not met)"}</span>
            </li>
          );
        },
      )}
    </ul>
  );
}
