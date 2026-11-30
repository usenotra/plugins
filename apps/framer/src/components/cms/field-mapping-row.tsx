import type { ManagedCollectionFieldInput } from "framer-plugin";

interface FieldMappingRowProps {
  readonly field: ManagedCollectionFieldInput;
  readonly sourceName: string;
  readonly ignored: boolean;
  readonly disabled: boolean;
  readonly onToggle: (fieldId: string) => void;
  readonly onRename: (fieldId: string, name: string) => void;
}

export function FieldMappingRow({ field, sourceName, ignored, disabled, onToggle, onRename }: FieldMappingRowProps) {
  return (
    <>
      <button
        className={`source-field ${ignored ? "ignored" : ""}`}
        disabled={disabled}
        onClick={() => onToggle(field.id)}
        type="button"
      >
        <input checked={!ignored} readOnly tabIndex={-1} type="checkbox" />
        <span>{sourceName}</span>
      </button>
      <svg fill="none" height="8" width="8" xmlns="http://www.w3.org/2000/svg">
        <title>maps to</title>
        <path
          d="m2.5 7 3-3-3-3"
          fill="transparent"
          stroke="#999"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
        />
      </svg>
      <input
        aria-label={`Name for ${sourceName}`}
        disabled={ignored || disabled}
        onChange={(event) => onRename(field.id, event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
          }
        }}
        placeholder={sourceName}
        type="text"
        value={field.name}
      />
    </>
  );
}
