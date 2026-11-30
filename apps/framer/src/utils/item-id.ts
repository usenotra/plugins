import { MAX_ITEM_ID_LENGTH } from "../constants/content";

const HASH_MODULUS = 2_147_483_647;
const HASH_MULTIPLIER = 31;
const HASH_SUFFIX_LENGTH = 8;

function stringHash(value: string) {
  let hash = 0;
  for (const char of value) {
    hash = (hash * HASH_MULTIPLIER + (char.codePointAt(0) ?? 0)) % HASH_MODULUS;
  }
  return hash.toString(36);
}

export function toValidItemId(value: string) {
  if (value.length <= MAX_ITEM_ID_LENGTH) {
    return value;
  }
  const suffix = `-${stringHash(value).slice(0, HASH_SUFFIX_LENGTH)}`;
  return value.slice(0, MAX_ITEM_ID_LENGTH - suffix.length) + suffix;
}
