export type Role = "student" | "teacher";
export type Language = "cpp" | "python";
export type ProgressStatus = "not_started" | "in_progress" | "completed";
export type QuestionType =
  | "single_choice"
  | "multiple_choice"
  | "short_answer"
  | "code_output";

export interface User {
  id: number;
  email: string;
  role: Role;
  email_verified: boolean;
  first_name?: string | null;
  last_name?: string | null;
  student_profile?: {
    avatar_url?: string | null;
    codeforces_handle?: string | null;
    bio?: string | null;
    stars: number;
  } | null;
  teacher_profile?: {
    display_name?: string | null;
    bio?: string | null;
    avatar_url?: string | null;
  } | null;
}

export interface Course {
  id: number;
  title: string;
  language: Language;
  description?: string | null;
  learn_points?: string[] | null;
  benefits?: string | null;
  lessons_total?: number;
  lessons_done?: number;
  created_by?: number | null;
}

export interface LessonNode {
  id: number;
  title: string;
  order_index: number;
  status: ProgressStatus | null;
  quiz_score?: number | null;
  locked: boolean;
}
export interface ModuleNode {
  id: number;
  title: string;
  order_index: number;
  lessons: LessonNode[];
}
export interface LevelNode {
  id: number;
  name: string;
  order_index: number;
  unlocked: boolean;
  unlock_reason: "first" | "exam" | "placement" | "stars" | "locked" | "teacher";
  stars_required: number;
  modules: ModuleNode[];
}
export interface CourseTree extends Course {
  stars: number;
  placement_tier?: PlacementTier | null;
  levels: LevelNode[];
}

export interface PublicQuestion {
  id: number;
  type: QuestionType;
  prompt_md: string;
  options?: string[] | null;
}

export interface TeacherQuestion {
  id: number;
  module_id: number;
  type: QuestionType;
  prompt_md: string;
  options?: string[] | null;
  correct_answer: Record<string, unknown>;
  explanation_md?: string | null;
  difficulty?: number | null;
}

export interface LessonDetail {
  id: number;
  module_id: number;
  course_id: number;
  course_title: string;
  language: Language;
  title: string;
  content_md: string;
  questions: PublicQuestion[];
  progress?: { status: ProgressStatus; quiz_score?: number | null } | null;
  prev_lesson_id?: number | null;
  next_lesson_id?: number | null;
  next_locked: boolean;
  pass_threshold: number;
}

export interface QuizResultItem {
  question_id: number;
  is_correct: boolean;
  correct_answer: Record<string, unknown>;
  explanation_md?: string | null;
}
export interface QuizResult {
  score: number;
  passed: boolean;
  status: ProgressStatus;
  correct_count: number;
  total: number;
  pass_threshold: number;
  stars_awarded: number;
  next_lesson_id?: number | null;
  results: QuizResultItem[];
}

export type SubmissionStatus =
  | "queued"
  | "running"
  | "accepted"
  | "wrong_answer"
  | "tle"
  | "mle"
  | "runtime_error"
  | "compile_error";

export interface Problem {
  id: number;
  source: "codeforces" | "authored";
  title: string;
  rating?: number | null;
  url?: string | null;
  cf_contest_id?: number | null;
  cf_index?: string | null;
  tags: string[];
  solved: boolean;
}

export interface SampleTest {
  input: string;
  expected_output: string;
}

export interface ProblemDetail extends Problem {
  statement_md?: string | null;
  time_limit_ms: number;
  memory_limit_mb: number;
  samples: SampleTest[];
}

export interface Submission {
  id: number;
  problem_id: number;
  language: "cpp" | "python";
  status: SubmissionStatus;
  passed_tests: number;
  total_tests: number;
  score: number;
  time_ms?: number | null;
  compile_output?: string | null;
  created_at: string;
}

export interface Stats {
  solved_total: number;
  streak: number;
  stars: number;
  stars_per_level: number;
  lessons_completed: number;
  exams_passed: number;
  by_rating: Record<string, number>;
  by_tag: Record<string, number>;
}

export interface TimelinePoint {
  date: string;
  count: number;
}

export interface LevelAccess {
  level_id: number;
  level_name: string;
  course_id: number;
  course_title: string;
  unlocked: boolean;
  exam_passed: boolean;
  reason: string;
  stars_required: number;
}

