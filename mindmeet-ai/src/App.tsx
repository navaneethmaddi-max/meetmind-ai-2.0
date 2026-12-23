/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Menu, Plus } from "lucide-react";
import type {
  AppToast,
  AudioDeletionEntry,
  MeetingRecord,
  MeetingTask,
  NavSection,
  PrivacyPreferences,
} from "./types.ts";
import {
  clearAllMeetingRecords,
  loadInitialAppState,
  resetToSampleDemo,
  saveAudioLog,
  saveMeetings,
  savePrivacyPreferences,
  saveTasks,
} from "./lib/storage.ts";
import { applySpeakerNamesToTranscript } from "./lib/speakers.ts";
import { downloadBackupAsJson } from "./lib/exportUtils.ts";
import { Sidebar } from "./components/Sidebar.tsx";
import { ToastBar } from "./components/ToastBar.tsx";
import { DashboardView } from "./components/DashboardView.tsx";
import { NewMeetingView } from "./components/NewMeetingView.tsx";
import { MeetingHistoryView } from "./components/MeetingHistoryView.tsx";
import { MeetingSummaryView } from "./components/MeetingSummaryView.tsx";
import { TaskManagerView } from "./components/TaskManagerView.tsx";
import { PrivacySettingsView } from "./components/PrivacySettingsView.tsx";

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: "Dashboard",
  "new-meeting": "New Meeting",
  history: "Meeting History",
  summary: "Meeting Summary",
  tasks: "Task Manager",
  privacy: "Privacy Settings",
};

