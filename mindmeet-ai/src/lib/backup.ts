import type {
  MeetingLanguage,
  MeetingRecord,
  MeetingTask,
  PrivacyPreferences,
  SpeakerEntry,
  TaskConfirmationState,
  TaskPriority,
  TaskStatus,
} from "../types.ts";
import { DEFAULT_PRIVACY_PREFERENCES } from "./sampleData.ts";

export const BACKUP_FORMAT_VERSION = "meetmind-ai-backup-v1";

export interface MeetMindBackup {
  format: typeof BACKUP_FORMAT_VERSION;
  exportedAt: string;
  meetings: MeetingRecord[];
  tasks: MeetingTask[];
  privacy: PrivacyPreferences;
}

const VALID_LANGUAGES: MeetingLanguage[] = [
  "English",
  "Telugu",
  "Mixed Telugu and English",
];

const VALID_PRIORITIES: TaskPriority[] = ["High", "Medium", "Low"];
const VALID_STATUSES: TaskStatus[] = ["Pending", "In Progress", "Completed"];
const VALID_CONFIRMATIONS: TaskConfirmationState[] = [
  "Needs confirmation",
  "Confirmed",
  "Rejected",
];

function cleanStr(value: unknown, fallback = "", maxLen = 20000): string {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, maxLen);
}

function cleanStrArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => cleanStr(item, "", 2000))
    .filter((item) => item.length > 0);
}

function sanitizeIsoDate(value: unknown, fallback = ""): string {
  const str = cleanStr(value, "", 32);
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : fallback;
}

function sanitizeSpeaker(raw: unknown, idx: number, meetingId: string): SpeakerEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const label = cleanStr(obj.label, "Speaker not identified", 120);
  const displayName = cleanStr(obj.displayName, label, 120);
  const uncertain =
    typeof obj.uncertain === "boolean"
      ? obj.uncertain
      : /^speaker\s+\d+$/i.test(displayName) || displayName === "Speaker not identified";
  return {
    id: cleanStr(obj.id, `spk-${meetingId}-${idx + 1}`, 120),
    label,
    displayName,
    uncertain,
  };
}

function sanitizeMeeting(raw: unknown, idx: number): MeetingRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const title = cleanStr(obj.title, "", 200);
  if (!title) return null;

  const id = cleanStr(obj.id, `imported-mtg-${Date.now()}-${idx}`, 120);
  const date = sanitizeIsoDate(obj.date, new Date().toISOString().slice(0, 10));
  const rawLang = cleanStr(obj.language, "English", 40);
  const language: MeetingLanguage = VALID_LANGUAGES.includes(rawLang as MeetingLanguage)
    ? (rawLang as MeetingLanguage)
    : "English";
  const sourceType =
    obj.sourceType === "audio" || obj.sourceType === "sample"
      ? obj.sourceType
      : "transcript";

  const speakersRaw = Array.isArray(obj.speakers) ? obj.speakers : [];
  const speakers = speakersRaw
    .map((sp, spIdx) => sanitizeSpeaker(sp, spIdx, id))
    .filter((sp): sp is SpeakerEntry => sp !== null);

  const nowIso = new Date().toISOString();

  return {
    id,
    title,
    date,
    language,
    sourceType,
    sourceFileName: cleanStr(obj.sourceFileName, "", 160) || undefined,
    audioDeleted: typeof obj.audioDeleted === "boolean" ? obj.audioDeleted : undefined,
    audioDeletedAt: cleanStr(obj.audioDeletedAt, "", 60) || undefined,
    transcript: cleanStr(obj.transcript, "", 100000),
    speakers,
    summaryLines: cleanStrArray(obj.summaryLines).slice(0, 5),
    discussionPoints: cleanStrArray(obj.discussionPoints),
    decisions: cleanStrArray(obj.decisions),
    announcements: cleanStrArray(obj.announcements),
    followUpRequirements: cleanStrArray(obj.followUpRequirements),
    isSampleDemo: Boolean(obj.isSampleDemo),
    summaryGeneratedAt: cleanStr(obj.summaryGeneratedAt, nowIso, 60),
    createdAt: cleanStr(obj.createdAt, nowIso, 60),
  };
}

