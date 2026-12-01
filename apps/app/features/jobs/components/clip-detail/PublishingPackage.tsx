"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Layers } from "lucide-react";
import { AppButton, AppDropdown } from "@blynta/ui";
import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
} from "@/features/dashboard/icons";
import { toast } from "sonner";
import styles from "./ClipDetails.module.css";

export interface PublishingPackageProps {
  title: string;
  description: string;
  keywords: string[];
  tags?: string[];
  hashtags: string[];
}

export function PublishingPackage({
  title,
  description,
  keywords,
  tags = [],
  hashtags,
}: PublishingPackageProps) {
  const [copied, setCopied] = useState<{ label: string }>();
  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(undefined), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied({ label });
      toast.success(label + " copied");
    } catch {
      toast.error("Failed to copy");
    }
  }

  const fields: { label: string; value: string; content: ReactNode }[] = [
    {
      label: "Title",
      value: title,
      content: <p className="text-sm font-semibold">{title}</p>,
    },
    {
      label: "Description",
      value: description,
      content: (
        <p className={styles.description + " text-sm leading-relaxed"}>
          {description}
        </p>
      ),
    },
    {
      label: "SEO keywords",
      value: keywords.join(", "),
      content: (
        <ul className="flex flex-wrap gap-1.5">
          {keywords.map((keyword) => (
            <li
              key={keyword}
              className="rounded-full border border-border px-2 py-0.5 text-xs"
            >
              {keyword}
            </li>
          ))}
        </ul>
      ),
    },
    {
      label: "Hashtags",
      value: hashtags.join(" "),
      content: (
        <ul className="flex flex-wrap gap-x-2 gap-y-1">
          {hashtags.map((hashtag) => (
            <li key={hashtag} className="text-sm font-medium text-primary">
              {hashtag}
            </li>
          ))}
        </ul>
      ),
    },
  ];
  if (tags.length) {
    fields.push({
      label: "Tags",
      value: tags.join(", "),
      content: (
        <ul className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full border border-border px-2 py-0.5 text-xs"
            >
              {tag}
            </li>
          ))}
        </ul>
      ),
    });
  }

  const all = [
    title,
    description,
    keywords.length ? "SEO keywords: " + keywords.join(", ") : "",
    tags.length ? "Tags: " + tags.join(", ") : "",
    hashtags.join(" "),
  ]
    .filter(Boolean)
    .join("\n\n");

  return (
    <section
      aria-labelledby="clip-publishing"
      className={`workspace-glass-panel ${styles.panel} ${styles.publishing}`}
    >
      <header className={styles.panelHeading}>
        <div>
          <Layers
            className="mt-0.5 size-5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <h2 id="clip-publishing" className="text-sm font-semibold">
              Ready-to-publish content
            </h2>
            <p className="text-xs text-muted-foreground">
              Copy everything at once or use individual fields.
            </p>
          </div>
        </div>
        <AppDropdown
          label="Copy to clipboard"
          items={[
            {
              label: "Copy package",
              disabled: !all,
              onClick: () => void copy(all, "Publishing package"),
            },
            ...fields.map(({ label, value }) => ({
              label:
                "Copy " +
                (label === "SEO keywords" ? label : label.toLowerCase()),
              disabled: !value,
              onClick: () => void copy(value, label),
            })),
          ]}
          trigger={
            <AppButton
              size="sm"
              variant="outline"
              className="workspace-glass-control shrink-0"
              aria-label="Copy publishing content"
              icon={
                copied?.label === "Publishing package" ? (
                  <CheckIcon aria-hidden="true" />
                ) : (
                  <CopyIcon aria-hidden="true" />
                )
              }
            >
              Copy <ChevronDownIcon className="size-3" aria-hidden="true" />
            </AppButton>
          }
        />
      </header>
      <div
        className={styles.fields}
        data-has-tags={tags.length > 0 || undefined}
      >
        {fields.map(({ label, value, content }) => (
          <div key={label} className={styles.field}>
            <div className="flex items-center justify-between gap-2">
              <h3 className={styles.fieldLabel}>{label}</h3>
              {value && (
                <AppButton
                  size="icon-xs"
                  variant="ghost"
                  aria-label={
                    "Copy " +
                    (label === "SEO keywords" ? label : label.toLowerCase())
                  }
                  title={"Copy " + label.toLowerCase()}
                  onClick={() => void copy(value, label)}
                  icon={
                    copied?.label === label ? (
                      <CheckIcon className="text-success" aria-hidden="true" />
                    ) : (
                      <CopyIcon aria-hidden="true" />
                    )
                  }
                />
              )}
            </div>
            {value ? (
              content
            ) : (
              <p className="text-sm text-muted-foreground">Unavailable</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