export default function App() {
  const initialStateRef = useRef<ReturnType<typeof loadInitialAppState> | null>(null);
  if (!initialStateRef.current) {
    initialStateRef.current = loadInitialAppState();
  }

  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [meetings, setMeetings] = useState<MeetingRecord[]>(
    () => initialStateRef.current!.meetings
  );
  const [tasks, setTasks] = useState<MeetingTask[]>(
    () => initialStateRef.current!.tasks
  );
  const [privacy, setPrivacy] = useState<PrivacyPreferences>(
    () => initialStateRef.current!.privacy
  );
  const [audioLog, setAudioLog] = useState<AudioDeletionEntry[]>(
    () => initialStateRef.current!.audioLog
  );

  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(
    () => initialStateRef.current!.meetings[0]?.id ?? null
  );
  const [preloadSampleNonce, setPreloadSampleNonce] = useState(0);
  const [toasts, setToasts] = useState<AppToast[]>([]);

  // Persist changes to localStorage
  useEffect(() => {
    saveMeetings(meetings);
  }, [meetings]);

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    savePrivacyPreferences(privacy);
  }, [privacy]);

  useEffect(() => {
    saveAudioLog(audioLog);
  }, [audioLog]);

  const notify = useCallback(
    (type: AppToast["type"], message: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const activeMeeting =
    meetings.find((m) => m.id === selectedMeetingId) ?? meetings[0] ?? null;

  const pendingTaskCount = tasks.filter(
    (t) => t.confirmationState !== "Rejected" && t.status !== "Completed"
  ).length;

  const handleOpenMeeting = (meetingId: string) => {
    setSelectedMeetingId(meetingId);
    setActiveSection("summary");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCreateNewMeeting = () => {
    setActiveSection("new-meeting");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleTrySampleInNewMeeting = () => {
    setPreloadSampleNonce((n) => n + 1);
    setActiveSection("new-meeting");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAnalysisComplete = (
    newMeeting: MeetingRecord,
    extractedTasks: MeetingTask[]
  ) => {
    setMeetings((prev) => [newMeeting, ...prev]);
    if (extractedTasks.length > 0) {
      setTasks((prev) => [...extractedTasks, ...prev]);
    }
    setSelectedMeetingId(newMeeting.id);
    setActiveSection("summary");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleUpdateMeeting = (updated: MeetingRecord) => {
    setMeetings((prev) =>
      prev.map((m) => (m.id === updated.id ? updated : m))
    );
  };

  const handleRenameSpeaker = (
    meetingId: string,
    speakerId: string,
    newName: string
  ) => {
    const meeting = meetings.find((m) => m.id === meetingId);
    if (!meeting) return;
    const targetSpeaker = meeting.speakers.find((sp) => sp.id === speakerId);
    if (!targetSpeaker) return;

    const oldLabel = targetSpeaker.label;
    const oldDisplay = targetSpeaker.displayName;
    const isGeneric =
      !newName.trim() ||
      /^speaker\s+\d+$/i.test(newName.trim()) ||
      newName.trim().toLowerCase() === "speaker not identified";

    const updatedSpeakers = meeting.speakers.map((sp) =>
      sp.id === speakerId
        ? { ...sp, displayName: newName.trim() || sp.label, uncertain: isGeneric }
        : sp
    );

    const updatedTranscript = applySpeakerNamesToTranscript(meeting.transcript, [
      { ...targetSpeaker, displayName: newName.trim() || oldLabel, label: oldDisplay },
      { ...targetSpeaker, displayName: newName.trim() || oldLabel, label: oldLabel },
    ]);

    setMeetings((prev) =>
      prev.map((m) =>
        m.id === meetingId
          ? { ...m, speakers: updatedSpeakers, transcript: updatedTranscript }
          : m
      )
    );

    // Sync matching task owners linked to this speaker
    setTasks((prev) =>
      prev.map((task) => {
        if (task.meetingId !== meetingId) return task;
        const ownerLower = task.owner.toLowerCase();
        const matchesSpeaker =
          ownerLower === oldLabel.toLowerCase() ||
          ownerLower === oldDisplay.toLowerCase() ||
          (task.ownerSpeakerLabel &&
            task.ownerSpeakerLabel.toLowerCase() === oldLabel.toLowerCase());
        if (!matchesSpeaker) return task;
        const nextOwner = newName.trim() || oldLabel;
        const nextUnclear =
          nextOwner === "Not assigned" || /^speaker\s+\d+$/i.test(nextOwner);
        return {
          ...task,
          owner: nextOwner,
          ownerUnclear: nextUnclear,
          confirmationState:
            !nextUnclear && !task.deadlineUnclear ? "Confirmed" : task.confirmationState,
        };
      })
    );
  };

  const handleDeleteMeeting = (meetingId: string) => {
    setMeetings((prev) => {
      const remaining = prev.filter((m) => m.id !== meetingId);
      if (selectedMeetingId === meetingId) {
        setSelectedMeetingId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    setTasks((prev) => prev.filter((t) => t.meetingId !== meetingId));
  };

  const handleAddTask = (task: MeetingTask) => {
    setTasks((prev) => [task, ...prev]);
  };

  const handleUpdateTask = (updated: MeetingTask) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTask = (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleConfirmAllTasks = (meetingId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.meetingId === meetingId && t.confirmationState === "Needs confirmation"
          ? { ...t, confirmationState: "Confirmed" }
          : t
      )
    );
    notify("success", "Confirmed all suggested action items for this meeting.");
  };

  const handleRecordAudioDeletion = (entry: AudioDeletionEntry) => {
    setAudioLog((prev) => [entry, ...prev].slice(0, 50));
  };

  const handleDeleteAllRecords = () => {
    clearAllMeetingRecords();
    setMeetings([]);
    setTasks([]);
    setSelectedMeetingId(null);
    notify("info", "All locally saved meeting records and tasks have been deleted.");
  };

  const handleResetSampleDemo = () => {
    const demo = resetToSampleDemo();
    setMeetings(demo.meetings);
    setTasks(demo.tasks);
    setSelectedMeetingId(demo.meetings[0]?.id ?? null);
    notify("success", "Restored the IGNITE 2026 sample demo meeting and tasks.");
  };

  const handleExportBackup = () => {
    downloadBackupAsJson(meetings, tasks, privacy);
    notify("success", "Downloaded full JSON backup.");
  };

  const handleImportBackup = (
    importedMeetings: MeetingRecord[],
    importedTasks: MeetingTask[],
    importedPrivacy: PrivacyPreferences,
    mode: "merge" | "replace"
  ) => {
    if (mode === "replace") {
      setMeetings(importedMeetings);
      setTasks(importedTasks);
      setPrivacy(importedPrivacy);
      setSelectedMeetingId(importedMeetings[0]?.id ?? null);
      return;
    }

    setMeetings((prev) => {
      const existingIds = new Set(prev.map((m) => m.id));
      const additions = importedMeetings.filter((m) => !existingIds.has(m.id));
      const next = [...additions, ...prev];
      if (!selectedMeetingId && next[0]) {
        setSelectedMeetingId(next[0].id);
      }
      return next;
    });

    setTasks((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const additions = importedTasks.filter((t) => !existingIds.has(t.id));
      return [...additions, ...prev];
    });
  };

  return (
    <div className="min-h-screen flex bg-[#F8F7FC] text-[#1E1B2E]">
      <Sidebar
        activeSection={activeSection}
        onSelect={(section) => {
          setActiveSection(section);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        meetingCount={meetings.length}
        pendingTaskCount={pendingTaskCount}
        hasActiveMeeting={Boolean(activeMeeting)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E4DEF2] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl text-[#524B6B] hover:bg-[#F2EFFA] transition-colors shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-[14px] min-w-0">
              <span className="hidden sm:inline text-[#6E6787] whitespace-nowrap">
                MEETMIND AI
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-[#C8BFE0]">
                /
              </span>
              <span className="font-semibold text-[#1E1B2E] truncate">
                {SECTION_LABELS[activeSection]}
              </span>
            </div>
          </div>

          {activeSection !== "new-meeting" && (
            <button
              type="button"
              onClick={handleCreateNewMeeting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Create New Meeting</span>
              <span className="sm:hidden">New</span>
            </button>
          )}
        </header>

        {/* Main content viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeSection === "dashboard" && (
            <DashboardView
              meetings={meetings}
              tasks={tasks}
              onCreateNewMeeting={handleCreateNewMeeting}
              onTrySampleInNewMeeting={handleTrySampleInNewMeeting}
              onOpenMeeting={handleOpenMeeting}
              onOpenTaskManager={() => setActiveSection("tasks")}
            />
          )}

          {activeSection === "new-meeting" && (
            <NewMeetingView
              privacy={privacy}
              preloadSampleNonce={preloadSampleNonce}
              onAnalysisComplete={handleAnalysisComplete}
              onRecordAudioDeletion={handleRecordAudioDeletion}
              onNotify={notify}
            />
          )}

          {activeSection === "history" && (
            <MeetingHistoryView
              meetings={meetings}
              tasks={tasks}
              privacy={privacy}
              onOpenMeeting={handleOpenMeeting}
              onUpdateMeeting={handleUpdateMeeting}
              onDeleteMeeting={handleDeleteMeeting}
              onImportBackup={handleImportBackup}
              onCreateNewMeeting={handleCreateNewMeeting}
              onNotify={notify}
            />
          )}

          {activeSection === "summary" && (
            <MeetingSummaryView
              meeting={activeMeeting}
              tasks={tasks}
              onUpdateMeeting={handleUpdateMeeting}
              onRenameSpeaker={handleRenameSpeaker}
              onUpdateTask={handleUpdateTask}
              onConfirmAllTasks={handleConfirmAllTasks}
              onCreateNewMeeting={handleCreateNewMeeting}
              onOpenTaskManager={() => setActiveSection("tasks")}
              onNotify={notify}
            />
          )}

          {activeSection === "tasks" && (
            <TaskManagerView
              tasks={tasks}
              meetings={meetings}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onNotify={notify}
            />
          )}

          {activeSection === "privacy" && (
            <PrivacySettingsView
              privacy={privacy}
              audioLog={audioLog}
              meetingCount={meetings.length}
              taskCount={tasks.filter((t) => t.confirmationState !== "Rejected").length}
              onUpdatePrivacy={setPrivacy}
              onExportBackup={handleExportBackup}
              onDeleteAllRecords={handleDeleteAllRecords}
              onResetSampleDemo={handleResetSampleDemo}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <ToastBar toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
