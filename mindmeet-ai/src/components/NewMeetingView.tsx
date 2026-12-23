import { useEffect, useRef, useState } from "react";
import {
  Upload,
  FileAudio,
  FileText,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Users,
  Sparkles,
  ArrowLeft,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type {
  AudioDeletionEntry,
  MeetingLanguage,
  MeetingRecord,
  MeetingTask,
  PrivacyPreferences,
  SpeakerEntry,
} from "../types.ts";
import {
  SAMPLE_MEETING_TITLE,
  SAMPLE_TELUGU_ENGLISH_TRANSCRIPT,
  SAMPLE_TRANSCRIPT,
} from "../lib/sampleData.ts";
import {
  applySpeakerNamesToTranscript,
  detectSpeakersFromTranscript,
} from "../lib/speakers.ts";

interface NewMeetingViewProps {
  privacy: PrivacyPreferences;
  preloadSampleNonce: number;
  onAnalysisComplete: (
    meeting: MeetingRecord,
    tasks: MeetingTask[]
  ) => void;
  onRecordAudioDeletion: (entry: AudioDeletionEntry) => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

const ACCEPTED_AUDIO_EXTENSIONS = ".mp3,.wav,.m4a,.webm,.ogg,.aac,.flac";
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read the selected audio file."));
    reader.readAsDataURL(file);
  });
}

function guessAudioMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".mp3")) return "audio/mp3";
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".m4a")) return "audio/m4a";
  if (lower.endsWith(".webm")) return "audio/webm";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  if (lower.endsWith(".aac")) return "audio/aac";
  if (lower.endsWith(".flac")) return "audio/flac";
  return "audio/mp3";
}

