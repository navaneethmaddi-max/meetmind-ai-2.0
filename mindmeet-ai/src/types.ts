export type MeetingLanguage = "English" | "Telugu" | "Mixed Telugu and English";

export type TaskStatus = "Pending" | "In Progress" | "Completed";

export type TaskPriority = "High" | "Medium" | "Low";

export type TaskConfirmationState = "Needs confirmation" | "Confirmed" | "Rejected";

export type NavSection =
  | "dashboard"
  | "new-meeting"
  | "history"
  | "summary"
  | "tasks"
  | "privacy";

export interface SpeakerEntry {
  id: string;
  label: string;
  displayName: string;
  uncertain: boolean;
}

export interface MeetingTask {
  id: string;
  meetingId: string | null;
  meetingTitle: string;
  description: string;
  owner: string;
  ownerSpeakerLabel?: string;
  ownerUnclear: boolean;
  deadline: string;
  deadlineDate: string; // YYYY-MM-DD when known, otherwise ""
  deadlineUnclear: boolean;
  priority: TaskPriority;
  status: TaskStatus;
  confirmationState: TaskConfirmationState;
  sourceSentence: string;
  addedToManager: boolean;
  createdAt: string;
}

export interface MeetingRecord {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  language: MeetingLanguage;
  sourceType: "audio" | "transcript" | "sample";
  sourceFileName?: string;
  audioDeleted?: boolean;
  audioDeletedAt?: string;
  transcript: string;
  speakers: SpeakerEntry[];
  summaryLines: string[];
  discussionPoints: string[];
  decisions: string[];
  announcements: string[];
  followUpRequirements: string[];
  isSampleDemo: boolean;
  summaryGeneratedAt: string;
  createdAt: string;
}

export interface AudioDeletionEntry {
  id: string;
  fileName: string;
  deletedAt: string;
  note: string;
}

export interface PrivacyPreferences {
  requireConsentBeforeAudio: boolean;
  requireTranscriptConfirmation: boolean;
  autoDeleteTempAudio: boolean;
}

export interface AppToast {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}
