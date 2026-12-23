import { useMemo, useRef, useState } from "react";
import {
  Search,
  ArrowRight,
  Trash2,
  Download,
  FileText,
  Plus,
  Pencil,
  Upload,
  Check,
  X,
} from "lucide-react";
import type {
  MeetingLanguage,
  MeetingRecord,
  MeetingTask,
  PrivacyPreferences,
} from "../types.ts";
import {
  downloadBackupAsJson,
  downloadMeetingAsPdf,
  downloadMeetingAsTxt,
} from "../lib/exportUtils.ts";
import { parseAndValidateBackupJson } from "../lib/backup.ts";
import { formatReadableDate } from "../lib/speakers.ts";

interface MeetingHistoryViewProps {
  meetings: MeetingRecord[];
  tasks: MeetingTask[];
  privacy: PrivacyPreferences;
  onOpenMeeting: (meetingId: string) => void;
  onUpdateMeeting: (updated: MeetingRecord) => void;
  onDeleteMeeting: (meetingId: string) => void;
  onImportBackup: (
    meetings: MeetingRecord[],
    tasks: MeetingTask[],
    privacy: PrivacyPreferences,
    mode: "merge" | "replace"
  ) => void;
  onCreateNewMeeting: () => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

export function MeetingHistoryView({
  meetings,
  tasks,
  privacy,
  onOpenMeeting,
  onUpdateMeeting,
  onDeleteMeeting,
  onImportBackup,
  onCreateNewMeeting,
  onNotify,
}: MeetingHistoryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [importError, setImportError] = useState<string | null>(null);

  const [editingMeeting, setEditingMeeting] = useState<MeetingRecord | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editLanguage, setEditLanguage] = useState<MeetingLanguage>("English");