export function NewMeetingView({
  privacy,
  preloadSampleNonce,
  onAnalysisComplete,
  onRecordAudioDeletion,
  onNotify,
}: NewMeetingViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const transcribingLockRef = useRef(false);
  const analyzingLockRef = useRef(false);

  const [step, setStep] = useState<"input" | "review">("input");
  const [inputMode, setInputMode] = useState<"audio" | "transcript">("transcript");

  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [language, setLanguage] = useState<MeetingLanguage>("English");

  // Privacy consent
  const [consentChecked, setConsentChecked] = useState(
    !privacy.requireConsentBeforeAudio
  );

  // Audio upload state
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribePhase, setTranscribePhase] = useState<string>("");
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioDeletionStatus, setAudioDeletionStatus] = useState<{
    deleted: boolean;
    deletedAt: string;
    note: string;
  } | null>(null);

  // Transcript & review state
  const [rawInputTranscript, setRawInputTranscript] = useState("");
  const [reviewTranscript, setReviewTranscript] = useState("");
  const [sourceType, setSourceType] = useState<"audio" | "transcript">("transcript");
  const [sourceFileName, setSourceFileName] = useState<string | undefined>(undefined);
  const [speakers, setSpeakers] = useState<SpeakerEntry[]>([]);
  const [transcriptConfirmed, setTranscriptConfirmed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Sync consent default if privacy settings changed
  useEffect(() => {
    if (!privacy.requireConsentBeforeAudio) {
      setConsentChecked(true);
    }
  }, [privacy.requireConsentBeforeAudio]);

  // Allow Dashboard "Try Sample Demo" button to pre-populate the sample transcript cleanly
  useEffect(() => {
    if (preloadSampleNonce > 0) {
      setInputMode("transcript");
      setStep("input");
      setTitle(SAMPLE_MEETING_TITLE);
      setMeetingDate("2026-12-22");
      setLanguage("English");
      setRawInputTranscript(SAMPLE_TRANSCRIPT);
      setFormError(null);
      setAudioError(null);
    }
  }, [preloadSampleNonce]);

  const handleLoadSample = (mode: "english" | "mixed") => {
    setInputMode("transcript");
    setFormError(null);
    if (mode === "english") {
      setTitle(SAMPLE_MEETING_TITLE);
      setMeetingDate("2026-12-22");
      setLanguage("English");
      setRawInputTranscript(SAMPLE_TRANSCRIPT);
      onNotify("info", "Loaded the IGNITE 2026 sample meeting transcript.");
    } else {
      setTitle("Exhibition Readiness Review (Telugu + English)");
      setMeetingDate("2026-12-22");
      setLanguage("Mixed Telugu and English");
      setRawInputTranscript(SAMPLE_TELUGU_ENGLISH_TRANSCRIPT);
      onNotify("info", "Loaded a sample Telugu and English mixed transcript.");
    }
  };

  const handleFileSelected = (file: File | null) => {
    setAudioError(null);
    setAudioDeletionStatus(null);
    if (!file) {
      setAudioFile(null);
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setAudioError("File exceeds the 20 MB upload limit. Please select a smaller audio file.");
      setAudioFile(null);
      return;
    }
    if (file.size === 0) {
      setAudioError("Selected file is empty. Please choose a valid audio recording.");
      setAudioFile(null);
      return;
    }
    setAudioFile(file);
    if (!title.trim()) {
      const cleaned = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      if (cleaned) setTitle(cleaned);
    }
  };

  const handleTranscribeAudio = async () => {
    if (transcribingLockRef.current) return;
    setAudioError(null);
    setFormError(null);

    if (privacy.requireConsentBeforeAudio && !consentChecked) {
      setAudioError(
        "Please check the participant permission consent box before uploading or transcribing audio."
      );
      return;
    }
    if (!audioFile) {
      setAudioError("Please select an audio file (MP3, WAV, M4A, WebM, OGG, AAC, or FLAC).");
      return;
    }

    transcribingLockRef.current = true;
    setIsTranscribing(true);
    setUploadProgress(5);
    setTranscribePhase("Preparing audio file...");

    try {
      const base64Audio = await readFileAsBase64(audioFile);
      const mimeType = guessAudioMimeType(audioFile);
      const payload = JSON.stringify({
        audioBase64: base64Audio,
        mimeType,
        fileName: audioFile.name,
        language,
        consentGiven: consentChecked,
      });

      setTranscribePhase("Uploading audio securely...");

      const result = await new Promise<{
        status: number;
        body: Record<string, unknown>;
      }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/transcribe");
        xhr.setRequestHeader("Content-Type", "application/json");

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const pct = Math.min(85, Math.round((event.loaded / event.total) * 80) + 5);
            setUploadProgress(pct);
            if (pct >= 80) {
              setTranscribePhase("Transcribing speech with Gemini AI...");
            }
          }
        };

        xhr.upload.onload = () => {
          setUploadProgress(88);
          setTranscribePhase("Transcribing speech with Gemini AI...");
        };

        xhr.onload = () => {
          let parsed: Record<string, unknown> = {};
          try {
            parsed = JSON.parse(xhr.responseText) as Record<string, unknown>;
          } catch {
            parsed = { error: "Unexpected response from server during audio transcription." };
          }
          resolve({ status: xhr.status, body: parsed });
        };

        xhr.onerror = () => {
          reject(new Error("Network error while uploading audio. Please try again."));
        };

        xhr.send(payload);
      });

      if (result.body.audioDeleted === true) {
        const deletedAt =
          typeof result.body.deletedAt === "string"
            ? result.body.deletedAt
            : new Date().toISOString();
        const note =
          typeof result.body.deletionNote === "string"
            ? result.body.deletionNote
            : "Temporary audio buffer was cleared from server memory after processing.";
        setAudioDeletionStatus({ deleted: true, deletedAt, note });
        onRecordAudioDeletion({
          id: `aud-${Date.now()}`,
          fileName: audioFile.name,
          deletedAt,
          note,
        });
      }

      if (result.status < 200 || result.status >= 300) {
        const msg =
          typeof result.body.error === "string"
            ? result.body.error
            : "Audio transcription is unavailable right now. Please paste a transcript manually instead.";
        setAudioError(msg);
        onNotify("error", "Audio transcription could not be completed.");
        return;
      }

      const transcribedText =
        typeof result.body.transcript === "string" ? result.body.transcript.trim() : "";
      if (!transcribedText) {
        setAudioError(
          "No speech text was returned for this recording. Please try another file or paste the transcript manually."
        );
        return;
      }

      setUploadProgress(100);
      setReviewTranscript(transcribedText);
      setSourceType("audio");
      setSourceFileName(audioFile.name);
      setSpeakers(detectSpeakersFromTranscript(transcribedText));
      setTranscriptConfirmed(!privacy.requireTranscriptConfirmation);
      setStep("review");
      // Release local file reference after successful transcription
      setAudioFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onNotify("success", "Audio transcribed. Please review and confirm before generating the summary.");
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Audio transcription failed. Please paste a meeting transcript instead.";
      setAudioError(msg);
      onNotify("error", msg);
    } finally {
      transcribingLockRef.current = false;
      setIsTranscribing(false);
      setTranscribePhase("");
    }
  };

  const handleProcessTranscript = () => {
    setFormError(null);
    const cleaned = rawInputTranscript.trim();
    if (!cleaned) {
      setFormError("Please paste a meeting transcript or click 'Load Sample Demo' to continue.");
      return;
    }

    setReviewTranscript(cleaned);
    setSourceType("transcript");
    setSourceFileName(undefined);
    setSpeakers(detectSpeakersFromTranscript(cleaned));
    setTranscriptConfirmed(!privacy.requireTranscriptConfirmation);
    setStep("review");
  };

  const handleRescanSpeakers = () => {
    const detected = detectSpeakersFromTranscript(reviewTranscript);
    // Preserve custom names already typed by the user where labels match
    const merged = detected.map((sp) => {
      const existing = speakers.find(
        (old) => old.label.toLowerCase() === sp.label.toLowerCase()
      );
      if (existing && existing.displayName !== existing.label) {
        return {
          ...sp,
          displayName: existing.displayName,
          uncertain: false,
        };
      }
      return sp;
    });
    setSpeakers(merged);
    onNotify("info", `Identified ${merged.length} speaker label${merged.length === 1 ? "" : "s"} in transcript.`);
  };

  const handleUpdateSpeakerName = (id: string, value: string) => {
    setSpeakers((prev) =>
      prev.map((sp) => {
        if (sp.id !== id) return sp;
        const trimmed = value;
        const isGeneric =
          !trimmed.trim() ||
          /^speaker\s+\d+$/i.test(trimmed.trim()) ||
          trimmed.trim().toLowerCase() === "speaker not identified";
        return { ...sp, displayName: trimmed, uncertain: isGeneric };
      })
    );
  };

  const handleGenerateSummary = async () => {
    if (analyzingLockRef.current) return;
    setFormError(null);
    const cleanedTranscript = reviewTranscript.trim();
    if (!cleanedTranscript) {
      setFormError("The transcript cannot be empty.");
      return;
    }
    if (privacy.requireTranscriptConfirmation && !transcriptConfirmed) {
      setFormError(
        "Please confirm that you have reviewed the transcript before generating the AI summary."
      );
      return;
    }

    const finalTitle = title.trim() || `Meeting — ${meetingDate}`;
    const normalizedSpeakers = speakers.map((sp) => ({
      ...sp,
      displayName: sp.displayName.trim() || sp.label,
    }));
    const updatedTranscript = applySpeakerNamesToTranscript(
      cleanedTranscript,
      normalizedSpeakers
    );

    analyzingLockRef.current = true;
    setIsAnalyzing(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: finalTitle,
          meetingDate,
          language,
          transcript: updatedTranscript,
          transcriptConfirmed: true,
          speakerMappings: normalizedSpeakers
            .filter((sp) => sp.displayName && sp.displayName !== sp.label)
            .map((sp) => ({ label: sp.label, displayName: sp.displayName })),
        }),
      });

      const data = (await response.json()) as Record<string, unknown>;
      if (!response.ok) {
        const msg =
          typeof data.error === "string"
            ? data.error
            : "Could not generate the meeting summary right now. Please try again.";
        setFormError(msg);
        onNotify("error", msg);
        return;
      }

      const meetingId = `mtg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();

      const aiSpeakersRaw = Array.isArray(data.speakers) ? data.speakers : [];
      const mergedSpeakers: SpeakerEntry[] =
        aiSpeakersRaw.length > 0
          ? aiSpeakersRaw.map((item, idx) => {
              const obj = item as Record<string, unknown>;
              const label =
                typeof obj.label === "string" && obj.label.trim()
                  ? obj.label.trim()
                  : "Speaker not identified";
              const displayName =
                typeof obj.displayName === "string" && obj.displayName.trim()
                  ? obj.displayName.trim()
                  : label;
              const uncertain =
                typeof obj.uncertain === "boolean"
                  ? obj.uncertain
                  : /^speaker\s+\d+$/i.test(displayName) ||
                    displayName === "Speaker not identified";
              return {
                id: `spk-${idx + 1}-${meetingId}`,
                label,
                displayName,
                uncertain,
              };
            })
          : normalizedSpeakers;

      const aiTasksRaw = Array.isArray(data.tasks) ? data.tasks : [];
      const extractedTasks: MeetingTask[] = aiTasksRaw.map((item, idx) => {
        const obj = item as Record<string, unknown>;
        const owner =
          typeof obj.owner === "string" && obj.owner.trim()
            ? obj.owner.trim()
            : "Not assigned";
        const ownerUnclear =
          typeof obj.ownerUnclear === "boolean"
            ? obj.ownerUnclear
            : owner === "Not assigned" || /^speaker\s+\d+$/i.test(owner);
        const deadline =
          typeof obj.deadline === "string" && obj.deadline.trim()
            ? obj.deadline.trim()
            : "Not specified";
        const deadlineDate =
          typeof obj.deadlineDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.deadlineDate)
            ? obj.deadlineDate
            : "";
        const deadlineUnclear =
          typeof obj.deadlineUnclear === "boolean"
            ? obj.deadlineUnclear
            : deadline === "Not specified";
        const priority =
          obj.priority === "High" || obj.priority === "Low" ? obj.priority : "Medium";
        const needsConfirmation =
          typeof obj.needsConfirmation === "boolean"
            ? obj.needsConfirmation
            : ownerUnclear || deadlineUnclear;

        return {
          id: `task-${meetingId}-${idx + 1}`,
          meetingId,
          meetingTitle: finalTitle,
          description:
            typeof obj.description === "string" ? obj.description.trim() : "Review action item",
          owner,
          ownerSpeakerLabel: /^speaker\s+\d+$/i.test(owner) ? owner : undefined,
          ownerUnclear,
          deadline,
          deadlineDate,
          deadlineUnclear,
          priority,
          status: "Pending",
          confirmationState: needsConfirmation ? "Needs confirmation" : "Confirmed",
          sourceSentence:
            typeof obj.sourceSentence === "string" ? obj.sourceSentence.trim() : "",
          addedToManager: true,
          createdAt: nowIso,
        };
      });

      const meetingRecord: MeetingRecord = {
        id: meetingId,
        title: finalTitle,
        date: meetingDate,
        language,
        sourceType,
        sourceFileName,
        audioDeleted: audioDeletionStatus?.deleted,
        audioDeletedAt: audioDeletionStatus?.deletedAt,
        transcript: updatedTranscript,
        speakers: mergedSpeakers,
        summaryLines: Array.isArray(data.summaryLines)
          ? (data.summaryLines as string[])
          : [],
        discussionPoints: Array.isArray(data.discussionPoints)
          ? (data.discussionPoints as string[])
          : [],
        decisions: Array.isArray(data.decisions) ? (data.decisions as string[]) : [],
        announcements: Array.isArray(data.announcements)
          ? (data.announcements as string[])
          : [],
        followUpRequirements: Array.isArray(data.followUpRequirements)
          ? (data.followUpRequirements as string[])
          : [],
        isSampleDemo: false,
        summaryGeneratedAt: nowIso,
        createdAt: nowIso,
      };

      onAnalysisComplete(meetingRecord, extractedTasks);
      onNotify(
        "success",
        `Generated AI summary and identified ${extractedTasks.length} action item${
          extractedTasks.length === 1 ? "" : "s"
        }.`
      );
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Network error while generating summary. Please try again.";
      setFormError(msg);
      onNotify("error", msg);
    } finally {
      analyzingLockRef.current = false;
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header & step indicator */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[26px] font-bold tracking-tight text-[#1E1B2E]">
            New Meeting
          </h1>
          <p className="text-[14.5px] text-[#524B6B]">
            Upload meeting audio or paste a transcript, review the text, and generate your AI summary.
          </p>
        </div>

        <div className="flex items-center gap-3 text-[13px] font-medium shrink-0">
          <span
            className={
              step === "input" ? "text-[#4529B8]" : "text-[#6E6787]"
            }
          >
            1. Provide Meeting Input
          </span>
          <span aria-hidden="true" className="text-[#C8BFE0]">
            /
          </span>
          <span
            className={
              step === "review" ? "text-[#4529B8]" : "text-[#6E6787]"
            }
          >
            2. Review & Confirm Transcript
          </span>
        </div>
      </div>

      {/* Step 1: Meeting Details & Input */}
      {step === "input" && (
        <div className="space-y-6">
          {/* Details Card */}
          <section className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-5">
            <h2 className="text-[16px] font-semibold text-[#1E1B2E]">
              Meeting Details
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1 space-y-1.5">
                <label
                  htmlFor="meeting-title"
                  className="block text-[13px] font-medium text-[#524B6B]"
                >
                  Meeting Title
                </label>
                <input
                  id="meeting-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. College Project Exhibition"
                  className="w-full rounded-xl border border-[#DDD6EE] bg-white px-3.5 py-2.5 text-[14px] text-[#1E1B2E] placeholder:text-[#9C94B5] focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="meeting-date"
                  className="block text-[13px] font-medium text-[#524B6B]"
                >
                  Meeting Date
                </label>
                <input
                  id="meeting-date"
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD6EE] bg-white px-3.5 py-2.5 text-[14px] font-tabular text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="meeting-language"
                  className="block text-[13px] font-medium text-[#524B6B]"
                >
                  Meeting Language
                </label>
                <select
                  id="meeting-language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as MeetingLanguage)}
                  className="w-full rounded-xl border border-[#DDD6EE] bg-white px-3.5 py-2.5 text-[14px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15"
                >
                  <option value="English">English</option>
                  <option value="Telugu">Telugu</option>
                  <option value="Mixed Telugu and English">Mixed Telugu and English</option>
                </select>
              </div>
            </div>
          </section>

          {/* Input Mode Switcher & Workspace */}
          <section className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFEBF7] pb-5">
              <div
                role="tablist"
                aria-label="Meeting input method"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2EFFA]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === "transcript"}
                  onClick={() => {
                    setInputMode("transcript");
                    setAudioError(null);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                    inputMode === "transcript"
                      ? "bg-white text-[#4529B8] shadow-sm"
                      : "text-[#524B6B] hover:text-[#1E1B2E]"
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  Paste Transcript
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === "audio"}
                  onClick={() => {
                    setInputMode("audio");
                    setFormError(null);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                    inputMode === "audio"
                      ? "bg-white text-[#4529B8] shadow-sm"
                      : "text-[#524B6B] hover:text-[#1E1B2E]"
                  }`}
                >
                  <FileAudio className="h-4 w-4" />
                  Upload Audio
                </button>
              </div>

              {inputMode === "transcript" && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadSample("english")}
                    className="px-3.5 py-2 rounded-lg bg-[#EFEAFF] hover:bg-[#E3DAFF] text-[#4529B8] text-[13px] font-medium transition-colors whitespace-nowrap"
                  >
                    Load Sample Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSample("mixed")}
                    className="px-3.5 py-2 rounded-lg border border-[#E4DEF2] hover:bg-[#FAF9FD] text-[#524B6B] text-[13px] font-medium transition-colors whitespace-nowrap"
                  >
                    Telugu + English Sample
                  </button>
                </div>
              )}
            </div>

            {inputMode === "audio" ? (
              <div className="space-y-5">
                {/* Participant Consent Notice */}
                <div className="rounded-xl bg-[#FAF8FF] border border-[#E4DEF2] p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="h-5 w-5 text-[#6344E6] shrink-0 mt-0.5" />
                    <p className="text-[13.5px] leading-relaxed text-[#383252]">
                      Please ensure all meeting participants have given permission before recording
                      or uploading meeting audio. Uploaded audio is processed only in memory and
                      cleared immediately after transcription.
                    </p>
                  </div>
                  <label className="flex items-start gap-2.5 pl-8 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => {
                        setConsentChecked(e.target.checked);
                        setAudioError(null);
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-[#C8BFE0] accent-[#6344E6]"
                    />
                    <span className="text-[13.5px] font-medium text-[#1E1B2E]">
                      I confirm that all meeting participants have given permission to upload and
                      process this audio.
                    </span>
                  </label>
                </div>

                {/* File drop area */}
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (privacy.requireConsentBeforeAudio && !consentChecked) {
                      setAudioError("Please confirm participant consent before adding an audio file.");
                      return;
                    }
                    const file = e.dataTransfer.files?.[0] ?? null;
                    handleFileSelected(file);
                  }}
                  className={`rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                    privacy.requireConsentBeforeAudio && !consentChecked
                      ? "border-[#E4DEF2] bg-[#FAF9FD]"
                      : "border-[#CFC4EB] bg-[#FCFBFF] hover:border-[#6344E6]"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_AUDIO_EXTENSIONS}
                    disabled={isTranscribing || (privacy.requireConsentBeforeAudio && !consentChecked)}
                    onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
                    className="hidden"
                    id="audio-upload-input"
                  />
                  <Upload className="h-8 w-8 mx-auto text-[#6344E6] mb-3" />
                  <p className="text-[15px] font-medium text-[#1E1B2E]">
                    {audioFile ? audioFile.name : "Choose a meeting recording to upload"}
                  </p>
                  <p className="text-[13px] text-[#6E6787] mt-1">
                    {audioFile
                      ? `${formatFileSize(audioFile.size)} · Ready to transcribe in ${language}`
                      : "Supports MP3, WAV, M4A, WebM, OGG, AAC, and FLAC (max 20 MB)"}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <label
                      htmlFor="audio-upload-input"
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13.5px] font-medium transition-colors ${
                        isTranscribing || (privacy.requireConsentBeforeAudio && !consentChecked)
                          ? "bg-[#EFEBF7] text-[#9C94B5] cursor-not-allowed"
                          : "bg-[#F2EFFA] hover:bg-[#E7E0FF] text-[#4529B8] cursor-pointer"
                      }`}
                    >
                      Select Audio File
                    </label>
                    {audioFile && !isTranscribing && (
                      <button
                        type="button"
                        onClick={() => handleFileSelected(null)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] text-[#6E6787] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                {isTranscribing && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="inline-flex items-center gap-2 font-medium text-[#4529B8]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {transcribePhase || "Processing audio..."}
                      </span>
                      <span className="font-tabular text-[#524B6B]">{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#EFEAFF] overflow-hidden">
                      <div
                        className="h-full bg-[#6344E6] transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {audioError && (
                  <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-[13.5px] text-[#991B1B]">
                      <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                      <span>{audioError}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {audioFile && (
                        <button
                          type="button"
                          onClick={handleTranscribeAudio}
                          className="px-3 py-1.5 rounded-lg bg-[#991B1B] text-white text-[13px] font-medium hover:bg-[#7F1D1D] whitespace-nowrap"
                        >
                          Retry
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setInputMode("transcript")}
                        className="px-3.5 py-1.5 rounded-lg bg-white border border-[#FECACA] text-[13px] font-medium text-[#991B1B] hover:bg-[#FEE2E2] whitespace-nowrap"
                      >
                        Paste Transcript Instead
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={
                      isTranscribing ||
                      !audioFile ||
                      (privacy.requireConsentBeforeAudio && !consentChecked)
                    }
                    onClick={handleTranscribeAudio}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] disabled:bg-[#C9BEE8] disabled:cursor-not-allowed text-white text-[14px] font-semibold transition-colors whitespace-nowrap"
                  >
                    {isTranscribing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Transcribing Audio...
                      </>
                    ) : (
                      <>
                        <FileAudio className="h-4 w-4" />
                        Transcribe Audio
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="meeting-transcript-input"
                    className="block text-[13.5px] font-medium text-[#1E1B2E]"
                  >
                    Meeting Transcript
                  </label>
                  <p className="text-[12.5px] text-[#6E6787]">
                    Tip: Prefix lines with speaker labels like{" "}
                    <span className="font-[family-name:var(--font-mono)] text-[#4529B8]">
                      Speaker 1:
                    </span>{" "}
                    or participant names to improve speaker identification.
                  </p>
                  <textarea
                    id="meeting-transcript-input"
                    rows={10}
                    value={rawInputTranscript}
                    onChange={(e) => {
                      setRawInputTranscript(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={"Speaker 1: Welcome everyone...\nSpeaker 2: Let's finalize the exhibition prototype by December 28..."}
                    className="w-full rounded-xl border border-[#DDD6EE] bg-white px-4 py-3 text-[14px] leading-relaxed text-[#1E1B2E] placeholder:text-[#9C94B5] focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15 resize-y"
                  />
                </div>

                {formError && (
                  <div className="flex items-start gap-2 text-[13.5px] text-[#B91C1C]">
                    <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[12.5px] text-[#6E6787] font-tabular">
                    {rawInputTranscript.trim().length.toLocaleString()} characters
                  </span>
                  <button
                    type="button"
                    onClick={handleProcessTranscript}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[14px] font-semibold transition-colors whitespace-nowrap"
                  >
                    <FileText className="h-4 w-4" />
                    Process Transcript
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Step 2: Review, Edit, Identify Speakers & Confirm */}
      {step === "review" && (
        <div className="space-y-6">
          {audioDeletionStatus?.deleted && (
            <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-4 py-3 flex items-start gap-3 text-[13.5px] text-[#14532D]">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 mt-0.5 text-[#16A34A]" />
              <div>
                <p className="font-medium">Temporary audio removed after processing</p>
                <p className="text-[12.5px] text-[#166534] mt-0.5">
                  {audioDeletionStatus.note}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Editable transcript */}
            <section className="lg:col-span-8 rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#1E1B2E]">
                    Edit & Verify Transcript
                  </h2>
                  <p className="text-[13px] text-[#6E6787]">
                    Fix spelling, Telugu/English words, accents, or speaker labels before summarizing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep("input")}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#524B6B] hover:text-[#1E1B2E]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
              </div>

              <textarea
                rows={13}
                value={reviewTranscript}
                onChange={(e) => {
                  setReviewTranscript(e.target.value);
                  setTranscriptConfirmed(false);
                }}
                aria-label="Editable meeting transcript"
                className="w-full rounded-xl border border-[#DDD6EE] bg-[#FCFBFF] px-4 py-3 text-[14px] leading-relaxed text-[#1E1B2E] focus:bg-white focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15 resize-y"
              />
            </section>

            {/* Speaker identification */}
            <section className="lg:col-span-4 rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4.5 w-4.5 text-[#6344E6]" />
                  <h2 className="text-[16px] font-semibold text-[#1E1B2E]">
                    Speakers
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleRescanSpeakers}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#6344E6] hover:text-[#4529B8]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Re-scan
                </button>
              </div>
              <p className="text-[12.5px] text-[#6E6787] leading-relaxed">
                Assign real names to speaker labels if you know them. Uncertain speakers remain
                labeled rather than guessed.
              </p>

              <div className="space-y-3">
                {speakers.map((sp) => (
                  <div key={sp.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="font-medium text-[#524B6B]">{sp.label}</span>
                      {sp.uncertain && (
                        <span className="text-[#B45309]">Not identified</span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={sp.displayName}
                      onChange={(e) => handleUpdateSpeakerName(sp.id, e.target.value)}
                      placeholder="Enter real name or keep label"
                      className="w-full rounded-lg border border-[#DDD6EE] bg-white px-3 py-2 text-[13.5px] text-[#1E1B2E] focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15"
                    />
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Confirmation bar before AI summary generation */}
          <section className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={transcriptConfirmed}
                onChange={(e) => {
                  setTranscriptConfirmed(e.target.checked);
                  setFormError(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-[#C8BFE0] accent-[#6344E6]"
              />
              <span className="text-[14px] text-[#1E1B2E] leading-snug">
                I have reviewed the transcript and speaker labels above. Confirm and generate the
                five-line AI summary and action items.
              </span>
            </label>

            {formError && (
              <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13.5px] text-[#991B1B]">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
                {transcriptConfirmed && reviewTranscript.trim() && (
                  <button
                    type="button"
                    onClick={handleGenerateSummary}
                    disabled={isAnalyzing}
                    className="px-3.5 py-1.5 rounded-lg bg-[#991B1B] text-white text-[13px] font-medium hover:bg-[#7F1D1D] whitespace-nowrap shrink-0"
                  >
                    Retry Analysis
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[12.5px] text-[#6E6787]">
                {title.trim() || "Untitled Meeting"} · {language}
              </p>
              <button
                type="button"
                disabled={
                  isAnalyzing ||
                  (privacy.requireTranscriptConfirmation && !transcriptConfirmed)
                }
                onClick={handleGenerateSummary}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] disabled:bg-[#C9BEE8] disabled:cursor-not-allowed text-white text-[14px] font-semibold transition-colors whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing with Gemini AI...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Confirm & Generate AI Summary
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
