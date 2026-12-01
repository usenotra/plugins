import type { PromptActionsProps, VisibilityCommand } from "../../types/visibility";
import { isCommandPending } from "../../utils/visibility-command";
import { VisibilityActionButton } from "./VisibilityActionButton";

/** One "…" button per prompt row, so Pause and Remove don't crowd the answers column. */
export function PromptActions({ prompt, fetcher }: PromptActionsProps) {
  const menuId = `prompt-actions-${prompt.id}`;
  const toggle: VisibilityCommand = {
    intent: "set-prompt",
    promptId: prompt.id,
    enabled: prompt.enabled ? "false" : "true",
  };
  const remove: VisibilityCommand = { intent: "delete-prompt", promptId: prompt.id };
  const busy = isCommandPending(fetcher, toggle) || isCommandPending(fetcher, remove);

  return (
    <>
      <s-button
        variant="tertiary"
        icon="menu-horizontal"
        commandFor={menuId}
        accessibilityLabel={`Actions for ${prompt.prompt}`}
        {...(busy ? { loading: true } : {})}
      />
      <s-menu id={menuId} accessibilityLabel="Prompt actions">
        <VisibilityActionButton command={toggle} fetcher={fetcher}>
          {prompt.enabled ? "Pause" : "Resume"}
        </VisibilityActionButton>
        <VisibilityActionButton tone="critical" command={remove} fetcher={fetcher}>
          Remove
        </VisibilityActionButton>
      </s-menu>
    </>
  );
}
