import type { VisibilityActionButtonProps } from "../../types/visibility";
import { isCommandPending } from "../../utils/visibility-command";

export function VisibilityActionButton({
  fetcher,
  command,
  children,
  tone,
  variant,
  slot,
}: VisibilityActionButtonProps) {
  return (
    <s-button
      tone={tone}
      variant={variant}
      slot={slot}
      onClick={() => fetcher.submit(command, { method: "POST" })}
      {...(isCommandPending(fetcher, command) ? { loading: true } : {})}
    >
      {children}
    </s-button>
  );
}
