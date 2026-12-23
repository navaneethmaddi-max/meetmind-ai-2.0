import { useState } from "react";
import {
  Download,
  FileText,
  FileSpreadsheet,
  Pencil,
  Check,
  X,
  Users,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  RotateCcw,
  Plus,
} from "lucide-react";
import type {
  MeetingLanguage,
  MeetingRecord,
  MeetingTask,
  SpeakerEntry,
  TaskPriority,
} from "../types.ts";
import {
  downloadMeetingAsPdf,
  downloadMeetingAsTxt,
  downloadTasksAsCsv,
} from "../lib/exportUtils.ts";
import { findDuplicateTasks } from "../lib/duplicates.ts";
import { formatReadableDate, getDisplayDeadline } from "../lib/speakers.ts";

interface MeetingSummaryViewProps {
  meeting: MeetingRecord | null;
  tasks: MeetingTask[];
  onUpdateMeeting: (updated: MeetingRecord) => void;
  onRenameSpeaker: (meetingId: string, speakerId: string, newName: string) => void;
  onUpdateTask: (updated: MeetingTask) => void;
  onConfirmAllTasks: (meetingId: string) => void;
  onCreateNewMeeting: () => void;
  onOpenTaskManager: () => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

type EditableSectionKey =
  | "summaryLines"
  | "discussionPoints"
  | "decisions"
  | "announcements"
  | "followUpRequirements";

export function MeetingSummaryView({
  meeting,
  tasks,
  onUpdateMeeting,
  onRenameSpeaker,
  onUpdateTask,
  onConfirmAllTasks,
  onCreateNewMeeting,
  onOpenTaskManager,
  onNotify,
}: MeetingSummaryViewProps) {
  const [editingSection, setEditingSection] = useState<EditableSectionKey | null>(null);
  const [sectionDraft, setSectionDraft] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);

