import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FileSpreadsheet,
  AlertTriangle,
  Check,
  X,
} from "lucide-react";
import type {
  MeetingRecord,
  MeetingTask,
  TaskPriority,
  TaskStatus,
} from "../types.ts";
import { downloadTasksAsCsv } from "../lib/exportUtils.ts";
import { findDuplicateTasks } from "../lib/duplicates.ts";
import {
  formatReadableDate,
  getDisplayDeadline,
  isTaskDueSoon,
  isTaskOverdue,
} from "../lib/speakers.ts";

interface TaskManagerViewProps {
  tasks: MeetingTask[];
  meetings: MeetingRecord[];
  onAddTask: (task: MeetingTask) => void;
  onUpdateTask: (task: MeetingTask) => void;
  onDeleteTask: (taskId: string) => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

interface TaskFormState {
  description: string;
  owner: string;
  deadline: string;
  deadlineDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  meetingId: string;
  sourceSentence: string;
}

const EMPTY_FORM: TaskFormState = {
  description: "",
  owner: "",
  deadline: "",
  deadlineDate: "",
  priority: "Medium",
  status: "Pending",
  meetingId: "",
  sourceSentence: "",
};

export function TaskManagerView({
  tasks,
  meetings,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onNotify,
}: TaskManagerViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [ownerFilter, setOwnerFilter] = useState<string>("All");
  const [deadlineFilter, setDeadlineFilter] = useState<string>("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formState, setFormState] = useState<TaskFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.confirmationState !== "Rejected"),
    [tasks]
  );

  const duplicateMap = useMemo(
    () => findDuplicateTasks(visibleTasks),
    [visibleTasks]
  );

  const progressStats = useMemo(() => {
    const total = visibleTasks.length;
    const completed = visibleTasks.filter((t) => t.status === "Completed").length;
    const inProgress = visibleTasks.filter((t) => t.status === "In Progress").length;
    const pending = total - completed - inProgress;
    const overdue = visibleTasks.filter((t) => isTaskOverdue(t.deadlineDate, t.status)).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, pending, overdue, pct };
  }, [visibleTasks]);

