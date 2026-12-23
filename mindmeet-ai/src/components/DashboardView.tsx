import {
  Plus,
  ArrowRight,
  CalendarClock,
  FileText,
  CheckSquare,
  AlertTriangle,
} from "lucide-react";
import type { MeetingRecord, MeetingTask } from "../types.ts";
import {
  formatReadableDate,
  getDisplayDeadline,
  isTaskDueSoon,
  isTaskOverdue,
} from "../lib/speakers.ts";

interface DashboardViewProps {
  meetings: MeetingRecord[];
  tasks: MeetingTask[];
  onCreateNewMeeting: () => void;
  onTrySampleInNewMeeting: () => void;
  onOpenMeeting: (meetingId: string) => void;
  onOpenTaskManager: () => void;
}

export function DashboardView({
  meetings,
  tasks,
  onCreateNewMeeting,
  onTrySampleInNewMeeting,
  onOpenMeeting,
  onOpenTaskManager,
}: DashboardViewProps) {
  const managerTasks = tasks.filter(
    (t) => t.confirmationState !== "Rejected"
  );
  const totalMeetings = meetings.length;
  const totalTasks = managerTasks.length;
  const pendingTasks = managerTasks.filter((t) => t.status !== "Completed").length;
  const completedTasks = managerTasks.filter((t) => t.status === "Completed").length;
  const overdueTasks = managerTasks.filter((t) =>
    isTaskOverdue(t.deadlineDate, t.status)
  );
  const upcomingDeadlineTasks = managerTasks
    .filter((t) => t.status !== "Completed" && (Boolean(t.deadlineDate) || !t.deadlineUnclear))
    .sort((a, b) => {
      if (a.deadlineDate && b.deadlineDate) return a.deadlineDate.localeCompare(b.deadlineDate);
      if (a.deadlineDate) return -1;
      if (b.deadlineDate) return 1;
      return 0;
    });

  const needsConfirmationCount = managerTasks.filter(
    (t) => t.confirmationState === "Needs confirmation"
  ).length;

  const recentMeetings = [...meetings].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  const inProgressTasks = managerTasks.filter((t) => t.status === "In Progress").length;
  const completionPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const stats = [
    { label: "Total Meetings", value: totalMeetings, helper: "Saved locally", alert: false },
    {
      label: "Tasks Identified",
      value: totalTasks,
      helper:
        needsConfirmationCount > 0
          ? `${needsConfirmationCount} need confirmation`
          : "All confirmed",
      alert: false,
    },
    { label: "Pending Tasks", value: pendingTasks, helper: "Pending or in progress", alert: false },
    { label: "Completed Tasks", value: completedTasks, helper: `${completionPct}% complete`, alert: false },
    {
      label: "Overdue Tasks",
      value: overdueTasks.length,
      helper: overdueTasks.length > 0 ? "Needs attention" : "None overdue",
      alert: overdueTasks.length > 0,
    },
    {
      label: "Upcoming Deadlines",
      value: upcomingDeadlineTasks.length,
      helper: upcomingDeadlineTasks.length > 0 ? "Scheduled dates" : "No dates set",
      alert: false,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero header band */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] px-6 py-7 sm:px-8 sm:py-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-[13px] font-medium text-[#6344E6]">
              Meeting Intelligence Workspace
            </p>
            <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-[#1E1B2E] leading-[1.15]">
              Turn meeting conversations into clear summaries and accountable tasks.
            </h1>
            <p className="text-[15px] text-[#524B6B] leading-relaxed">
              Upload audio or paste a transcript in English, Telugu, or mixed speech. Confirm the
              text first, identify speakers, and track every decision, owner, and deadline.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onCreateNewMeeting}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4.5 w-4.5" />
              Create New Meeting
            </button>
            <button
              type="button"
              onClick={onTrySampleInNewMeeting}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#F2EFFA] hover:bg-[#E7E0FF] text-[#4529B8] text-[14px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              Try Sample Demo
            </button>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section aria-label="Workspace overview metrics" className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-white border border-[#E4DEF2] px-5 py-4 flex flex-col justify-between gap-2"
            >
              <p className="text-[13px] font-medium text-[#524B6B] leading-snug">
                {stat.label}
              </p>
              <p
                className={`font-[family-name:var(--font-mono)] text-[28px] font-semibold font-tabular leading-none ${
                  stat.alert ? "text-[#B91C1C]" : "text-[#1E1B2E]"
                }`}
              >
                {stat.value}
              </p>
              <p
                className={`text-[12px] ${
                  stat.alert ? "text-[#B91C1C] font-medium" : "text-[#6E6787]"
                }`}
              >
                {stat.helper}
              </p>
            </div>
          ))}
        </div>

        {/* Overall Task Progress */}
        {totalTasks > 0 && (
          <div className="rounded-xl bg-white border border-[#E4DEF2] px-5 py-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="font-medium text-[#1E1B2E]">Overall Task Progress</span>
              <span className="font-tabular text-[#524B6B]">
                {completedTasks} completed · {inProgressTasks} in progress ·{" "}
                {totalTasks - completedTasks - inProgressTasks} pending ({completionPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#EFEAFF] overflow-hidden flex">
              {completedTasks > 0 && (
                <div
                  className="h-full bg-[#16A34A] transition-all duration-300"
                  style={{ width: `${(completedTasks / totalTasks) * 100}%` }}
                />
              )}
              {inProgressTasks > 0 && (
                <div
                  className="h-full bg-[#6344E6] transition-all duration-300"
                  style={{ width: `${(inProgressTasks / totalTasks) * 100}%` }}
                />
              )}
            </div>
          </div>
        )}
      </section>

      {/* Two-column body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Meetings */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-[#E4DEF2] overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E4DEF2]">
            <h2 className="text-[17px] font-semibold text-[#1E1B2E]">Recent Meetings</h2>
            <button
              type="button"
              onClick={onCreateNewMeeting}
              className="text-[13px] font-medium text-[#6344E6] hover:text-[#4529B8] transition-colors whitespace-nowrap shrink-0"
            >
              + New Meeting
            </button>
          </div>

          {recentMeetings.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-3">
              <FileText className="h-8 w-8 mx-auto text-[#B4A9D6]" />
              <div className="space-y-1">
                <p className="text-[15px] font-medium text-[#1E1B2E]">No meetings saved yet</p>
                <p className="text-[13.5px] text-[#6E6787]">
                  Create a new meeting or load the sample demo transcript to get started.
                </p>
              </div>
              <button
                type="button"
                onClick={onCreateNewMeeting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6344E6] hover:bg-[#5235CC] text-white text-[13.5px] font-medium transition-colors"
              >
                Create New Meeting
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EFEBF7]">
              {recentMeetings.slice(0, 6).map((meeting) => {
                const meetingTasks = managerTasks.filter((t) => t.meetingId === meeting.id);
                const confirmedCount = meetingTasks.filter(
                  (t) => t.confirmationState === "Confirmed"
                ).length;

                return (
                  <button
                    key={meeting.id}
                    type="button"
                    onClick={() => onOpenMeeting(meeting.id)}
                    className="w-full text-left px-6 py-4 hover:bg-[#FAF9FD] transition-colors flex items-center justify-between gap-4 group"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-[15px] font-semibold text-[#1E1B2E] group-hover:text-[#4529B8] transition-colors truncate">
                        {meeting.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[#6E6787]">
                        <span className="font-tabular">{formatReadableDate(meeting.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{meeting.language}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {meeting.isSampleDemo ? "Sample demo summary" : "Summary ready"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right hidden sm:block">
                        <p className="text-[13.5px] font-medium font-tabular text-[#1E1B2E]">
                          {meetingTasks.length} {meetingTasks.length === 1 ? "task" : "tasks"}
                        </p>
                        <p className="text-[12px] text-[#6E6787] font-tabular">
                          {confirmedCount} confirmed
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#8C83A8] group-hover:text-[#6344E6] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Deadlines */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#E4DEF2] overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E4DEF2]">
            <h2 className="text-[17px] font-semibold text-[#1E1B2E]">Upcoming Deadlines</h2>
            <button
              type="button"
              onClick={onOpenTaskManager}
              className="text-[13px] font-medium text-[#6344E6] hover:text-[#4529B8] transition-colors whitespace-nowrap shrink-0"
            >
              View All Tasks
            </button>
          </div>

          {upcomingDeadlineTasks.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2.5">
              <CalendarClock className="h-8 w-8 mx-auto text-[#B4A9D6]" />
              <p className="text-[14.5px] font-medium text-[#1E1B2E]">No dated deadlines yet</p>
              <p className="text-[13px] text-[#6E6787]">
                Tasks with confirmed deadlines will appear here automatically.
              </p>
              <button
                type="button"
                onClick={onOpenTaskManager}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6344E6] hover:text-[#4529B8]"
              >
                <CheckSquare className="h-4 w-4" />
                Open Task Manager
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EFEBF7]">
              {upcomingDeadlineTasks.slice(0, 6).map((task) => {
                const overdue = isTaskOverdue(task.deadlineDate, task.status);
                const dueSoon = isTaskDueSoon(task.deadlineDate, task.status, 7);

                return (
                  <div key={task.id} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <p className="text-[14.5px] font-medium text-[#1E1B2E] leading-snug">
                        {task.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-[#6E6787]">
                        <span>Owner: {task.owner || "Not assigned"}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.priority} priority</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p
                        className={`text-[13px] font-medium font-tabular whitespace-nowrap ${
                          overdue
                            ? "text-[#B91C1C]"
                            : dueSoon
                              ? "text-[#B45309]"
                              : "text-[#1E1B2E]"
                        }`}
                      >
                        {getDisplayDeadline(task.deadline, task.deadlineDate)}
                      </p>
                      <p className="text-[11.5px] flex items-center justify-end gap-1 whitespace-nowrap">
                        {overdue ? (
                          <span className="inline-flex items-center gap-1 text-[#B91C1C] font-medium">
                            <AlertTriangle className="h-3 w-3" />
                            Overdue
                          </span>
                        ) : (
                          <span className="text-[#6E6787]">{task.confirmationState}</span>
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
