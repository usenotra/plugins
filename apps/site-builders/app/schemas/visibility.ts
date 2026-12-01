import { Schema } from "effect";

export const AnswerCursor = Schema.String.check(Schema.isPattern(/^[0-9]+$/)).pipe(
  Schema.decodeTo(Schema.NumberFromString.check(Schema.isInt())),
);
