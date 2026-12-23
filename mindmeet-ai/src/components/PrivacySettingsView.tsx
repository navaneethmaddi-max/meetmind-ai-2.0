import { useState } from "react";
import { ShieldCheck, Trash2, RotateCcw, CheckCircle2, Lock, Download } from "lucide-react";
import type { AudioDeletionEntry, PrivacyPreferences } from "../types.ts";

interface PrivacySettingsViewProps {
  privacy: PrivacyPreferences;
  audioLog: AudioDeletionEntry[];
  meetingCount: number;
  taskCount: number;
  onUpdatePrivacy: (updated: PrivacyPreferences) => void;
  onExportBackup: () => void;
  onDeleteAllRecords: () => void;
  onResetSampleDemo: () => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

export function PrivacySettingsView({
  privacy,
  audioLog,
  meetingCount,
  taskCount,
  onUpdatePrivacy,
  onExportBackup,
  onDeleteAllRecords,
  onResetSampleDemo,
  onNotify,
}: PrivacySettingsViewProps) {
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1">
        <h1 className="text-[26px] font-bold tracking-tight text-[#1E1B2E]">
          Privacy Settings
        </h1>
        <p className="text-[14.5px] text-[#524B6B]">
          Manage participant consent prompts, temporary audio handling, and locally saved records.
        </p>
      </div>

      {/* Consent & Controls */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[#6344E6]" />
          <h2 className="text-[17px] font-semibold text-[#1E1B2E]">
            Consent & Processing Safeguards
          </h2>
        </div>

        <div className="divide-y divide-[#EFEBF7]">
          <label className="py-4 first:pt-0 flex items-start justify-between gap-4 cursor-pointer">
            <div className="space-y-0.5">
              <p className="text-[14.5px] font-medium text-[#1E1B2E]">
                Require participant permission consent before audio upload
              </p>
              <p className="text-[13px] text-[#6E6787]">
                Displays the consent reminder and requires checking confirmation before uploading
                or transcribing meeting audio.
              </p>
            </div>
            <input
              type="checkbox"
              checked={privacy.requireConsentBeforeAudio}
              onChange={(e) => {
                onUpdatePrivacy({
                  ...privacy,
                  requireConsentBeforeAudio: e.target.checked,
                });
                onNotify("success", "Privacy preference updated.");
              }}
              className="mt-1 h-4.5 w-4.5 shrink-0 accent-[#6344E6]"
            />
          </label>

          <label className="py-4 flex items-start justify-between gap-4 cursor-pointer">
            <div className="space-y-0.5">
              <p className="text-[14.5px] font-medium text-[#1E1B2E]">
                Require transcript review before AI summarization
              </p>
              <p className="text-[13px] text-[#6E6787]">
                Prevents generating final summaries or extracting tasks until you confirm the
                transcript and speaker names.
              </p>
            </div>
            <input
              type="checkbox"
              checked={privacy.requireTranscriptConfirmation}
              onChange={(e) => {
                onUpdatePrivacy({
                  ...privacy,
                  requireTranscriptConfirmation: e.target.checked,
                });
                onNotify("success", "Privacy preference updated.");
              }}
              className="mt-1 h-4.5 w-4.5 shrink-0 accent-[#6344E6]"
            />
          </label>

          <div className="py-4 last:pb-0 flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-[14.5px] font-medium text-[#1E1B2E]">
                Automatic temporary audio cleanup
              </p>
              <p className="text-[13px] text-[#6E6787]">
                Always active. Uploaded audio is kept only in temporary server memory during
                transcription and wiped immediately after processing finishes. No audio files are
                written to disk.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#15803D] shrink-0 mt-1">
              <Lock className="h-3.5 w-3.5" />
              Always On
            </span>
          </div>
        </div>
      </section>

      {/* Clear Privacy Explanation */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-3">
        <h2 className="text-[17px] font-semibold text-[#1E1B2E]">
          How Your Meeting Data Is Handled
        </h2>
        <ul className="space-y-2 text-[14px] text-[#524B6B] leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span aria-hidden="true" className="text-[#6344E6]">•</span>
            <span>
              <strong>No automatic recording:</strong> MEETMIND AI never activates your microphone
              automatically. You choose what audio file or transcript text to share.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span aria-hidden="true" className="text-[#6344E6]">•</span>
            <span>
              <strong>Server-side AI processing:</strong> API keys remain on the server and are
              never exposed in your browser. AI requests are sent with stateless storage disabled.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span aria-hidden="true" className="text-[#6344E6]">•</span>
            <span>
              <strong>Local-only storage (no cloud sync):</strong> Saved meeting summaries and
              tasks are stored only in this browser’s localStorage and are{" "}
              <strong>not cloud-synchronized</strong> across devices. Clearing browser data will
              remove them, so export a JSON backup anytime you want to keep or move your records.
            </span>
          </li>
        </ul>
      </section>

      {/* Verified Temporary Audio Deletion Log */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-4">
        <h2 className="text-[17px] font-semibold text-[#1E1B2E]">
          Temporary Audio Deletion Confirmations
        </h2>
        {audioLog.length === 0 ? (
          <p className="text-[13.5px] text-[#6E6787]">
            No audio recordings have been uploaded yet in this browser. Whenever you transcribe an
            audio file, verified server cleanup confirmation will appear here.
          </p>
        ) : (
          <div className="divide-y divide-[#EFEBF7]">
            {audioLog.map((entry) => (
              <div key={entry.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                <CheckCircle2 className="h-4.5 w-4.5 text-[#16A34A] shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-[13.5px]">
                  <p className="font-medium text-[#1E1B2E]">
                    {entry.fileName} — temporary audio cleared
                  </p>
                  <p className="text-[12.5px] text-[#6E6787]">
                    {new Date(entry.deletedAt).toLocaleString()} · {entry.note}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Manage Local Records */}
      <section className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-[17px] font-semibold text-[#1E1B2E]">
            Manage Saved Records
          </h2>
          <p className="text-[13.5px] text-[#6E6787] font-tabular">
            Currently storing {meetingCount} meeting{meetingCount === 1 ? "" : "s"} and {taskCount}{" "}
            task{taskCount === 1 ? "" : "s"} in localStorage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DDD6EE] bg-white hover:bg-[#FAF9FD] text-[#1E1B2E] text-[13.5px] font-medium transition-colors"
          >
            <Download className="h-4 w-4 text-[#6344E6]" />
            Export JSON Backup
          </button>

          <button
            type="button"
            onClick={() => {
              onResetSampleDemo();
              setConfirmClearAll(false);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EFEAFF] hover:bg-[#E3DAFF] text-[#4529B8] text-[13.5px] font-medium transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            Reset to Sample Demo Data
          </button>

          {confirmClearAll ? (
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
              <span className="text-[13px] text-[#991B1B] font-medium">
                Delete all saved meetings & tasks?
              </span>
              <button
                type="button"
                onClick={() => {
                  onDeleteAllRecords();
                  setConfirmClearAll(false);
                }}
                className="text-[13px] font-semibold text-[#B91C1C] hover:underline"
              >
                Yes, Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="text-[13px] text-[#524B6B] hover:text-[#1E1B2E]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-[13.5px] font-medium transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              Delete All Meeting Records
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
