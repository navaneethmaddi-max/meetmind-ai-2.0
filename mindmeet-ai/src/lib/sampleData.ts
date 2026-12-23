import type { MeetingRecord, MeetingTask, PrivacyPreferences } from "../types.ts";

export const SAMPLE_MEETING_TITLE = "College Project Exhibition Planning";

export const SAMPLE_TRANSCRIPT = `Speaker 1: Welcome everyone. Today we need to discuss the college project exhibition.

Speaker 2: We should complete the project prototype by December 28.

Speaker 1: Rahul will prepare the presentation slides.

Speaker 3: I will test the application and report any bugs.

Speaker 2: Someone should arrange the project demonstration materials soon.

Speaker 1: We will review everything in our next meeting.`;

export const SAMPLE_TELUGU_ENGLISH_TRANSCRIPT = `Speaker 1: అందరికీ నమస్కారం. Today we are reviewing our college exhibition demo readiness.

Speaker 2: Prototype UI work ను December 28 లోపు complete చేయాలి.

Speaker 1: Rahul presentation slides ని prepare చేస్తారు.

Speaker 3: నేను testing చేసి bugs అన్నీ report చేస్తాను.

Speaker 2: Demonstration materials ఎవరైనా త్వరగా arrange చేయాలి.`;

export const DEFAULT_PRIVACY_PREFERENCES: PrivacyPreferences = {
  requireConsentBeforeAudio: true,
  requireTranscriptConfirmation: true,
  autoDeleteTempAudio: true,
};

export function createSampleDemoData(): {
  meeting: MeetingRecord;
  tasks: MeetingTask[];
} {
  const meetingId = "demo-exhibition-2026";
  const nowIso = new Date().toISOString();
  const meetingDate = "2026-12-22";

  const meeting: MeetingRecord = {
    id: meetingId,
    title: SAMPLE_MEETING_TITLE,
    date: meetingDate,
    language: "English",
    sourceType: "sample",
    transcript: SAMPLE_TRANSCRIPT,
    speakers: [
      { id: "spk-1", label: "Speaker 1", displayName: "Speaker 1", uncertain: true },
      { id: "spk-2", label: "Speaker 2", displayName: "Speaker 2", uncertain: true },
      { id: "spk-3", label: "Speaker 3", displayName: "Speaker 3", uncertain: true },
    ],
    summaryLines: [
      "The team met to plan preparations for the upcoming college project exhibition.",
      "The project prototype is targeted for completion by December 28.",
      "Rahul was assigned to prepare the presentation slides for the exhibition.",
      "Speaker 3 volunteered to test the application and report any bugs found.",
      "Project demonstration materials still need an owner and deadline, and all progress will be reviewed in the next meeting.",
    ],
    discussionPoints: [
      "Planning and coordination for the college project exhibition.",
      "Completing the project prototype by December 28.",
      "Preparation of presentation slides and application testing with bug reporting.",
      "Arranging demonstration materials ahead of the exhibition.",
    ],
    decisions: [
      "Target completion date for the project prototype is December 28.",
      "Rahul will prepare the presentation slides.",
      "Speaker 3 will handle application testing and bug reporting.",
    ],
    announcements: [
      "The team will review all completed work and readiness in the next meeting.",
    ],
    followUpRequirements: [
      "Assign a responsible owner for completing the project prototype.",
      "Identify the real name of Speaker 3.",
      "Assign an owner and set a deadline for arranging the project demonstration materials.",
      "Review all tasks and exhibition readiness in the next meeting.",
    ],
    isSampleDemo: true,
    summaryGeneratedAt: nowIso,
    createdAt: nowIso,
  };

  const tasks: MeetingTask[] = [
    {
      id: "demo-task-1",
      meetingId,
      meetingTitle: SAMPLE_MEETING_TITLE,
      description: "Complete project prototype",
      owner: "Not assigned",
      ownerUnclear: true,
      deadline: "December 28",
      deadlineDate: "2026-12-28",
      deadlineUnclear: false,
      priority: "High",
      status: "Pending",
      confirmationState: "Needs confirmation",
      sourceSentence: "Speaker 2: We should complete the project prototype by December 28.",
      addedToManager: true,
      createdAt: nowIso,
    },
    {
      id: "demo-task-2",
      meetingId,
      meetingTitle: SAMPLE_MEETING_TITLE,
      description: "Prepare presentation slides",
      owner: "Rahul",
      ownerUnclear: false,
      deadline: "Not specified",
      deadlineDate: "",
      deadlineUnclear: true,
      priority: "Medium",
      status: "In Progress",
      confirmationState: "Confirmed",
      sourceSentence: "Speaker 1: Rahul will prepare the presentation slides.",
      addedToManager: true,
      createdAt: nowIso,
    },
    {
      id: "demo-task-3",
      meetingId,
      meetingTitle: SAMPLE_MEETING_TITLE,
      description: "Test application and report bugs",
      owner: "Speaker 3",
      ownerSpeakerLabel: "Speaker 3",
      ownerUnclear: true,
      deadline: "Not specified",
      deadlineDate: "",
      deadlineUnclear: true,
      priority: "Medium",
      status: "Pending",
      confirmationState: "Needs confirmation",
      sourceSentence: "Speaker 3: I will test the application and report any bugs.",
      addedToManager: true,
      createdAt: nowIso,
    },
    {
      id: "demo-task-4",
      meetingId,
      meetingTitle: SAMPLE_MEETING_TITLE,
      description: "Arrange project demonstration materials",
      owner: "Not assigned",
      ownerUnclear: true,
      deadline: "Not specified",
      deadlineDate: "",
      deadlineUnclear: true,
      priority: "Low",
      status: "Pending",
      confirmationState: "Needs confirmation",
      sourceSentence: "Speaker 2: Someone should arrange the project demonstration materials soon.",
      addedToManager: true,
      createdAt: nowIso,
    },
  ];

  return { meeting, tasks };
}
