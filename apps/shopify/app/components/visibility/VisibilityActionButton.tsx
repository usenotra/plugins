import type { VisibilityActionButtonProps } from "../../types/visibility";

export function VisibilityActionButton({ fetcher, command, children, tone, variant }: VisibilityActionButtonProps) {
  const pending = fetcher.state !== "idle" ? fetcher.formData : undefined;
  const fields = Object.entries(command);
  const loading =
    pending &&
    Array.from(pending.keys()).length === fields.length &&
    fields.every(([name, value]) => pending.get(name) === value);

  return (
    <s-button
      tone={tone}
      variant={variant}
      onClick={() => fetcher.submit(command, { method: "POST" })}
      {...(loading ? { loading: true } : {})}
    >
      {children}
    </s-button>
  );
}
