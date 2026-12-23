import test from "node:test";
import assert from "node:assert/strict";
import {
  applySpeakerNamesToTranscript,
  detectSpeakersFromTranscript,
  isTaskDueSoon,
  isTaskOverdue,
} from "../src/lib/speakers.ts";
import { findDuplicateTasks } from "../src/lib/duplicates.ts";
import {
  buildBackupPayload,
  parseAndValidateBackupJson,
} from "../src/lib/backup.ts";
import {
  buildMeetingSummaryText,
  buildTasksCsvContent,
  csvCell,
} from "../src/lib/exportUtils.ts";
import {
  createSampleDemoData,
  DEFAULT_PRIVACY_PREFERENCES,
  SAMPLE_TELUGU_ENGLISH_TRANSCRIPT,
  SAMPLE_TRANSCRIPT,
} from "../src/lib/sampleData.ts";
import type { MeetingTask } from "../src/types.ts";

test("detects speakers from sample English transcript without inventing names", () => {
  const speakers = detectSpeakersFromTranscript(SAMPLE_TRANSCRIPT);
  assert.equal(speakers.length, 3);
  assert.deepEqual(
    speakers.map((s) => s.label),
    ["Speaker 1", "Speaker 2", "Speaker 3"]
  );
  assert.ok(speakers.every((s) => s.uncertain === true));
});

test("detects speakers from mixed Telugu and English transcript", () => {
  const speakers = detectSpeakersFromTranscript(SAMPLE_TELUGU_ENGLISH_TRANSCRIPT);
  assert.equal(speakers.length, 3);
  assert.equal(speakers[0].label, "Speaker 1");
});

test("falls back to 'Speaker not identified' when transcript lacks speaker labels", () => {
  const speakers = detectSpeakersFromTranscript("We need to finish the slides by Friday.");
  assert.equal(speakers.length, 1);
  assert.equal(speakers[0].label, "Speaker not identified");
  assert.equal(speakers[0].uncertain, true);
});

test("applies manual speaker renaming across transcript lines", () => {
  const updated = applySpeakerNamesToTranscript(SAMPLE_TRANSCRIPT, [
    { id: "1", label: "Speaker 3", displayName: "Ananya", uncertain: false },
  ]);
  assert.ok(updated.includes("Ananya: I will test the application and report any bugs."));
  assert.ok(!updated.includes("Speaker 3: I will test"));
});

test("detects exact and similar duplicate tasks while ignoring rejected ones", () => {
  const base: MeetingTask = {
    id: "t1",
    meetingId: "m1",
    meetingTitle: "Meeting A",
    description: "Prepare presentation slides for exhibition",
    owner: "Rahul",
    ownerUnclear: false,
    deadline: "Not specified",
    deadlineDate: "",
    deadlineUnclear: true,
    priority: "Medium",
    status: "Pending",
    confirmationState: "Confirmed",
    sourceSentence: "",
    addedToManager: true,
    createdAt: "2026-12-22T00:00:00.000Z",
  };
  const similar: MeetingTask = {
    ...base,
    id: "t2",
    description: "Prepare the presentation slides for exhibition",
  };
  const rejected: MeetingTask = {
    ...base,
    id: "t3",
    description: "Prepare presentation slides for exhibition",
    confirmationState: "Rejected",
  };
  const unrelated: MeetingTask = {
    ...base,
    id: "t4",
    description: "Buy snacks and water bottles",
  };

  const duplicates = findDuplicateTasks([base, similar, rejected, unrelated]);
  assert.ok(duplicates.has("t1"));
  assert.ok(duplicates.has("t2"));
  assert.ok(!duplicates.has("t3"));
  assert.ok(!duplicates.has("t4"));
});

test("overdue and upcoming deadline helpers work accurately", () => {
  assert.equal(isTaskOverdue("2020-01-01", "Pending"), true);
  assert.equal(isTaskOverdue("2020-01-01", "Completed"), false);
  assert.equal(isTaskOverdue("", "Pending"), false);

  const soon = new Date();
  soon.setDate(soon.getDate() + 3);
  const soonIso = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, "0")}-${String(
    soon.getDate()
  ).padStart(2, "0")}`;
  assert.equal(isTaskDueSoon(soonIso, "Pending", 7), true);
  assert.equal(isTaskDueSoon(soonIso, "Completed", 7), false);
});

test("sample demo data preserves unassigned owners and unspecified deadlines honestly", () => {
  const { meeting, tasks } = createSampleDemoData();
  assert.equal(meeting.isSampleDemo, true);
  assert.equal(meeting.summaryLines.length, 5);
  assert.equal(tasks.length, 4);

  const prototypeTask = tasks.find((t) => t.description.includes("prototype"));
  const slidesTask = tasks.find((t) => t.description.includes("presentation slides"));
  const testTask = tasks.find((t) => t.description.includes("Test application"));
  const materialsTask = tasks.find((t) => t.description.includes("demonstration materials"));

  assert.equal(prototypeTask?.owner, "Not assigned");
  assert.equal(prototypeTask?.deadline, "December 28");
  assert.equal(slidesTask?.owner, "Rahul");
  assert.equal(slidesTask?.deadline, "Not specified");
  assert.equal(testTask?.owner, "Speaker 3");
  assert.equal(testTask?.ownerUnclear, true);
  assert.equal(materialsTask?.owner, "Not assigned");
  assert.equal(materialsTask?.deadline, "Not specified");
});

test("CSV export neutralizes formula injection and preserves Telugu text", () => {
  assert.equal(csvCell("=SUM(A1:A2)"), `"'=SUM(A1:A2)"`);
  assert.equal(csvCell("+cmd"), `"'+cmd"`);

  const { tasks } = createSampleDemoData();
  const teluguTask: MeetingTask = {
    ...tasks[0],
    id: "te-1",
    description: "ప్రోటోటైప్ పని పూర్తి చేయాలి",
    owner: "=HYPERLINK(\"bad\")",
  };
  const csv = buildTasksCsvContent([teluguTask]);
  assert.ok(csv.includes("ప్రోటోటైప్ పని పూర్తి చేయాలి"));
  assert.ok(csv.includes(`"'=HYPERLINK(""bad"")"`));
});

test("TXT summary export clearly marks sample demonstration data", () => {
  const { meeting, tasks } = createSampleDemoData();
  const txt = buildMeetingSummaryText(meeting, tasks);
  assert.ok(txt.includes("Sample demonstration data"));
  assert.ok(txt.includes("FIVE-LINE SUMMARY"));
  assert.ok(txt.includes("Rahul"));
});

test("JSON backup export and import validator round-trip cleanly and reject invalid input", () => {
  const { meeting, tasks } = createSampleDemoData();
  const payload = buildBackupPayload([meeting], tasks, DEFAULT_PRIVACY_PREFERENCES);
  const validResult = parseAndValidateBackupJson(JSON.stringify(payload));
  assert.equal(validResult.ok, true);
  if (validResult.ok) {
    assert.equal(validResult.backup.meetings.length, 1);
    assert.equal(validResult.backup.tasks.length, 4);
  }

  const badJson = parseAndValidateBackupJson("{not-json");
  assert.equal(badJson.ok, false);

  const missingLists = parseAndValidateBackupJson(JSON.stringify({ hello: "world" }));
  assert.equal(missingLists.ok, false);
});
