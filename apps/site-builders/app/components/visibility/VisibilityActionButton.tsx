import type { VisibilityActionButtonProps } from "../../types/visibility";
import { isCommandPending } from "../../utils/visibility-command";
import { Button } from "../ui";

export function VisibilityActionButton({ fetcher, command, children, tone, variant }: VisibilityActionButtonProps) {
  return (
    <Button
      tone={tone}
      variant={variant}
      loading={isCommandPending(fetcher, command)}
      onClick={() => fetcher.submit(command, { method: "POST" })}
    >
      {children}
    </Button>
  );
}
