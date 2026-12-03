import type { ManagedCollectionFieldInput } from "framer-plugin";

export function mergeWithExistingFields(
  sourceFields: readonly ManagedCollectionFieldInput[],
  existingFields: readonly ManagedCollectionFieldInput[],
): ManagedCollectionFieldInput[] {
  const existingById = new Map(existingFields.map((field) => [field.id, field]));
  return sourceFields.map((field) => {
    const existing = existingById.get(field.id);
    return existing ? { ...field, name: existing.name } : field;
  });
}
