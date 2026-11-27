import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */
export const roleEnum = pgEnum("role", ["candidate", "admin"]);
export const difficultyEnum = pgEnum("difficulty", ["easy", "medium", "hard"]);
export const examTypeEnum = pgEnum("exam_type", ["official", "mock", "practice"]);
export const questionStatusEnum = pgEnum("question_status", ["draft", "published"]);
export const attemptStatusEnum = pgEnum("attempt_status", [
  "in_progress",
  "submitted",
  "expired",
]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    email: varchar("email", { length: 190 }).notNull(),
    phone: varchar("phone", { length: 20 }),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("candidate"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), index("users_role_idx").on(t.role)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("sessions_token_uq").on(t.tokenHash), index("sessions_user_idx").on(t.userId)],
);

export const passwordResets = pgTable(
  "password_resets",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("password_resets_token_uq").on(t.tokenHash)],
);

/* ------------------------------------------------------------------ */
/* Academic structure                                                  */
/* ------------------------------------------------------------------ */
export const fields = pgTable(
  "fields",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("fields_name_idx").on(t.name)],
);

export const examGroups = pgTable(
  "exam_groups",
  {
    id: serial("id").primaryKey(),
    fieldId: integer("field_id")
      .notNull()
      .references(() => fields.id),
    name: varchar("name", { length: 120 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("exam_groups_field_idx").on(t.fieldId)],
);

export const subjects = pgTable(
  "subjects",
  {
    id: serial("id").primaryKey(),
    fieldId: integer("field_id")
      .notNull()
      .references(() => fields.id),
    name: varchar("name", { length: 120 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("subjects_field_idx").on(t.fieldId)],
);

export const topics = pgTable(
  "topics",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id),
    name: varchar("name", { length: 120 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("topics_subject_idx").on(t.subjectId)],
);

/* ------------------------------------------------------------------ */
/* Media                                                               */
/* ------------------------------------------------------------------ */
export const mediaFiles = pgTable("media_files", {
  id: serial("id").primaryKey(),
  storageName: varchar("storage_name", { length: 80 }).notNull(),
  originalName: varchar("original_name", { length: 200 }).notNull(),
  mimeType: varchar("mime_type", { length: 60 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  uploadedBy: integer("uploaded_by").references(() => users.id),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------------ */
/* Question bank                                                       */
/* ------------------------------------------------------------------ */
export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    fieldId: integer("field_id")
      .notNull()
      .references(() => fields.id),
    examGroupId: integer("exam_group_id").references(() => examGroups.id),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id),
    topicId: integer("topic_id").references(() => topics.id),
    year: integer("year"), // Solar Hijri exam year, e.g. 1402
    examType: examTypeEnum("exam_type").notNull().default("official"),
    number: integer("number"),
    difficulty: difficultyEnum("difficulty").notNull().default("medium"),
    text: text("text").notNull(),
    imageId: integer("image_id").references(() => mediaFiles.id),
    source: varchar("source", { length: 250 }),
    status: questionStatusEnum("status").notNull().default("draft"),
    createdBy: integer("created_by").references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("questions_field_idx").on(t.fieldId),
    index("questions_group_idx").on(t.examGroupId),
    index("questions_subject_idx").on(t.subjectId),
    index("questions_topic_idx").on(t.topicId),
    index("questions_year_idx").on(t.year),
    index("questions_status_idx").on(t.status, t.deletedAt),
  ],
);

export const questionOptions = pgTable(
  "question_options",
  {
    id: serial("id").primaryKey(),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(), // 1-based
    text: text("text").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
  },
  (t) => [uniqueIndex("question_options_pos_uq").on(t.questionId, t.position)],
);

export const questionExplanations = pgTable("question_explanations", {
  questionId: integer("question_id")
    .primaryKey()
    .references(() => questions.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Exams                                                               */
/* ------------------------------------------------------------------ */
export type ExamSettings = {
  /** Fraction of a correct answer subtracted for every wrong answer (0 = none, 0.3333 = 1/3). */
  negativeMarking: number;
  /** Subject id -> coefficient. Missing entries default to 1. */
  coefficients: Record<string, number>;
};

export type ExamFilters = {
  fieldId: number;
  examGroupId?: number;
  subjectIds: number[];
  topicIds: number[];
  years: number[];
  examTypes: string[];
  difficulties: string[];
};

export const exams = pgTable(
  "exams",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    fieldId: integer("field_id").references(() => fields.id),
    durationMinutes: integer("duration_minutes").notNull(),
    questionCount: integer("question_count").notNull(),
    filters: jsonb("filters").$type<ExamFilters>().notNull(),
    settings: jsonb("settings").$type<ExamSettings>().notNull(),
    createdAt: createdAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("exams_user_idx").on(t.userId, t.createdAt)],
);

export type QuestionSnapshot = {
  text: string;
  imageId: number | null;
  options: { position: number; text: string }[];
  correctPosition: number;
  explanation: string | null;
  difficulty: string;
  source: string | null;
  year: number | null;
};

/**
 * Immutable copy of a question at exam-generation time, so later edits to the
 * question bank never change what a candidate saw or how it was graded.
 */
export const examQuestions = pgTable(
  "exam_questions",
  {
    id: serial("id").primaryKey(),
    examId: integer("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    questionId: integer("question_id").references(() => questions.id, { onDelete: "set null" }),
    position: integer("position").notNull(),
    subjectId: integer("subject_id"),
    subjectName: varchar("subject_name", { length: 120 }).notNull(),
    topicId: integer("topic_id"),
    topicName: varchar("topic_name", { length: 120 }),
    snapshot: jsonb("snapshot").$type<QuestionSnapshot>().notNull(),
  },
  (t) => [
    uniqueIndex("exam_questions_exam_question_uq").on(t.examId, t.questionId),
    uniqueIndex("exam_questions_exam_pos_uq").on(t.examId, t.position),
  ],
);

export const examAttempts = pgTable(
  "exam_attempts",
  {
    id: serial("id").primaryKey(),
    examId: integer("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: attemptStatusEnum("status").notNull().default("in_progress"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    totalCount: integer("total_count"),
    correctCount: integer("correct_count"),
    wrongCount: integer("wrong_count"),
    unansweredCount: integer("unanswered_count"),
    percentage: integer("percentage_x100"), // percentage * 100 (integer, may be negative)
  },
  (t) => [
    index("exam_attempts_user_idx").on(t.userId, t.startedAt),
    uniqueIndex("exam_attempts_one_active_uq")
      .on(t.examId)
      .where(sql`${t.status} = 'in_progress'`),
  ],
);

export const userAnswers = pgTable(
  "user_answers",
  {
    id: serial("id").primaryKey(),
    attemptId: integer("attempt_id")
      .notNull()
      .references(() => examAttempts.id, { onDelete: "cascade" }),
    examQuestionId: integer("exam_question_id")
      .notNull()
      .references(() => examQuestions.id, { onDelete: "cascade" }),
    selectedPosition: integer("selected_position"),
    isMarked: boolean("is_marked").notNull().default(false),
    isCorrect: boolean("is_correct"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("user_answers_uq").on(t.attemptId, t.examQuestionId)],
);

/* ------------------------------------------------------------------ */
/* Favorites & audit                                                   */
/* ------------------------------------------------------------------ */
export const bookmarks = pgTable(
  "bookmarks",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.questionId] })],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 80 }).notNull(),
    entity: varchar("entity", { length: 60 }),
    entityId: varchar("entity_id", { length: 40 }),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt)],
);
