import type { MeetingTask } from "../types.ts";

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "will",
  "should",
  "would",
  "could",
  "must",
  "need",
  "needs",
  "to",
  "of",
  "in",
  "on",
  "at",
  "by",
  "a",
  "an",
  "be",
  "is",
  "are",
  "all",
  "any",
  "our",
  "your",
  "their",
  "some",
  "someone",
]);

/**
 * Tokenizes a task description into meaningful normalized words (supports English and Telugu).
 */
export function normalizeTaskTokens(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .trim();

  const tokens = cleaned
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));

  return new Set(tokens);
}

/**
 * Computes Jaccard similarity (0 to 1) between two normalized token sets.
 */
export function computeTokenSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface DuplicateMatch {
  taskId: string;
  matchedTaskId: string;
  matchedDescription: string;
  matchedMeetingTitle: string;
  similarity: number;
  isExact: boolean;
}

/**
 * Detects exact or similar non-rejected tasks across a task list.
 * Returns a map keyed by task.id pointing to its strongest similar match.
 */
export function findDuplicateTasks(
  tasks: MeetingTask[],
  threshold = 0.62
): Map<string, DuplicateMatch> {
  const active = tasks.filter((t) => t.confirmationState !== "Rejected");
  const normalized = active.map((task) => ({
    task,
    plain: task.description.trim().toLowerCase().replace(/\s+/g, " "),
    tokens: normalizeTaskTokens(task.description),
  }));

  const matches = new Map<string, DuplicateMatch>();

  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      const first = normalized[i];
      const second = normalized[j];
      const isExact = first.plain.length > 0 && first.plain === second.plain;
      const similarity = isExact
        ? 1
        : computeTokenSimilarity(first.tokens, second.tokens);

      if (isExact || (similarity >= threshold && first.tokens.size >= 2 && second.tokens.size >= 2)) {
        const existingFirst = matches.get(first.task.id);
        if (!existingFirst || similarity > existingFirst.similarity) {
          matches.set(first.task.id, {
            taskId: first.task.id,
            matchedTaskId: second.task.id,
            matchedDescription: second.task.description,
            matchedMeetingTitle: second.task.meetingTitle,
            similarity,
            isExact,
          });
        }
        const existingSecond = matches.get(second.task.id);
        if (!existingSecond || similarity > existingSecond.similarity) {
          matches.set(second.task.id, {
            taskId: second.task.id,
            matchedTaskId: first.task.id,
            matchedDescription: first.task.description,
            matchedMeetingTitle: first.task.meetingTitle,
            similarity,
            isExact,
          });
        }
      }
    }
  }

  return matches;
}
