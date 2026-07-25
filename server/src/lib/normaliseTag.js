/**
 * The single definition of a tag's canonical form: trimmed, lowercased, inner
 * whitespace collapsed to hyphens. "  Deep Work " and "deep work" are the same
 * tag, so the UNIQUE(user_id, name) constraint does the right thing.
 */
export function normaliseTag(name) {
  return name.trim().toLowerCase().replace(/\s+/g, '-');
}