function sanitizeTask(raw: unknown, idx: number): MeetingTask | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const description = cleanStr(obj.description, "", 500);
  if (!description) return null;

  const owner = cleanStr(obj.owner, "Not assigned", 120) || "Not assigned";
  const ownerUnclear =
    typeof obj.ownerUnclear === "boolean"
      ? obj.ownerUnclear
      : owner === "Not assigned" || /^speaker\s+\d+$/i.test(owner);
  const deadline = cleanStr(obj.deadline, "Not specified", 120) || "Not specified";
  const deadlineDate = sanitizeIsoDate(obj.deadlineDate, "");
  const deadlineUnclear =
    typeof obj.deadlineUnclear === "boolean"
      ? obj.deadlineUnclear
      : deadline === "Not specified" && !deadlineDate;

  const rawPriority = cleanStr(obj.priority, "Medium", 20);
  const priority: TaskPriority = VALID_PRIORITIES.includes(rawPriority as TaskPriority)
    ? (rawPriority as TaskPriority)
    : "Medium";

  const rawStatus = cleanStr(obj.status, "Pending", 20);
  const status: TaskStatus = VALID_STATUSES.includes(rawStatus as TaskStatus)
    ? (rawStatus as TaskStatus)
    : "Pending";

  const rawConf = cleanStr(obj.confirmationState, "Needs confirmation", 30);
  const confirmationState: TaskConfirmationState = VALID_CONFIRMATIONS.includes(
    rawConf as TaskConfirmationState
  )
    ? (rawConf as TaskConfirmationState)
    : ownerUnclear || deadlineUnclear
      ? "Needs confirmation"
      : "Confirmed";

  return {
    id: cleanStr(obj.id, `imported-task-${Date.now()}-${idx}`, 120),
    meetingId: typeof obj.meetingId === "string" && obj.meetingId.trim() ? obj.meetingId.trim().slice(0, 120) : null,
    meetingTitle: cleanStr(obj.meetingTitle, "Imported meeting", 200),
    description,
    owner,
    ownerSpeakerLabel: cleanStr(obj.ownerSpeakerLabel, "", 120) || undefined,
    ownerUnclear,
    deadline,
    deadlineDate,
    deadlineUnclear,
    priority,
    status,
    confirmationState,
    sourceSentence: cleanStr(obj.sourceSentence, "", 1000),
    addedToManager: obj.addedToManager !== false,
    createdAt: cleanStr(obj.createdAt, new Date().toISOString(), 60),
  };
}

export function buildBackupPayload(
  meetings: MeetingRecord[],
  tasks: MeetingTask[],
  privacy: PrivacyPreferences
): MeetMindBackup {
  return {
    format: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    meetings,
    tasks,
    privacy,
  };
}

export function parseAndValidateBackupJson(rawJson: string): {
  ok: true;
  backup: MeetMindBackup;
} | {
  ok: false;
  error: string;
} {
  if (!rawJson.trim()) {
    return { ok: false, error: "The selected backup file is empty." };
  }
  if (rawJson.length > 10 * 1024 * 1024) {
    return { ok: false, error: "Backup file is too large (maximum 10 MB)." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "Invalid JSON file. Please choose a valid MEETMIND AI backup." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Backup file format is invalid." };
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.meetings) && !Array.isArray(obj.tasks)) {
    return {
      ok: false,
      error: "Backup file must contain a 'meetings' or 'tasks' list.",
    };
  }

  const meetingsRaw = Array.isArray(obj.meetings) ? obj.meetings : [];
  const tasksRaw = Array.isArray(obj.tasks) ? obj.tasks : [];

  const meetings = meetingsRaw
    .map((m, idx) => sanitizeMeeting(m, idx))
    .filter((m): m is MeetingRecord => m !== null);
  const tasks = tasksRaw
    .map((t, idx) => sanitizeTask(t, idx))
    .filter((t): t is MeetingTask => t !== null);

  if (meetingsRaw.length > 0 && meetings.length === 0 && tasks.length === 0) {
    return {
      ok: false,
      error: "No valid meetings or tasks were found inside this backup file.",
    };
  }

  const rawPrivacy =
    obj.privacy && typeof obj.privacy === "object"
      ? (obj.privacy as Record<string, unknown>)
      : {};

  const privacy: PrivacyPreferences = {
    requireConsentBeforeAudio:
      typeof rawPrivacy.requireConsentBeforeAudio === "boolean"
        ? rawPrivacy.requireConsentBeforeAudio
        : DEFAULT_PRIVACY_PREFERENCES.requireConsentBeforeAudio,
    requireTranscriptConfirmation:
      typeof rawPrivacy.requireTranscriptConfirmation === "boolean"
        ? rawPrivacy.requireTranscriptConfirmation
        : DEFAULT_PRIVACY_PREFERENCES.requireTranscriptConfirmation,
    autoDeleteTempAudio: true,
  };

  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT_VERSION,
      exportedAt: cleanStr(obj.exportedAt, new Date().toISOString(), 60),
      meetings,
      tasks,
      privacy,
    },
  };
}
