"use client";

import type { CSSProperties, ReactNode } from "react";
import { useTheme } from "next-themes";
import {
  CircleAlert,
  CircleCheck,
  CircleX,
  Info,
  LoaderCircle,
  Upload,
  X,
} from "lucide-react";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";

const feedbackIcons = {
  success: <CircleCheck aria-hidden="true" />,
  error: <CircleX aria-hidden="true" />,
  warning: <CircleAlert aria-hidden="true" />,
  info: <Info aria-hidden="true" />,
  loading: <LoaderCircle aria-hidden="true" className="animate-spin" />,
  close: <X aria-hidden="true" />,
};

function Toaster({
  className,
  icons,
  style,
  toastOptions,
  ...props
}: ToasterProps) {
  const { resolvedTheme, theme } = useTheme();
  return (
    <Sonner
      theme={(resolvedTheme ?? theme ?? "system") as ToasterProps["theme"]}
      position="bottom-right"
      closeButton
      duration={7000}
      gap={10}
      offset="1.25rem"
      mobileOffset={{
        bottom: "max(0.75rem, env(safe-area-inset-bottom))",
        left: "0.75rem",
        right: "0.75rem",
      }}
      containerAriaLabel="Notifications"
      {...props}
      richColors={false}
      className={`blynta-toaster${className ? ` ${className}` : ""}`}
      icons={{ ...feedbackIcons, ...icons }}
      style={{ "--width": "26rem", ...style } as CSSProperties}
      toastOptions={{ ...toastOptions, unstyled: true }}
    />
  );
}

export function showProgressToast(
  title: string,
  {
    id,
    value,
    description,
    icon,
  }: {
    id?: string | number;
    value?: number;
    description?: ReactNode;
    icon?: ReactNode;
  } = {},
) {
  const percent =
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(100, Math.max(0, value))
      : undefined;
  return toast.info(title, {
    id,
    duration: Infinity,
    icon: icon ?? <Upload aria-hidden="true" />,
    description: (
      <>
        {description ??
          (percent !== undefined
            ? `${Math.round(percent)}% complete`
            : undefined)}
        <div
          className="blynta-toast-track"
          data-indeterminate={percent === undefined || undefined}
        >
          <progress
            className="blynta-toast-progress"
            aria-label={title}
            max={100}
            value={percent}
          />
        </div>
      </>
    ),
  });
}

export { Toaster, toast };
