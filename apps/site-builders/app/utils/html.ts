const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

export const escapeHtml = (value: string) => value.replace(/[&<>"]/g, (char) => ENTITIES[char] ?? char);

export const looksLikeHtml = (value: string) => /<[a-z][\s\S]*>/i.test(value);

/** Plain text as a paragraph, HTML as it is. */
export const asHtml = (value: string) => (looksLikeHtml(value) ? value : `<p>${escapeHtml(value)}</p>`);
