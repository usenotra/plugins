import { Option, Predicate, Schema } from "effect";
import { WebflowImage, WebflowImages, WebflowReferences } from "../schemas/webflow";

const ImageOrUrl = Schema.Union([WebflowImage, Schema.String]);

export const fieldText = (value: unknown) => Option.getOrNull(Schema.decodeUnknownOption(Schema.String)(value));

export const fieldImage = (value: unknown) =>
  Option.match(Schema.decodeUnknownOption(ImageOrUrl)(value), {
    onNone: () => null,
    onSome: (image) =>
      Predicate.isString(image) ? { url: image, alt: null } : { url: image.url ?? null, alt: image.alt ?? null },
  });

export const fieldImages = (value: unknown) =>
  Option.getOrElse(Schema.decodeUnknownOption(WebflowImages)(value), () => []).map((image) => ({
    url: image.url ?? null,
    alt: image.alt ?? null,
  }));

export const fieldReferences = (value: unknown) =>
  Option.getOrElse(Schema.decodeUnknownOption(WebflowReferences)(value), () => []);

export const matchesHint = (hints: ReadonlyArray<string>, ...names: ReadonlyArray<string>) =>
  names.some((name) => hints.some((hint) => name.toLowerCase().includes(hint)));
