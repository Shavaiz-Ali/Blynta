"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AppButton, AppDialog, AppTextarea } from "@blynta/ui";
import { ArrowRight, Info } from "lucide-react";
import styles from "./DashboardHome.module.css";

const EXAMPLE_PROMPTS = [
  "Find the funniest moments and audience reactions.",
  "Focus on actionable advice and key takeaways.",
  "Find moments where the speaker discusses business growth.",
  "Extract interesting debates and unexpected opinions.",
  "Prioritize emotional stories and memorable quotes.",
];

export function ComposerPromptField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const helpTrigger = useRef<HTMLButtonElement>(null);
  const chosenExample = useRef<HTMLButtonElement>(null);
  const keepPrompt = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [replacement, setReplacement] = useState<string | null>(null);

  useEffect(() => {
    if (replacement) keepPrompt.current?.focus();
  }, [replacement]);

  function changeDialog(next: boolean) {
    if (next) setReplacement(null);
    setOpen(next);
  }

  function applyExample(example: string) {
    onChange(example);
    changeDialog(false);
  }

  return (
    <div className={styles.instructionField}>
      <div className={styles.promptLabelRow}>
        <label htmlFor={id} className={styles.settingsLabel}>
          {label}{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <AppButton
          ref={helpTrigger}
          type="button"
          variant="ghost"
          size="sm"
          icon={<Info aria-hidden="true" />}
          iconPosition="right"
          aria-haspopup="dialog"
          disabled={disabled}
          className={styles.promptHelp}
          onClick={() => changeDialog(true)}
        >
          How to prompt
        </AppButton>
      </div>
      <AppTextarea
        id={id}
        name="instruction"
        rows={2}
        maxLength={2000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder="Example: Find the funniest moments, interesting conversations or key takeaways."
        className={styles.promptTextarea}
      />
      <p className="text-right text-xs tabular-nums text-muted-foreground">
        {value.length}/2000
      </p>
      <AppDialog
        open={open}
        onOpenChange={changeDialog}
        finalFocus={() => helpTrigger.current}
        title="Get better clips with a prompt"
        description="Tell Blynta which moments to look for in your video. You can describe specific topics, conversations, reactions or types of content you want to include."
        size="lg"
        titleClassName="pr-8 leading-tight"
        bodyClassName="space-y-5"
      >
        {replacement && (
          <section
            aria-label="Confirm prompt replacement"
            className="space-y-2 border-b border-border pb-4"
          >
            <h3 className="text-sm font-semibold">
              Replace your current prompt?
            </h3>
            <p className="text-sm text-muted-foreground">“{replacement}”</p>
            <div className="flex flex-wrap gap-2">
              <AppButton
                ref={keepPrompt}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setReplacement(null);
                  chosenExample.current?.focus();
                }}
              >
                Keep current prompt
              </AppButton>
              <AppButton
                type="button"
                size="sm"
                onClick={() => applyExample(replacement)}
              >
                Replace prompt
              </AppButton>
            </div>
          </section>
        )}
        <section aria-label="Example prompts" className="space-y-2">
          <h3 className="text-sm font-semibold">Example prompts</h3>
          <ul className="grid gap-1">
            {EXAMPLE_PROMPTS.map((example) => (
              <li key={example}>
                <AppButton
                  type="button"
                  variant="ghost"
                  icon={<ArrowRight aria-hidden="true" />}
                  iconPosition="right"
                  className={`h-auto min-h-10 w-full justify-start px-2.5 py-2 text-left text-sm ${styles.promptExample}`}
                  contentClassName="whitespace-normal"
                  onClick={(event) => {
                    if (value.trim() && value !== example) {
                      chosenExample.current = event.currentTarget;
                      setReplacement(example);
                    } else {
                      applyExample(example);
                    }
                  }}
                >
                  {example}
                </AppButton>
              </li>
            ))}
          </ul>
        </section>
        <section
          aria-label="Tips"
          className="space-y-2 border-t border-border pt-4"
        >
          <h3 className="text-sm font-semibold">Tips</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Be specific about the moments you want.</li>
            <li>Describe topics rather than exact timestamps.</li>
            <li>Combine multiple instructions when necessary.</li>
            <li>
              Leave the field empty to let Blynta automatically identify
              highlights.
            </li>
          </ul>
        </section>
      </AppDialog>
    </div>
  );
}