  const uniqueOwners = useMemo(() => {
    const owners = new Set<string>();
    visibleTasks.forEach((t) => owners.add(t.owner || "Not assigned"));
    return Array.from(owners).sort((a, b) => a.localeCompare(b));
  }, [visibleTasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleTasks.filter((task) => {
      const overdue = isTaskOverdue(task.deadlineDate, task.status);
      const dueSoon = isTaskDueSoon(task.deadlineDate, task.status, 7);

      if (statusFilter === "Needs confirmation" && task.confirmationState !== "Needs confirmation") {
        return false;
      } else if (statusFilter === "Overdue" && !overdue) {
        return false;
      } else if (
        statusFilter !== "All" &&
        statusFilter !== "Needs confirmation" &&
        statusFilter !== "Overdue" &&
        task.status !== statusFilter
      ) {
        return false;
      }

      if (ownerFilter !== "All" && (task.owner || "Not assigned") !== ownerFilter) {
        return false;
      }

      if (deadlineFilter === "Overdue" && !overdue) return false;
      if (deadlineFilter === "Due Soon" && !dueSoon) return false;
      if (
        deadlineFilter === "Has Deadline" &&
        task.deadlineUnclear &&
        !task.deadlineDate
      ) {
        return false;
      }
      if (
        deadlineFilter === "Not specified" &&
        (!task.deadlineUnclear || Boolean(task.deadlineDate))
      ) {
        return false;
      }

      if (q) {
        const hay = `${task.description} ${task.owner} ${task.meetingTitle} ${task.deadline} ${task.sourceSentence}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [visibleTasks, searchQuery, statusFilter, ownerFilter, deadlineFilter]);

  const openAddModal = () => {
    setEditingTaskId(null);
    setFormState({
      ...EMPTY_FORM,
      meetingId: meetings[0]?.id ?? "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (task: MeetingTask) => {
    setEditingTaskId(task.id);
    setFormState({
      description: task.description,
      owner: task.owner === "Not assigned" ? "" : task.owner,
      deadline: task.deadline === "Not specified" ? "" : task.deadline,
      deadlineDate: task.deadlineDate,
      priority: task.priority,
      status: task.status,
      meetingId: task.meetingId ?? "",
      sourceSentence: task.sourceSentence,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveTask = () => {
    const desc = formState.description.trim();
    if (!desc) {
      setFormError("Please enter a task description.");
      return;
    }

    const finalOwner = formState.owner.trim() || "Not assigned";
    const ownerUnclear =
      finalOwner === "Not assigned" || /^speaker\s+\d+$/i.test(finalOwner);
    const finalDeadline =
      formState.deadline.trim() ||
      (formState.deadlineDate ? formatReadableDate(formState.deadlineDate) : "Not specified");
    const deadlineUnclear = finalDeadline === "Not specified" && !formState.deadlineDate;
    const selectedMeeting = meetings.find((m) => m.id === formState.meetingId);

    if (editingTaskId) {
      const existing = tasks.find((t) => t.id === editingTaskId);
      if (existing) {
        onUpdateTask({
          ...existing,
          description: desc,
          owner: finalOwner,
          ownerUnclear,
          deadline: finalDeadline,
          deadlineDate: formState.deadlineDate,
          deadlineUnclear,
          priority: formState.priority,
          status: formState.status,
          meetingId: selectedMeeting?.id ?? existing.meetingId,
          meetingTitle: selectedMeeting?.title ?? existing.meetingTitle,
          sourceSentence: formState.sourceSentence.trim(),
          confirmationState:
            ownerUnclear || deadlineUnclear ? existing.confirmationState : "Confirmed",
        });
        onNotify("success", "Task updated.");
      }
    } else {
      const newTask: MeetingTask = {
        id: `task-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        meetingId: selectedMeeting?.id ?? null,
        meetingTitle: selectedMeeting?.title ?? "Manual task",
        description: desc,
        owner: finalOwner,
        ownerUnclear,
        deadline: finalDeadline,
        deadlineDate: formState.deadlineDate,
        deadlineUnclear,
        priority: formState.priority,
        status: formState.status,
        confirmationState: ownerUnclear || deadlineUnclear ? "Needs confirmation" : "Confirmed",
        sourceSentence: formState.sourceSentence.trim(),
        addedToManager: true,
        createdAt: new Date().toISOString(),
      };
      onAddTask(newTask);
      onNotify("success", "Task added to Task Manager.");
    }

    setModalOpen(false);
    setEditingTaskId(null);
  };

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setOwnerFilter("All");
    setDeadlineFilter("All");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[26px] font-bold tracking-tight text-[#1E1B2E]">
            Task Manager
          </h1>
          <p className="text-[14.5px] text-[#524B6B]">
            Assign owners, set deadlines, track completion, and resolve items needing confirmation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              downloadTasksAsCsv(filteredTasks, "meetmind-tasks.csv");
              onNotify("success", `Exported ${filteredTasks.length} tasks as CSV.`);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#DDD6EE] bg-white hover:bg-[#FAF9FD] text-[13.5px] font-medium text-[#1E1B2E] transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#6344E6]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </div>
      </div>

      {/* Task progress strip */}
      {progressStats.total > 0 && (
        <section
          aria-label="Task completion progress"
          className="rounded-2xl bg-white border border-[#E4DEF2] px-5 py-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span className="font-semibold text-[#1E1B2E]">
              Task Progress — <span className="font-tabular">{progressStats.pct}%</span> complete
            </span>
            <span className="text-[#524B6B] font-tabular">
              {progressStats.completed} completed · {progressStats.inProgress} in progress ·{" "}
              {progressStats.pending} pending
              {progressStats.overdue > 0 && (
                <span className="text-[#B91C1C] font-medium">
                  {" "}· {progressStats.overdue} overdue
                </span>
              )}
              {duplicateMap.size > 0 && (
                <span className="text-[#B45309] font-medium">
                  {" "}· {Math.ceil(duplicateMap.size / 2)} similar pair
                  {Math.ceil(duplicateMap.size / 2) === 1 ? "" : "s"}
                </span>
              )}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#EFEAFF] overflow-hidden flex">
            {progressStats.completed > 0 && (
              <div
                className="h-full bg-[#16A34A] transition-all duration-300"
                style={{ width: `${(progressStats.completed / progressStats.total) * 100}%` }}
              />
            )}
            {progressStats.inProgress > 0 && (
              <div
                className="h-full bg-[#6344E6] transition-all duration-300"
                style={{ width: `${(progressStats.inProgress / progressStats.total) * 100}%` }}
              />
            )}
          </div>
        </section>
      )}

      {/* Filters toolbar */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-[#8C83A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks, owners..."
              aria-label="Search tasks"
              className="w-full rounded-xl border border-[#DDD6EE] bg-white pl-10 pr-3 py-2 text-[13.5px] text-[#1E1B2E] placeholder:text-[#9C94B5] focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-xl border border-[#DDD6EE] bg-white px-3.5 py-2 text-[13.5px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
          >
            <option value="All">Status: All</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Needs confirmation">Needs confirmation</option>
            <option value="Overdue">Overdue</option>
          </select>

          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="Filter by owner"
            className="rounded-xl border border-[#DDD6EE] bg-white px-3.5 py-2 text-[13.5px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
          >
            <option value="All">Owner: All</option>
            {uniqueOwners.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>

          <select
            value={deadlineFilter}
            onChange={(e) => setDeadlineFilter(e.target.value)}
            aria-label="Filter by deadline"
            className="rounded-xl border border-[#DDD6EE] bg-white px-3.5 py-2 text-[13.5px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
          >
            <option value="All">Deadline: All</option>
            <option value="Overdue">Overdue</option>
            <option value="Due Soon">Due within 7 days</option>
            <option value="Has Deadline">Has deadline</option>
            <option value="Not specified">Not specified</option>
          </select>
        </div>

        {(searchQuery || statusFilter !== "All" || ownerFilter !== "All" || deadlineFilter !== "All") && (
          <div className="mt-3 pt-3 border-t border-[#EFEBF7] flex items-center justify-between text-[12.5px]">
            <span className="text-[#6E6787] font-tabular">
              Showing {filteredTasks.length} of {visibleTasks.length} tasks
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-[#6344E6] hover:text-[#4529B8]"
            >
              Reset filters
            </button>
          </div>
        )}
      </section>

      {/* Tasks Table */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <p className="text-[15.5px] font-semibold text-[#1E1B2E]">No tasks match your filters</p>
            <p className="text-[13.5px] text-[#6E6787]">
              Add a task manually or process a meeting transcript to populate action items.
            </p>
            <div className="flex items-center justify-center gap-3">
              {visibleTasks.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-lg border border-[#DDD6EE] text-[13px] font-medium text-[#524B6B] hover:bg-[#FAF9FD]"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={openAddModal}
                className="px-4 py-2 rounded-lg bg-[#6344E6] text-white text-[13px] font-medium hover:bg-[#5235CC]"
              >
                Add Task
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF8FF] border-b border-[#E4DEF2] text-[12.5px] font-semibold text-[#524B6B]">
                    <th className="py-3.5 pl-6 pr-3">Task</th>
                    <th className="py-3.5 px-3">Assigned Person</th>
                    <th className="py-3.5 px-3">Deadline</th>
                    <th className="py-3.5 px-3">Priority</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 pl-3 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEBF7] text-[14px]">
                  {filteredTasks.map((task) => {
                    const overdue = isTaskOverdue(task.deadlineDate, task.status);
                    const isCompleted = task.status === "Completed";

                    return (
                      <tr
                        key={task.id}
                        className={`transition-colors ${
                          overdue
                            ? "bg-[#FFF9F9] hover:bg-[#FEF2F2]/70"
                            : "hover:bg-[#FAF9FD]"
                        }`}
                      >
                        <td className="py-4 pl-6 pr-3 max-w-md">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              aria-label={
                                isCompleted ? "Mark as pending" : "Mark as completed"
                              }
                              onClick={() =>
                                onUpdateTask({
                                  ...task,
                                  status: isCompleted ? "Pending" : "Completed",
                                })
                              }
                              className={`mt-0.5 h-4.5 w-4.5 shrink-0 rounded border flex items-center justify-center transition-colors ${
                                isCompleted
                                  ? "bg-[#16A34A] border-[#16A34A] text-white"
                                  : "border-[#C8BFE0] bg-white hover:border-[#6344E6]"
                              }`}
                            >
                              {isCompleted && <Check className="h-3 w-3" strokeWidth={3} />}
                            </button>
                            <div className="min-w-0 space-y-0.5">
                              <p
                                className={`font-medium text-[#1E1B2E] ${
                                  isCompleted ? "line-through text-[#6E6787]" : ""
                                }`}
                              >
                                {task.description}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2 text-[12px] text-[#6E6787]">
                                <span className="truncate max-w-[240px]">
                                  {task.meetingTitle}
                                </span>
                                {task.confirmationState === "Needs confirmation" && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#B45309] font-medium">
                                      Needs confirmation
                                    </span>
                                  </>
                                )}
                                {duplicateMap.has(task.id) && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      title={`Similar to: ${duplicateMap.get(task.id)?.matchedDescription}`}
                                      className="text-[#B45309] font-medium"
                                    >
                                      {duplicateMap.get(task.id)?.isExact
                                        ? "Duplicate task"
                                        : "Similar task"}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-3 whitespace-nowrap">
                          <span
                            className={
                              task.ownerUnclear
                                ? "text-[#B45309] font-medium"
                                : "text-[#1E1B2E]"
                            }
                          >
                            {task.owner || "Not assigned"}
                          </span>
                        </td>

                        <td className="py-4 px-3 whitespace-nowrap font-tabular">
                          <div className="space-y-0.5">
                            <span
                              className={
                                overdue
                                  ? "text-[#B91C1C] font-semibold"
                                  : task.deadlineUnclear
                                    ? "text-[#6E6787]"
                                    : "text-[#1E1B2E]"
                              }
                            >
                              {getDisplayDeadline(task.deadline, task.deadlineDate)}
                            </span>
                            {overdue && (
                              <div className="flex items-center gap-1 text-[11.5px] font-medium text-[#B91C1C]">
                                <AlertTriangle className="h-3 w-3" />
                                Overdue
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-3 whitespace-nowrap">
                          <span
                            className={`text-[13.5px] font-medium ${
                              task.priority === "High"
                                ? "text-[#B91C1C]"
                                : task.priority === "Medium"
                                  ? "text-[#524B6B]"
                                  : "text-[#6E6787]"
                            }`}
                          >
                            {task.priority}
                          </span>
                        </td>

                        <td className="py-4 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Change status for ${task.description}`}
                            value={task.status}
                            onChange={(e) =>
                              onUpdateTask({
                                ...task,
                                status: e.target.value as TaskStatus,
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-[13px] font-medium focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15 ${
                              task.status === "Completed"
                                ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                                : task.status === "In Progress"
                                  ? "border-[#D9D0F4] bg-[#F5F2FF] text-[#4529B8]"
                                  : "border-[#E4DEF2] bg-white text-[#524B6B]"
                            }`}
                          >
                            <option value="Pending">Pending</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                          </select>
                        </td>

                        <td className="py-4 pl-3 pr-6 text-right whitespace-nowrap">
                          {confirmDeleteId === task.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteTask(task.id);
                                  setConfirmDeleteId(null);
                                  onNotify("info", "Task deleted.");
                                }}
                                className="text-[12.5px] font-semibold text-[#B91C1C] hover:underline"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[12.5px] text-[#6E6787] hover:text-[#1E1B2E]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(task)}
                                aria-label={`Edit ${task.description}`}
                                className="p-2 rounded-lg text-[#6E6787] hover:text-[#4529B8] hover:bg-[#EFEAFF] transition-colors"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(task.id)}
                                aria-label={`Delete ${task.description}`}
                                className="p-2 rounded-lg text-[#6E6787] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <div className="md:hidden divide-y divide-[#EFEBF7]">
              {filteredTasks.map((task) => {
                const overdue = isTaskOverdue(task.deadlineDate, task.status);
                const isCompleted = task.status === "Completed";

                return (
                  <div
                    key={task.id}
                    className={`p-4 space-y-3 ${overdue ? "bg-[#FFF9F9]" : "bg-white"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p
                          className={`text-[15px] font-semibold text-[#1E1B2E] ${
                            isCompleted ? "line-through text-[#6E6787]" : ""
                          }`}
                        >
                          {task.description}
                        </p>
                        <p className="text-[12.5px] text-[#6E6787]">
                          Owner:{" "}
                          <span className={task.ownerUnclear ? "text-[#B45309] font-medium" : ""}>
                            {task.owner || "Not assigned"}
                          </span>
                          {" · "}
                          Deadline:{" "}
                          <span className={overdue ? "text-[#B91C1C] font-semibold" : "font-tabular"}>
                            {getDisplayDeadline(task.deadline, task.deadlineDate)}
                          </span>
                        </p>
                        <p className="text-[12px] text-[#6E6787]">
                          {task.priority} priority
                          {overdue ? " · Overdue" : ""}
                          {task.confirmationState === "Needs confirmation"
                            ? " · Needs confirmation"
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={task.status}
                        onChange={(e) =>
                          onUpdateTask({
                            ...task,
                            status: e.target.value as TaskStatus,
                          })
                        }
                        className="rounded-lg border border-[#DDD6EE] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#1E1B2E]"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(task)}
                          className="px-3 py-1.5 rounded-lg border border-[#DDD6EE] text-[12.5px] font-medium text-[#524B6B]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTask(task.id);
                            onNotify("info", "Task deleted.");
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#FECACA] text-[12.5px] font-medium text-[#B91C1C]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Add / Edit Task Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 bg-[#1E1B2E]/35 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-[#E4DEF2] shadow-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2
                id="task-modal-title"
                className="text-[18px] font-bold text-[#1E1B2E]"
              >
                {editingTaskId ? "Edit Task" : "Add Manual Task"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-[#6E6787] hover:bg-[#F2EFFA] hover:text-[#1E1B2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[13px] font-medium text-[#524B6B]">
                  Task Description *
                </label>
                <input
                  type="text"
                  value={formState.description}
                  onChange={(e) => {
                    setFormState({ ...formState, description: e.target.value });
                    setFormError(null);
                  }}
                  placeholder="e.g. Arrange project demonstration materials"
                  className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[13px] font-medium text-[#524B6B]">
                    Assigned Person
                  </label>
                  <input
                    type="text"
                    value={formState.owner}
                    onChange={(e) =>
                      setFormState({ ...formState, owner: e.target.value })
                    }
                    placeholder="Leave blank if unassigned"
                    className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[13px] font-medium text-[#524B6B]">
                    Priority
                  </label>
                  <select
                    value={formState.priority}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        priority: e.target.value as TaskPriority,
                      })
                    }
                    className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[13px] font-medium text-[#524B6B]">
                    Deadline Label
                  </label>
                  <input
                    type="text"
                    value={formState.deadline}
                    onChange={(e) =>
                      setFormState({ ...formState, deadline: e.target.value })
                    }
                    placeholder="e.g. December 28"
                    className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[13px] font-medium text-[#524B6B]">
                    Deadline Date (Calendar)
                  </label>
                  <input
                    type="date"
                    value={formState.deadlineDate}
                    onChange={(e) =>
                      setFormState({ ...formState, deadlineDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] font-tabular text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[13px] font-medium text-[#524B6B]">
                    Status
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        status: e.target.value as TaskStatus,
                      })
                    }
                    className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[13px] font-medium text-[#524B6B]">
                    Linked Meeting
                  </label>
                  <select
                    value={formState.meetingId}
                    onChange={(e) =>
                      setFormState({ ...formState, meetingId: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                  >
                    <option value="">None (Manual task)</option>
                    {meetings.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[13px] font-medium text-[#524B6B]">
                  Supporting Transcript Sentence (optional)
                </label>
                <textarea
                  rows={2}
                  value={formState.sourceSentence}
                  onChange={(e) =>
                    setFormState({ ...formState, sourceSentence: e.target.value })
                  }
                  placeholder="Exact sentence from meeting notes..."
                  className="w-full rounded-xl border border-[#DDD6EE] px-3.5 py-2 text-[13.5px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none"
                />
              </div>

              {formError && (
                <p className="text-[13px] text-[#B91C1C] font-medium">{formError}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#F2EFFA] text-[#524B6B] text-[13.5px] font-medium hover:bg-[#E7E0FF]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveTask}
                className="px-5 py-2 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[13.5px] font-semibold"
              >
                {editingTaskId ? "Save Changes" : "Add Task"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
