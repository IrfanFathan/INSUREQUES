export type OptionKey = "a" | "b" | "c" | "d";

export type ConfidenceLevel = "sure" | "unsure" | "guessed";

export type MistakeTag =
  | "didnt_know"
  | "misread"
  | "confused_options"
  | "careless";

export type TopicId =
  | "policy_basics"
  | "underwriting"
  | "claims"
  | "regulations"
  | "riders_and_products"
  | "other";

export type ExplanationStatus = "human-written" | "AI-drafted, unreviewed";

export interface QuestionOptions {
  a: string;
  b: string;
  c: string;
  d: string;
}

export interface RawQuestion {
  id: string;
  source_page: number;
  page_image: string;
  question_ml: string;
  options: QuestionOptions;
  correct_answer: OptionKey;
  answer_source: string;
  explanation_ml: string;
  confidence: "high" | "medium" | "low";
  needs_review: boolean;
  review_reason: string;
}

export interface QuestionOverride {
  question_id: string;
  question_ml: string | null;
  option_a: string | null;
  option_b: string | null;
  option_c: string | null;
  option_d: string | null;
  explanation_ml: string | null;
  explanation_status: ExplanationStatus | null;
  needs_review: number | null;
  review_reason: string | null;
  updated_at: string;
}

export interface MergedQuestion extends RawQuestion {
  explanation_status: ExplanationStatus | null;
  has_override: boolean;
  topic: TopicId;
  topic_unsure: boolean;
}

export interface PublicQuestion {
  id: string;
  number: number;
  source_page: number;
  page_image: string;
  question_ml: string;
  options: QuestionOptions;
  confidence: "high" | "medium" | "low";
  needs_review: boolean;
  review_reason: string;
  topic: TopicId;
  topic_unsure: boolean;
  bookmarked?: boolean;
}

export interface SourceIssueQuestion {
  id: string;
  number: number;
  source_page: number;
  page_image: string;
  question_ml: string;
  options: QuestionOptions;
  review_reason: string;
}

export interface GlossaryTerm {
  id: string;
  term: string;
  aliases: string[];
  en_definition: string;
  ml_definition: string;
}

export interface TopicEntry {
  topic: TopicId;
  unsure: boolean;
  reason?: string;
}