  const sortedMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...meetings]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((m) => {
        if (dateFrom && m.date < dateFrom) return false;
        if (dateTo && m.date > dateTo) return false;
        if (!q) return true;
        const text = `${m.title} ${m.language} ${m.summaryLines.join(" ")} ${m.transcript}`.toLowerCase();
        return text.includes(q);
      });
  }, [meetings, searchQuery, dateFrom, dateTo]);

  const hasActiveFilters = Boolean(searchQuery || dateFrom || dateTo);

  const startEditMeeting = (meeting: MeetingRecord) => {
    setEditingMeeting(meeting);
    setEditTitle(meeting.title);
    setEditDate(meeting.date);
    setEditLanguage(meeting.language);
  };

  const saveEditMeeting = () => {
    if (!editingMeeting) return;
    if (!editTitle.trim()) {
      onNotify("error", "Meeting title cannot be empty.");
      return;
    }
    onUpdateMeeting({
      ...editingMeeting,
      title: editTitle.trim(),
      date: editDate || editingMeeting.date,
      language: editLanguage,
    });
    setEditingMeeting(null);
    onNotify("success", "Meeting details updated.");
  };

  const handleImportFile = async (file: File | null) => {
    setImportError(null);
    if (!file) return;
    try {
      const text = await file.text();
      const validation = parseAndValidateBackupJson(text);
      if (!validation.ok) {
        setImportError(validation.error);
        onNotify("error", validation.error);
        return;
      }
      onImportBackup(
        validation.backup.meetings,
        validation.backup.tasks,
        validation.backup.privacy,
        importMode
      );
      onNotify(
        "success",
        `Imported ${validation.backup.meetings.length} meeting${
          validation.backup.meetings.length === 1 ? "" : "s"
        } and ${validation.backup.tasks.length} task${
          validation.backup.tasks.length === 1 ? "" : "s"
        } (${importMode}).`
      );
    } catch {
      const msg = "Could not read the selected JSON backup file.";
      setImportError(msg);
      onNotify("error", msg);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[26px] font-bold tracking-tight text-[#1E1B2E]">
            Meeting History
          </h1>
          <p className="text-[14.5px] text-[#524B6B]">
            Search, filter by date, edit, export, or restore saved meeting backups stored locally in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              downloadBackupAsJson(meetings, tasks, privacy);
              onNotify("success", "Downloaded full JSON backup.");
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DDD6EE] bg-white hover:bg-[#FAF9FD] text-[13.5px] font-medium text-[#1E1B2E] transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-[#6344E6]" />
            Export JSON Backup
          </button>
          <button
            type="button"
            onClick={onCreateNewMeeting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Meeting
          </button>
        </div>
      </div>

      {/* Filters & JSON Import Bar */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6 space-y-1">
            <label className="block text-[12px] font-medium text-[#524B6B]">
              Search by title or keyword
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-[#8C83A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved meetings..."
                aria-label="Search meeting history"
                className="w-full rounded-xl border border-[#DDD6EE] bg-white pl-10 pr-3.5 py-2 text-[13.5px] text-[#1E1B2E] placeholder:text-[#9C94B5] focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15"
              />
            </div>
          </div>

          <div className="md:col-span-3 space-y-1">
            <label
              htmlFor="history-date-from"
              className="block text-[12px] font-medium text-[#524B6B]"
            >
              From date
            </label>
            <input
              id="history-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-xl border border-[#DDD6EE] bg-white px-3 py-2 text-[13.5px] font-tabular text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3 space-y-1">
            <label
              htmlFor="history-date-to"
              className="block text-[12px] font-medium text-[#524B6B]"
            >
              To date
            </label>
            <input
              id="history-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-xl border border-[#DDD6EE] bg-white px-3 py-2 text-[13.5px] font-tabular text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#EFEBF7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-[12.5px]">
            <span className="text-[#6E6787] font-tabular">
              Showing {sortedMeetings.length} of {meetings.length} meetings
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setDateFrom("");
                  setDateTo("");
                }}
                className="font-medium text-[#6344E6] hover:text-[#4529B8]"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Backup import mode"
              value={importMode}
              onChange={(e) => setImportMode(e.target.value as "merge" | "replace")}
              className="rounded-lg border border-[#DDD6EE] bg-white px-2.5 py-1.5 text-[12.5px] text-[#524B6B] focus:border-[#6344E6] focus:outline-none"
            >
              <option value="merge">Import: Merge</option>
              <option value="replace">Import: Replace all</option>
            </select>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => handleImportFile(e.target.files?.[0] ?? null)}
              className="hidden"
              id="import-json-backup"
            />
            <label
              htmlFor="import-json-backup"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F2EFFA] hover:bg-[#E7E0FF] text-[12.5px] font-medium text-[#4529B8] cursor-pointer transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON Backup
            </label>
          </div>
        </div>

        {importError && (
          <p className="text-[13px] text-[#B91C1C] font-medium">{importError}</p>
        )}
      </section>

      {sortedMeetings.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E4DEF2] px-6 py-14 text-center space-y-3">
          <FileText className="h-9 w-9 mx-auto text-[#B4A9D6]" />
          <p className="text-[15.5px] font-semibold text-[#1E1B2E]">
            {meetings.length === 0 ? "No meetings saved yet" : "No meetings match your filters"}
          </p>
          <p className="text-[13.5px] text-[#6E6787]">
            {meetings.length === 0
              ? "Processed meeting summaries will appear here for easy access."
              : "Try another keyword or clear your date filters."}
          </p>
          {meetings.length === 0 && (
            <button
              type="button"
              onClick={onCreateNewMeeting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6344E6] text-white text-[13.5px] font-semibold hover:bg-[#5235CC]"
            >
              Create New Meeting
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedMeetings.map((meeting) => {
            const linkedTasks = tasks.filter(
              (t) => t.meetingId === meeting.id && t.confirmationState !== "Rejected"
            );
            const completedCount = linkedTasks.filter((t) => t.status === "Completed").length;

            return (
              <article
                key={meeting.id}
                className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-[#6E6787]">
                      <span className="font-tabular">{formatReadableDate(meeting.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{meeting.language}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-tabular">
                        {linkedTasks.length} {linkedTasks.length === 1 ? "task" : "tasks"} (
                        {completedCount} completed)
                      </span>
                      {meeting.isSampleDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#4529B8] font-medium">Sample demo data</span>
                        </>
                      )}
                    </div>

                    <h2 className="text-[19px] font-semibold text-[#1E1B2E]">
                      {meeting.title}
                    </h2>

                    <p className="text-[14px] text-[#524B6B] leading-relaxed max-w-3xl">
                      {meeting.summaryLines.slice(0, 2).join(" ") ||
                        "No summary lines saved for this meeting."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenMeeting(meeting.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EFEAFF] hover:bg-[#E3DAFF] text-[#4529B8] text-[13px] font-semibold transition-colors whitespace-nowrap"
                    >
                      Open Summary
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditMeeting(meeting)}
                      aria-label={`Edit ${meeting.title}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD6EE] hover:bg-[#FAF9FD] text-[13px] font-medium text-[#524B6B] whitespace-nowrap"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadMeetingAsTxt(meeting, linkedTasks);
                        onNotify("success", "Downloaded summary as TXT.");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD6EE] hover:bg-[#FAF9FD] text-[13px] font-medium text-[#524B6B] whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadMeetingAsPdf(meeting, linkedTasks);
                        onNotify("success", "Downloaded summary as PDF.");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD6EE] hover:bg-[#FAF9FD] text-[13px] font-medium text-[#524B6B] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>

                    {confirmDeleteId === meeting.id ? (
                      <div className="inline-flex items-center gap-2 pl-2">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteMeeting(meeting.id);
                            setConfirmDeleteId(null);
                            onNotify("info", "Deleted meeting record and its tasks.");
                          }}
                          className="text-[13px] font-semibold text-[#B91C1C] hover:underline"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[13px] text-[#6E6787] hover:text-[#1E1B2E]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(meeting.id)}
                        aria-label={`Delete ${meeting.title}`}
                        className="p-2 rounded-xl border border-[#E4DEF2] text-[#6E6787] hover:text-[#B91C1C] hover:bg-[#FEF2F2] hover:border-[#FECACA] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Meeting Modal */}
      {editingMeeting && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-meeting-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => setEditingMeeting(null)}
            className="fixed inset-0 bg-[#1E1B2E]/35 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E4DEF2] shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2
                id="edit-meeting-modal-title"
                className="text-[18px] font-bold text-[#1E1B2E]"
              >
                Edit Meeting Details
              </h2>
              <button
                type="button"
                onClick={() => setEditingMeeting(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-[#6E6787] hover:bg-[#F2EFFA] hover:text-[#1E1B2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[13px] font-medium text-[#524B6B]">
                  Meeting Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[13px] font-medium text-[#524B6B]">
                  Meeting Date
                </label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] font-tabular text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[13px] font-medium text-[#524B6B]">
                  Language
                </label>
                <select
                  value={editLanguage}
                  onChange={(e) => setEditLanguage(e.target.value as MeetingLanguage)}
                  className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                >
                  <option value="English">English</option>
                  <option value="Telugu">Telugu</option>
                  <option value="Mixed Telugu and English">Mixed Telugu and English</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setEditingMeeting(null)}
                className="px-4 py-2 rounded-xl bg-[#F2EFFA] text-[#524B6B] text-[13.5px] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEditMeeting}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[13.5px] font-semibold"
              >
                <Check className="h-4 w-4" />
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
