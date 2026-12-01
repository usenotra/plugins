import type { PromptActionsProps } from "../../types/visibility";
import { VisibilityActionButton } from "./VisibilityActionButton";

export function PromptActions({ prompt, fetcher }: PromptActionsProps) {
  return (
    <div className="row nowrap">
      <VisibilityActionButton
        variant="tertiary"
        command={{ intent: "set-prompt", promptId: prompt.id, enabled: prompt.enabled ? "false" : "true" }}
        fetcher={fetcher}
      >
        {prompt.enabled ? "Pause" : "Resume"}
      </VisibilityActionButton>
      <VisibilityActionButton
        variant="tertiary"
        tone="critical"
        command={{ intent: "delete-prompt", promptId: prompt.id }}
        fetcher={fetcher}
      >
        Remove
      </VisibilityActionButton>
    </div>
  );
}
