import type {
  AudioDeletionEntry,
  MeetingRecord,
  MeetingTask,
  PrivacyPreferences,
} from "../types.ts";
import { createSampleDemoData, DEFAULT_PRIVACY_PREFERENCES } from "./sampleData.ts";

const STORAGE_KEYS = {
  meetings: "meetmind_ai_meetings_v1",
  tasks: "meetmind_ai_tasks_v1",
  privacy: "meetmind_ai_privacy_v1",
  audioLog: "meetmind_ai_audio_deletions_v1",
  initialized: "meetmind_ai_initialized_v1",
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadInitialAppState(): {
  meetings: MeetingRecord[];
  tasks: MeetingTask[];
  privacy: PrivacyPreferences;
  audioLog: AudioDeletionEntry[];
} {
  const hasInitialized = window.localStorage.getItem(STORAGE_KEYS.initialized) === "true";
  if (!hasInitialized) {
    const demo = createSampleDemoData();
    safeWriteJson(STORAGE_KEYS.meetings, [demo.meeting]);
    safeWriteJson(STORAGE_KEYS.tasks, demo.tasks);
    safeWriteJson(STORAGE_KEYS.privacy, DEFAULT_PRIVACY_PREFERENCES);
    safeWriteJson(STORAGE_KEYS.audioLog, []);
    try {
      window.localStorage.setItem(STORAGE_KEYS.initialized, "true");
    } catch {
      // ignore
    }
    return {
      meetings: [demo.meeting],
      tasks: demo.tasks,
      privacy: DEFAULT_PRIVACY_PREFERENCES,
      audioLog: [],
    };
  }

  return {
    meetings: safeReadJson<MeetingRecord[]>(STORAGE_KEYS.meetings, []),
    tasks: safeReadJson<MeetingTask[]>(STORAGE_KEYS.tasks, []),
    privacy: {
      ...DEFAULT_PRIVACY_PREFERENCES,
      ...safeReadJson<Partial<PrivacyPreferences>>(STORAGE_KEYS.privacy, {}),
    },
    audioLog: safeReadJson<AudioDeletionEntry[]>(STORAGE_KEYS.audioLog, []),
  };
}

export function saveMeetings(meetings: MeetingRecord[]): void {
  safeWriteJson(STORAGE_KEYS.meetings, meetings);
}

export function saveTasks(tasks: MeetingTask[]): void {
  safeWriteJson(STORAGE_KEYS.tasks, tasks);
}

export function savePrivacyPreferences(privacy: PrivacyPreferences): void {
  safeWriteJson(STORAGE_KEYS.privacy, privacy);
}

export function saveAudioLog(log: AudioDeletionEntry[]): void {
  safeWriteJson(STORAGE_KEYS.audioLog, log.slice(0, 50));
}

export function clearAllMeetingRecords(): void {
  safeWriteJson(STORAGE_KEYS.meetings, []);
  safeWriteJson(STORAGE_KEYS.tasks, []);
}

export function resetToSampleDemo(): {
  meetings: MeetingRecord[];
  tasks: MeetingTask[];
} {
  const demo = createSampleDemoData();
  safeWriteJson(STORAGE_KEYS.meetings, [demo.meeting]);
  safeWriteJson(STORAGE_KEYS.tasks, demo.tasks);
  try {
    window.localStorage.setItem(STORAGE_KEYS.initialized, "true");
  } catch {
    // ignore
  }
  return {
    meetings: [demo.meeting],
    tasks: demo.tasks,
  };
}
