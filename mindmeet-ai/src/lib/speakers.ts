import type { SpeakerEntry } from "../types.ts";

/**
 * Extracts speaker labels formatted like "Speaker 1:", "Rahul:", or "Speaker not identified:"
 * from a meeting transcript without inventing any speaker names.
 */
export function detectSpeakersFromTranscript(transcript: string): SpeakerEntry[] {
  const lines = transcript.split(/\r?\n/);
  const seen = new Map<string, SpeakerEntry>();

  const speakerPattern = /^([A-Za-z0-9\u0C00-\u0C7F][A-Za-z0-9\u0C00-\u0C7F .'-]{0,36}):\s+.+/;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const match = line.match(speakerPattern);
    if (match) {
      const label = match[1].trim();
      // Ignore obvious timestamps like "10:30" or headings like "Note"
      if (/^\d+$/.test(label)) continue;
      const key = label.toLowerCase();
      if (!seen.has(key)) {
        const isGeneric =
          /^speaker\s+\d+$/i.test(label) ||
          key === "speaker not identified" ||
          key === "unknown speaker" ||
          key === "unknown";
        seen.set(key, {
          id: `spk-${seen.size + 1}-${Date.now().toString(36)}`,
          label,
          displayName: label,
          uncertain: isGeneric,
        });
      }
    }
  }

  if (seen.size === 0 && transcript.trim().length > 0) {
    return [
      {
        id: `spk-unidentified-${Date.now().toString(36)}`,
        label: "Speaker not identified",
        displayName: "Speaker not identified",
        uncertain: true,
      },
    ];
  }

  return Array.from(seen.values());
}

/**
 * Replaces speaker label prefixes in a transcript string when a user renames speakers.
 */
export function applySpeakerNamesToTranscript(
  transcript: string,
  speakers: SpeakerEntry[]
): string {
  const mappings = speakers.filter(
    (s) => s.label && s.displayName.trim() && s.displayName.trim() !== s.label
  );
  if (mappings.length === 0) return transcript;

  return transcript
    .split(/\r?\n/)
    .map((line) => {
      for (const speaker of mappings) {
        const escaped = speaker.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(`^(\\s*)${escaped}(:)`, "i");
        if (re.test(line)) {
          return line.replace(re, `$1${speaker.displayName.trim()}$2`);
        }
      }
      return line;
    })
    .join("\n");
}

export function isTaskOverdue(deadlineDate: string, status: string): boolean {
  if (!deadlineDate || status === "Completed") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadlineDate)) return false;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate()
  ).padStart(2, "0")}`;
  return deadlineDate < todayStr;
}

export function isTaskDueSoon(deadlineDate: string, status: string, days = 7): boolean {
  if (!deadlineDate || status === "Completed") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadlineDate)) return false;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(`${deadlineDate}T00:00:00`);
  const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= days;
}

export function formatReadableDate(isoDate: string): string {
  if (!isoDate) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortMonthDay(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
  });
}

export function getDisplayDeadline(deadline: string, deadlineDate: string): string {
  if (deadline && deadline.trim() && deadline !== "Not specified") {
    return deadline;
  }
  if (deadlineDate) {
    return formatReadableDate(deadlineDate);
  }
  return "Not specified";
}
