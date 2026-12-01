import { framer, type ManagedCollection, type ManagedCollectionFieldInput, useIsAllowedTo } from "framer-plugin";
import { type FormEvent, useCallback, useMemo, useState } from "react";
import { CONTENT_TYPES, DEFAULT_IGNORED_FIELD_IDS, NOTRA_FIELDS, SLUG_FIELD_IDS } from "../../constants/content";
import { SYNC_METHODS } from "../../constants/plugin";
import { useAppAction } from "../../hooks/use-app-action";
import { importCollection } from "../../programs/import-collection";
import type { CollectionSettings } from "../../types/storage";
import { mergeWithExistingFields } from "../../utils/fields";
import { FieldMappingRow } from "./field-mapping-row";

interface FieldMappingProps {
  readonly collection: ManagedCollection;
  readonly settings: CollectionSettings;
  readonly existingFields: readonly ManagedCollectionFieldInput[];
  readonly organizationName: string | null;
}

const sourceNames = new Map(NOTRA_FIELDS.map((field) => [field.id, field.name]));
const slugOptions = NOTRA_FIELDS.filter((field) => SLUG_FIELD_IDS.includes(field.id));

function initialIgnored(settings: CollectionSettings, existingFields: readonly ManagedCollectionFieldInput[]) {
  if (!settings.slugFieldId) {
    return new Set<string>(DEFAULT_IGNORED_FIELD_IDS);
  }
  const existingIds = new Set(existingFields.map((field) => field.id));
  return new Set(NOTRA_FIELDS.filter((field) => !existingIds.has(field.id)).map((field) => field.id));
}

export function FieldMapping({ collection, settings, existingFields, organizationName }: FieldMappingProps) {
  const [fields, setFields] = useState(() => mergeWithExistingFields(NOTRA_FIELDS, existingFields));
  const [ignored, setIgnored] = useState(() => initialIgnored(settings, existingFields));
  const [contentType, setContentType] = useState(settings.contentType ?? CONTENT_TYPES[0].id);
  const [slugFieldId, setSlugFieldId] = useState(
    settings.slugFieldId && SLUG_FIELD_IDS.includes(settings.slugFieldId) ? settings.slugFieldId : "slug",
  );
  const [allowDrafts, setAllowDrafts] = useState(settings.allowDrafts);
  const { busy, run } = useAppAction();
  const allowed = useIsAllowedTo(...SYNC_METHODS);

  const contentTypeName = useMemo(
    () => CONTENT_TYPES.find((option) => option.id === contentType)?.name ?? contentType,
    [contentType],
  );

  const rename = useCallback((fieldId: string, name: string) => {
    setFields((current) => current.map((field) => (field.id === fieldId ? { ...field, name } : field)));
  }, []);

  const toggle = useCallback((fieldId: string) => {
    setIgnored((current) => {
      const next = new Set(current);
      if (next.has(fieldId)) {
        next.delete(fieldId);
      } else {
        next.add(fieldId);
      }
      return next;
    });
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fieldsToSync = fields
      .filter((field) => !ignored.has(field.id))
      .map((field) => ({ ...field, name: field.name.trim() || (sourceNames.get(field.id) ?? field.id) }));
    const result = await run(
      importCollection(collection, { contentType, slugFieldId, allowDrafts, fields: fieldsToSync }),
    );
    if (result.ok) {
      framer.closePlugin(`Imported ${result.value} ${contentTypeName.toLowerCase()} from Notra`, {
        variant: "success",
      });
    }
  };

  return (
    <main className="framer-hide-scrollbar mapping">
      <hr className="sticky-divider" />
      <form onSubmit={handleSubmit}>
        <label className="stacked-field" htmlFor="contentType">
          <span>Content</span>
          <select
            disabled={!allowed}
            id="contentType"
            onChange={(event) => setContentType(event.target.value)}
            value={contentType}
          >
            {CONTENT_TYPES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <label className="stacked-field" htmlFor="slugField">
          <span>Slug field</span>
          <select
            disabled={!allowed}
            id="slugField"
            onChange={(event) => setSlugFieldId(event.target.value)}
            required
            value={slugFieldId}
          >
            {slugOptions.map((field) => (
              <option key={field.id} value={field.id}>
                {field.name}
              </option>
            ))}
          </select>
        </label>

        <div className="fields">
          <span className="fields-column">Notra field</span>
          <span>Framer field</span>
          {fields.map((field) => (
            <FieldMappingRow
              disabled={!allowed}
              field={field}
              ignored={ignored.has(field.id)}
              key={field.id}
              onRename={rename}
              onToggle={toggle}
              sourceName={sourceNames.get(field.id) ?? field.id}
            />
          ))}
        </div>

        <footer>
          <hr />
          <label className="checkbox-row">
            <input
              checked={allowDrafts}
              disabled={!allowed}
              onChange={(event) => setAllowDrafts(event.target.checked)}
              type="checkbox"
            />
            <span>Include drafts</span>
          </label>
          <p className="hint">Drafts are imported as Framer drafts, so they never go live on your site.</p>
          {organizationName ? <p className="hint">{`Connected to ${organizationName}`}</p> : null}
          <button disabled={busy || !allowed} title={allowed ? undefined : "Insufficient permissions"} type="submit">
            {busy ? <div className="framer-spinner" /> : `Import ${contentTypeName}`}
          </button>
        </footer>
      </form>
    </main>
  );
}
