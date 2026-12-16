import type { ConfidenceLevel, MistakeTag, OptionKey, TopicId } from "./types";

export const OPTION_KEYS: readonly OptionKey[] = ["a", "b", "c", "d"];

export const OPTION_INDEX_LABEL: Record<OptionKey, string> = {
  a: "1",
  b: "2",
  c: "3",
  d: "4",
};

export const CONFIDENCE_OPTIONS: readonly {
  value: ConfidenceLevel;
  label: string;
  hint: string;
}[] = [
  { value: "sure", label: "Sure", hint: "Confident in my answer" },
  { value: "unsure", label: "Unsure", hint: "Narrowed it down" },
  { value: "guessed", label: "Guessed", hint: "Taking a guess" },
];

export const MISTAKE_TAGS: readonly {
  value: MistakeTag;
  label: string;
}[] = [
  { value: "didnt_know", label: "Didn't know it" },
  { value: "misread", label: "Misread the question" },
  { value: "confused_options", label: "Confused two options" },
  { value: "careless", label: "Careless" },
];

export const TOPIC_LABELS: Record<TopicId, string> = {
  policy_basics: "Policy Basics",
  underwriting: "Underwriting",
  claims: "Claims",
  regulations: "Regulations",
  riders_and_products: "Riders & Products",
  other: "Other",
};

export const ALL_TOPICS: readonly TopicId[] = [
  "policy_basics",
  "underwriting",
  "claims",
  "regulations",
  "riders_and_products",
  "other",
];