  const [editingSpeakerId, setEditingSpeakerId] = useState<string | null>(null);
  const [speakerDraft, setSpeakerDraft] = useState("");

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskDraft, setTaskDraft] = useState<{
    description: string;
    owner: string;
    deadline: string;
    deadlineDate: string;
    priority: TaskPriority;
  } | null>(null);

  const [editingMeta, setEditingMeta] = useState(false);
  const [metaDraft, setMetaDraft] = useState<{
    title: string;
    date: string;
    language: MeetingLanguage;
  } | null>(null);

  if (!meeting) {
    return (
      <div className="rounded-2xl bg-white border border-[#E4DEF2] px-6 py-16 text-center max-w-2xl mx-auto space-y-4">
        <FileText className="h-10 w-10 mx-auto text-[#B4A9D6]" />
        <div className="space-y-1.5">
          <h1 className="text-[22px] font-bold text-[#1E1B2E]">No Meeting Selected</h1>
          <p className="text-[14.5px] text-[#6E6787]">
            Choose a saved meeting from Meeting History or process a new transcript to view its
            five-line summary and extracted tasks.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNewMeeting}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[14px] font-semibold transition-colors"
        >
          <Plus className="h-4 w-4" />
          Create New Meeting
        </button>
      </div>
    );
  }

  const meetingTasks = tasks.filter((t) => t.meetingId === meeting.id);
  const duplicateMap = findDuplicateTasks(tasks);
  const suggestedPendingCount = meetingTasks.filter(
    (t) => t.confirmationState === "Needs confirmation"
  ).length;

  const startEditingMeta = () => {
    setMetaDraft({
      title: meeting.title,
      date: meeting.date,
      language: meeting.language,
    });
    setEditingMeta(true);
  };

  const saveMetaEdit = () => {
    if (!metaDraft || !metaDraft.title.trim()) {
      onNotify("error", "Meeting title cannot be empty.");
      return;
    }
    onUpdateMeeting({
      ...meeting,
      title: metaDraft.title.trim(),
      date: metaDraft.date || meeting.date,
      language: metaDraft.language,
    });
    setEditingMeta(false);
    setMetaDraft(null);
    onNotify("success", "Meeting details updated.");
  };

  const startEditingSection = (key: EditableSectionKey) => {
    setEditingSection(key);
    setSectionDraft(meeting[key].join("\n"));
  };

  const saveEditingSection = () => {
    if (!editingSection) return;
    const lines = sectionDraft
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-•*\d.)\s]+/, "").trim())
      .filter((line) => line.length > 0);
    onUpdateMeeting({
      ...meeting,
      [editingSection]: editingSection === "summaryLines" ? lines.slice(0, 5) : lines,
    });
    setEditingSection(null);
    onNotify("success", "Summary section updated.");
  };

  const startEditingSpeaker = (sp: SpeakerEntry) => {
    setEditingSpeakerId(sp.id);
    setSpeakerDraft(sp.displayName);
  };

  const saveSpeakerName = (sp: SpeakerEntry) => {
    const trimmed = speakerDraft.trim() || sp.label;
    onRenameSpeaker(meeting.id, sp.id, trimmed);
    setEditingSpeakerId(null);
    onNotify("success", `Updated ${sp.label} to "${trimmed}".`);
  };

  const startEditingTask = (task: MeetingTask) => {
    setEditingTaskId(task.id);
    setTaskDraft({
      description: task.description,
      owner: task.owner === "Not assigned" ? "" : task.owner,
      deadline: task.deadline === "Not specified" ? "" : task.deadline,
      deadlineDate: task.deadlineDate,
      priority: task.priority,
    });
  };

  const saveTaskEdit = (task: MeetingTask) => {
    if (!taskDraft || !taskDraft.description.trim()) {
      onNotify("error", "Task description cannot be empty.");
      return;
    }
    const finalOwner = taskDraft.owner.trim() || "Not assigned";
    const ownerUnclear =
      finalOwner === "Not assigned" || /^speaker\s+\d+$/i.test(finalOwner);
    const finalDeadline =
      taskDraft.deadline.trim() ||
      (taskDraft.deadlineDate ? formatReadableDate(taskDraft.deadlineDate) : "Not specified");
    const deadlineUnclear = finalDeadline === "Not specified" && !taskDraft.deadlineDate;

    onUpdateTask({
      ...task,
      description: taskDraft.description.trim(),
      owner: finalOwner,
      ownerUnclear,
      deadline: finalDeadline,
      deadlineDate: taskDraft.deadlineDate,
      deadlineUnclear,
      priority: taskDraft.priority,
      confirmationState: ownerUnclear || deadlineUnclear ? "Needs confirmation" : "Confirmed",
    });
    setEditingTaskId(null);
    setTaskDraft(null);
    onNotify("success", "Task updated.");
  };

  const renderSummaryCard = (
    key: EditableSectionKey,
    title: string,
    emptyText: string,
    numbered = false,
    colSpan = ""
  ) => {
    const items = meeting[key];
    const isEditing = editingSection === key;

    return (
      <section
        className={`rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-4 ${colSpan}`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-[#1E1B2E]">{title}</h2>
          {!isEditing ? (
            <button
              type="button"
              onClick={() => startEditingSection(key)}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#6344E6] hover:text-[#4529B8]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={saveEditingSection}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#6344E6] text-white text-[12.5px] font-medium"
              >
                <Check className="h-3.5 w-3.5" />
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingSection(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F2EFFA] text-[#524B6B] text-[12.5px] font-medium"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            </div>
          )}
        </div>

        {isEditing ? (
          <div className="space-y-1.5">
            <p className="text-[12px] text-[#6E6787]">
              Enter one point per line{key === "summaryLines" ? " (maximum 5 lines)." : "."}
            </p>
            <textarea
              rows={Math.max(4, items.length + 1)}
              value={sectionDraft}
              onChange={(e) => setSectionDraft(e.target.value)}
              className="w-full rounded-xl border border-[#DDD6EE] bg-[#FCFBFF] px-3.5 py-2.5 text-[14px] leading-relaxed text-[#1E1B2E] focus:bg-white focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15"
            />
          </div>
        ) : items.length === 0 ? (
          <p className="text-[14px] text-[#6E6787]">{emptyText}</p>
        ) : numbered ? (
          <ol className="space-y-2.5">
            {items.map((line, idx) => (
              <li key={idx} className="flex items-start gap-3 text-[14.5px] leading-relaxed text-[#2D2842]">
                <span className="font-[family-name:var(--font-mono)] text-[12.5px] font-medium text-[#6344E6] mt-0.5 shrink-0 font-tabular">
                  {idx + 1}.
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
        ) : (
          <ul className="space-y-2">
            {items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-[#2D2842]">
                <span aria-hidden="true" className="text-[#8C79DF] mt-1 shrink-0">
                  •
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {editingMeta && metaDraft ? (
            <div className="flex-1 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={metaDraft.title}
                  onChange={(e) => setMetaDraft({ ...metaDraft, title: e.target.value })}
                  placeholder="Meeting title"
                  aria-label="Meeting title"
                  className="sm:col-span-1 rounded-xl border border-[#DDD6EE] px-3 py-2 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                />
                <input
                  type="date"
                  value={metaDraft.date}
                  onChange={(e) => setMetaDraft({ ...metaDraft, date: e.target.value })}
                  aria-label="Meeting date"
                  className="rounded-xl border border-[#DDD6EE] px-3 py-2 text-[14px] font-tabular text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                />
                <select
                  value={metaDraft.language}
                  onChange={(e) =>
                    setMetaDraft({
                      ...metaDraft,
                      language: e.target.value as MeetingLanguage,
                    })
                  }
                  aria-label="Meeting language"
                  className="rounded-xl border border-[#DDD6EE] px-3 py-2 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                >
                  <option value="English">English</option>
                  <option value="Telugu">Telugu</option>
                  <option value="Mixed Telugu and English">Mixed Telugu and English</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={saveMetaEdit}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#6344E6] text-white text-[13px] font-medium"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMeta(false);
                    setMetaDraft(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#F2EFFA] text-[#524B6B] text-[13px] font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-[#6E6787]">
                <span className="font-tabular">{formatReadableDate(meeting.date)}</span>
                <span aria-hidden="true">·</span>
                <span>{meeting.language}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {meeting.isSampleDemo
                    ? "Sample demonstration data (not a live AI request)"
                    : meeting.sourceType === "audio"
                      ? "Transcribed from audio"
                      : "Analyzed from transcript"}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={startEditingMeta}
                  className="inline-flex items-center gap-1 font-medium text-[#6344E6] hover:text-[#4529B8]"
                >
                  <Pencil className="h-3 w-3" />
                  Edit details
                </button>
              </div>
              <h1 className="text-[26px] font-bold tracking-tight text-[#1E1B2E] leading-tight">
                {meeting.title}
              </h1>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                downloadMeetingAsTxt(meeting, meetingTasks);
                onNotify("success", "Downloaded meeting summary as TXT.");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6EE] bg-white hover:bg-[#FAF9FD] text-[13px] font-medium text-[#1E1B2E] transition-colors whitespace-nowrap"
            >
              <FileText className="h-4 w-4 text-[#6344E6]" />
              Export TXT
            </button>
            <button
              type="button"
              onClick={() => {
                downloadMeetingAsPdf(meeting, meetingTasks);
                onNotify("success", "Downloaded meeting summary as PDF.");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6EE] bg-white hover:bg-[#FAF9FD] text-[13px] font-medium text-[#1E1B2E] transition-colors whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[#6344E6]" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() => {
                downloadTasksAsCsv(
                  meetingTasks.filter((t) => t.confirmationState !== "Rejected"),
                  `${meeting.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "meeting"}-tasks.csv`
                );
                onNotify("success", "Exported extracted tasks as CSV.");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFEAFF] hover:bg-[#E3DAFF] text-[13px] font-medium text-[#4529B8] transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Speakers row */}
        <div className="mt-5 pt-5 border-t border-[#EFEBF7] space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[#524B6B]">
            <Users className="h-4 w-4 text-[#6344E6]" />
            <span>Identified Speakers (click edit to assign real names)</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {meeting.speakers.length === 0 ? (
              <span className="text-[13.5px] text-[#6E6787]">Speaker not identified</span>
            ) : (
              meeting.speakers.map((sp) => (
                <div
                  key={sp.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E4DEF2] bg-[#FAF9FD] px-3 py-1.5 text-[13px]"
                >
                  {editingSpeakerId === sp.id ? (
                    <>
                      <input
                        type="text"
                        value={speakerDraft}
                        onChange={(e) => setSpeakerDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveSpeakerName(sp);
                          if (e.key === "Escape") setEditingSpeakerId(null);
                        }}
                        autoFocus
                        className="w-36 rounded border border-[#CFC4EB] bg-white px-2 py-0.5 text-[13px] text-[#1E1B2E] focus:outline-none focus:border-[#6344E6]"
                      />
                      <button
                        type="button"
                        onClick={() => saveSpeakerName(sp)}
                        aria-label="Save speaker name"
                        className="text-[#16A34A] hover:text-[#15803D]"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSpeakerId(null)}
                        aria-label="Cancel speaker edit"
                        className="text-[#6E6787] hover:text-[#1E1B2E]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="font-medium text-[#1E1B2E]">{sp.displayName}</span>
                      {sp.displayName !== sp.label && (
                        <span className="text-[12px] text-[#6E6787]">({sp.label})</span>
                      )}
                      {sp.uncertain && (
                        <span className="text-[11.5px] text-[#B45309]">· Unidentified</span>
                      )}
                      <button
                        type="button"
                        onClick={() => startEditingSpeaker(sp)}
                        aria-label={`Edit name for ${sp.label}`}
                        className="text-[#6E6787] hover:text-[#6344E6] transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {renderSummaryCard(
          "summaryLines",
          "A. Five-Line Meeting Summary",
          "No summary lines were generated.",
          true,
          "lg:col-span-2"
        )}
        {renderSummaryCard(
          "discussionPoints",
          "B. Important Discussion Points",
          "No discussion points recorded."
        )}
        {renderSummaryCard(
          "decisions",
          "C. Final Decisions Made",
          "No final decisions were explicitly recorded in this transcript."
        )}
        {renderSummaryCard(
          "announcements",
          "D. Important Announcements",
          "No announcements were mentioned in this transcript."
        )}
        {renderSummaryCard(
          "followUpRequirements",
          "E. Follow-Up Requirements",
          "No follow-up requirements recorded."
        )}
      </div>

      {/* Smart Task Extraction Review */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E4DEF2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-[18px] font-semibold text-[#1E1B2E]">
              Extracted Action Items
            </h2>
            <p className="text-[13px] text-[#6E6787]">
              Review every suggested task against its supporting sentence. Uncertain owners or
              deadlines are never guessed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {suggestedPendingCount > 0 && (
              <button
                type="button"
                onClick={() => onConfirmAllTasks(meeting.id)}
                className="px-3.5 py-2 rounded-xl border border-[#DDD6EE] bg-white hover:bg-[#FAF9FD] text-[13px] font-medium text-[#4529B8] transition-colors whitespace-nowrap"
              >
                Confirm All ({suggestedPendingCount})
              </button>
            )}
            <button
              type="button"
              onClick={onOpenTaskManager}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[13px] font-semibold transition-colors whitespace-nowrap"
            >
              Open Task Manager
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {meetingTasks.length === 0 ? (
          <div className="px-6 py-10 text-center text-[14px] text-[#6E6787]">
            No action items were extracted from this meeting transcript.
          </div>
        ) : (
          <div className="divide-y divide-[#EFEBF7]">
            {meetingTasks.map((task) => {
              const isEditing = editingTaskId === task.id && taskDraft;
              const isRejected = task.confirmationState === "Rejected";

              return (
                <div
                  key={task.id}
                  className={`p-6 space-y-3 ${isRejected ? "bg-[#FAF9FD] opacity-70" : "bg-white"}`}
                >
                  {isEditing ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2 space-y-1">
                          <label className="text-[12.5px] font-medium text-[#524B6B]">
                            Task description
                          </label>
                          <input
                            type="text"
                            value={taskDraft.description}
                            onChange={(e) =>
                              setTaskDraft({ ...taskDraft, description: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#DDD6EE] px-3 py-2 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[12.5px] font-medium text-[#524B6B]">
                            Responsible person (blank = Not assigned)
                          </label>
                          <input
                            type="text"
                            value={taskDraft.owner}
                            onChange={(e) =>
                              setTaskDraft({ ...taskDraft, owner: e.target.value })
                            }
                            placeholder="e.g. Rahul"
                            className="w-full rounded-lg border border-[#DDD6EE] px-3 py-2 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[12.5px] font-medium text-[#524B6B]">
                            Priority
                          </label>
                          <select
                            value={taskDraft.priority}
                            onChange={(e) =>
                              setTaskDraft({
                                ...taskDraft,
                                priority: e.target.value as TaskPriority,
                              })
                            }
                            className="w-full rounded-lg border border-[#DDD6EE] px-3 py-2 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[12.5px] font-medium text-[#524B6B]">
                            Deadline text (e.g. December 28)
                          </label>
                          <input
                            type="text"
                            value={taskDraft.deadline}
                            onChange={(e) =>
                              setTaskDraft({ ...taskDraft, deadline: e.target.value })
                            }
                            placeholder="Not specified"
                            className="w-full rounded-lg border border-[#DDD6EE] px-3 py-2 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[12.5px] font-medium text-[#524B6B]">
                            Calendar deadline date (optional)
                          </label>
                          <input
                            type="date"
                            value={taskDraft.deadlineDate}
                            onChange={(e) =>
                              setTaskDraft({ ...taskDraft, deadlineDate: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#DDD6EE] px-3 py-2 text-[14px] font-tabular text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => saveTaskEdit(task)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6344E6] text-white text-[13px] font-medium"
                        >
                          <Check className="h-4 w-4" />
                          Save Changes
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTaskId(null);
                            setTaskDraft(null);
                          }}
                          className="px-4 py-2 rounded-lg bg-[#F2EFFA] text-[#524B6B] text-[13px] font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <p
                            className={`text-[15.5px] font-semibold text-[#1E1B2E] ${
                              isRejected ? "line-through" : ""
                            }`}
                          >
                            Task: {task.description}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
                            <span
                              className={
                                task.ownerUnclear
                                  ? "text-[#B45309] font-medium"
                                  : "text-[#524B6B]"
                              }
                            >
                              Owner: {task.owner || "Not assigned"}
                            </span>
                            <span aria-hidden="true" className="text-[#C8BFE0]">
                              ·
                            </span>
                            <span
                              className={
                                task.deadlineUnclear
                                  ? "text-[#6E6787]"
                                  : "text-[#524B6B] font-tabular"
                              }
                            >
                              Deadline: {getDisplayDeadline(task.deadline, task.deadlineDate)}
                            </span>
                            <span aria-hidden="true" className="text-[#C8BFE0]">
                              ·
                            </span>
                            <span className="text-[#524B6B]">{task.priority} priority</span>
                            <span aria-hidden="true" className="text-[#C8BFE0]">
                              ·
                            </span>
                            {task.confirmationState === "Confirmed" ? (
                              <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Confirmed
                              </span>
                            ) : task.confirmationState === "Rejected" ? (
                              <span className="text-[#6E6787] font-medium">Rejected</span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#B45309] font-medium">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Needs confirmation
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isRejected ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateTask({
                                  ...task,
                                  confirmationState: "Needs confirmation",
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD6EE] text-[12.5px] font-medium text-[#524B6B] hover:bg-[#FAF9FD]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Restore
                            </button>
                          ) : (
                            <>
                              {task.confirmationState !== "Confirmed" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateTask({
                                      ...task,
                                      confirmationState: "Confirmed",
                                    });
                                    onNotify("success", "Task confirmed.");
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFEAFF] hover:bg-[#E3DAFF] text-[12.5px] font-medium text-[#4529B8] transition-colors"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Confirm
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => startEditingTask(task)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD6EE] hover:bg-[#FAF9FD] text-[12.5px] font-medium text-[#524B6B] transition-colors"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateTask({
                                    ...task,
                                    confirmationState: "Rejected",
                                  });
                                  onNotify("info", "Suggested task marked as rejected.");
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E4DEF2] hover:bg-[#FEF2F2] hover:border-[#FECACA] text-[12.5px] font-medium text-[#6E6787] hover:text-[#B91C1C] transition-colors"
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {(() => {
                        const dup = duplicateMap.get(task.id);
                        if (!dup || isRejected) return null;
                        return (
                          <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2 text-[12.5px] text-[#92400E] flex items-start gap-2">
                            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
                            <span>
                              <strong>{dup.isExact ? "Duplicate task detected:" : "Similar task detected:"}</strong>{" "}
                              “{dup.matchedDescription}” ({dup.matchedMeetingTitle}). You can reject this item if it is already tracked.
                            </span>
                          </div>
                        );
                      })()}

                      {task.sourceSentence && (
                        <div className="rounded-lg bg-[#FAF8FF] border border-[#EBE5F7] px-3.5 py-2.5 text-[13px] text-[#524B6B]">
                          <span className="font-medium text-[#4529B8]">Supporting sentence: </span>
                          <span>“{task.sourceSentence}”</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Expandable Confirmed Transcript */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTranscript((prev) => !prev)}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9FD] transition-colors"
        >
          <span className="text-[15px] font-semibold text-[#1E1B2E]">
            Confirmed Transcript
          </span>
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6344E6]">
            {showTranscript ? "Hide" : "View"}
            {showTranscript ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>
        {showTranscript && (
          <div className="px-6 pb-6 border-t border-[#EFEBF7] pt-4">
            <pre className="whitespace-pre-wrap font-[family-name:var(--font-sans)] text-[14px] leading-relaxed text-[#2D2842]">
              {meeting.transcript}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