export interface Assignment {
  id: number;
  type: "problem" | "lesson";
  title: string;
  problem_id?: number | null;
  lesson_id?: number | null;
  note?: string | null;
  due_date?: string | null;
  done: boolean;
}

export interface Group {
  id: number;
  name: string;
  teacher_id: number;
}

export interface GroupMember {
  student_id: number;
  email: string;
}

export interface GroupProgress {
  student_id: number;
  email: string;
  solved_total: number;
  lessons_completed: number;
  exams_passed: number;
}

export interface Exam {
  id: number;
  title: string;
  target_level_id?: number | null;
  level_from_id?: number | null;
  duration_seconds: number;
  pass_threshold: number;
  retake_delay_days: number;
  practical_weight: number;
  theory_weight: number;
  is_published: boolean;
}

export type AttemptStatus = "in_progress" | "submitted" | "timed_out";

export interface AttemptQuestionView {
  id: number;
  question_id: number;
  type: QuestionType;
  prompt_md: string;
  options?: string[] | null;
  student_answer: unknown;
  order_index: number;
}

export interface AttemptProblemView {
  id: number;
  problem_id: number;
  title: string;
  order_index: number;
  max_score: number;
  best_score: number;
}

export interface AttemptResult {
  total_score: number;
  practical_score: number;
  theory_score: number;
  passed: boolean;
  next_retake_allowed_at?: string | null;
}

export interface AttemptDetail {
  id: number;
  exam_id: number;
  attempt_number: number;
  status: AttemptStatus;
  started_at: string;
  ends_at: string;
  remaining_seconds: number;
  questions: AttemptQuestionView[];
  problems: AttemptProblemView[];
  result?: AttemptResult | null;
}

export interface AttemptSummary {
  id: number;
  student_id: number;
  attempt_number: number;
  status: AttemptStatus;
  total_score: number;
  practical_score: number;
  theory_score: number;
  passed: boolean;
}

export interface TopicResult {
  module_id: number;
  module_title: string;
  correct: number;
  total: number;
  score: number;
  is_weak: boolean;
  lessons: { id: number; title: string }[];
}

export interface PracticeRec {
  problem_id: number;
  title: string;
  rating?: number | null;
  url?: string | null;
  tags: string[];
}

export interface AttemptAnalysis {
  attempt_id: number;
  summary: { total_score: number; practical_score: number; theory_score: number; passed: boolean };
  topics: TopicResult[];
  practice: PracticeRec[];
}

export interface ExamHistoryItem {
  attempt_id: number;
  exam_id: number;
  exam_title: string;
  attempt_number: number;
  status: AttemptStatus;
  total_score: number;
  practical_score: number;
  theory_score: number;
  passed: boolean;
  submitted_at?: string | null;
}

export interface ExamTopicAggregate {
  module_id: number;
  module_title: string;
  score: number;
  total_answers: number;
  is_weak: boolean;
}

export type PlacementTier = "novice" | "junior" | "medium" | "senior";

export interface PlacementStatus {
  language: Language;
  taken: boolean;
  chosen: boolean;
  tier?: PlacementTier | null;
  tier_label?: string | null;
  score?: number | null;
  source?: string | null;
}

export interface PlacementTest {
  status: PlacementStatus;
  questions: { id: number; prompt_md: string; options: string[] }[];
}

export interface PlacementResultOut {
  status: PlacementStatus;
  correct_count: number;
  total: number;
  unlocked_levels: number;
  stars_awarded: number;
  results: { id: number; is_correct: boolean; correct: number; correct_text: string; explanation_md: string }[];
}

export type CollectionTopic = "algorithms" | "training";
export type CollectionDifficulty = "light" | "medium" | "hard";

export interface ProblemCollection {
  id: number;
  title: string;
  description?: string | null;
  topic: CollectionTopic;
  difficulty: CollectionDifficulty;
  total: number;
  solved: number;
  stars_total: number;
}

export interface ProblemCollectionDetail extends ProblemCollection {
  problems: Problem[];
}

export interface CompletedLesson {
  lesson_id: number;
  lesson_title: string;
  course_id: number;
  course_title: string;
  level_name: string;
  quiz_score?: number | null;
  completed_at?: string | null;
}
