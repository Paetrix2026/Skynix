'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square, RotateCcw, SendHorizonal } from 'lucide-react';

function formatRecordingTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const remainingSeconds = (seconds % 60).toString().padStart(2, '0');

  return `${minutes}:${remainingSeconds}`;
}

export default function AudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [roomId, setRoomId] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioUrlRef = useRef<string | null>(null);
  const uploadResetTimerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopMediaTracks = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });
    mediaStreamRef.current = null;
  };

  const revokeAudioUrl = () => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  const clearUploadResetTimer = () => {
    if (uploadResetTimerRef.current !== null) {
      window.clearTimeout(uploadResetTimerRef.current);
      uploadResetTimerRef.current = null;
    }
  };

  const resetRecording = () => {
    clearTimer();
    clearUploadResetTimer();
    stopMediaTracks();
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    revokeAudioUrl();
    setIsRecording(false);
    setRecordingTime(0);
    setAudioBlob(null);
    setAudioUrl(null);
    setIsUploading(false);
    setIsSuccess(false);
    setRoomId('');
    setError(null);
  };

  useEffect(() => {
    return () => {
      clearTimer();
      clearUploadResetTimer();
      stopMediaTracks();
      revokeAudioUrl();
    };
  }, []);

  const startRecording = async () => {
    if (isRecording) {
      return;
    }

    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('Audio recording is not supported in this browser.');
      return;
    }

    try {
      resetRecording();

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : undefined;

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const nextAudioUrl = URL.createObjectURL(blob);

        revokeAudioUrl();
        audioUrlRef.current = nextAudioUrl;

        setAudioBlob(blob);
        setAudioUrl(nextAudioUrl);
        stopMediaTracks();
      };

      recorder.start();
      setError(null);
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = window.setInterval(() => {
        setRecordingTime((currentTime) => currentTime + 1);
      }, 1000);
    } catch (caughtError) {
      stopMediaTracks();
      clearTimer();
      setIsRecording(false);
      setRecordingTime(0);
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to access the microphone.',
      );
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;

    if (!recorder || recorder.state === 'inactive') {
      return;
    }

    clearTimer();
    setIsRecording(false);
    recorder.stop();
  };

  const handlePrimaryAction = () => {
    if (isRecording) {
      stopRecording();
      return;
    }

    void startRecording();
  };

  const handleUpload = async () => {
    if (!audioBlob || isUploading || isSuccess) {
      return;
    }

    const formData = new FormData();
    formData.append('audio', audioBlob, 'triage.webm');

    setIsUploading(true);
    setIsSuccess(false);

    try {
      const response = await fetch(
        'https://ablaze-tableful-unneeded.ngrok-free.dev/api/triage/audio',
        {
          method: 'POST',
          headers: {
            'ngrok-skip-browser-warning': 'true',
          },
          body: formData,
        },
      );

      const data = await response.json();
      setRoomId(data.room_id);
      setIsSuccess(true);

      clearUploadResetTimer();
      uploadResetTimerRef.current = window.setTimeout(() => {
        setIsSuccess(false);
        setIsUploading(false);
        uploadResetTimerRef.current = null;
      }, 4000);

      console.log('Audio Blob ready for Firebase:', audioBlob);
    } catch (caughtError) {
      setIsUploading(false);
      setIsSuccess(false);
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to upload the recording right now.',
      );
    }
  };

  if (audioUrl && audioBlob) {
    return (
      <section className="w-full rounded-[32px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-40px_rgba(16,185,129,0.18)]">
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.24em] text-emerald-300/80">
              Review Voice Note
            </p>
            <h2 className="text-xl font-semibold tracking-tight text-slate-50">
              Listen before submitting
            </h2>
          </div>

          <audio controls src={audioUrl} className="w-full" />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={resetRecording}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-transparent px-4 py-4 text-sm font-medium text-slate-200 transition-all duration-200 hover:border-slate-500 hover:bg-slate-800/60"
            >
              <RotateCcw className="size-4" />
              Retake
            </button>

            <div className="flex flex-col gap-4">
              <button
                type="button"
                onClick={handleUpload}
                disabled={isUploading || isSuccess}
                className={[
                  'inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-4 text-sm font-semibold transition-all duration-200',
                  isSuccess
                    ? 'cursor-not-allowed border-emerald-500 bg-emerald-600 text-white hover:bg-emerald-700'
                    : isUploading
                      ? 'cursor-not-allowed border-emerald-400 bg-emerald-500 text-slate-950'
                      : 'border-emerald-400 bg-emerald-500 text-slate-950 hover:-translate-y-0.5 hover:bg-emerald-400',
                ].join(' ')}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Analyzing Voice...
                  </>
                ) : isSuccess ? (
                  <>✅ Saved &amp; Sent to AI!</>
                ) : (
                  <>
                    <SendHorizonal className="size-4" />
                    Submit to AI Triage
                  </>
                )}
              </button>

              {isSuccess ? (
                <a
                  href={`https://meet.jit.si/skynix-triage-${roomId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-2xl border border-cyan-300/50 bg-cyan-500 px-4 py-4 text-sm font-semibold text-slate-950 transition-all duration-200 hover:-translate-y-0.5 hover:bg-cyan-400"
                >
                  🩺 Doctor is Ready - Join Video Call
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full rounded-[32px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-40px_rgba(34,211,238,0.16)]">
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.24em] text-cyan-300/80">
            Voice Capture
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-slate-50">
            Record symptoms for AI triage
          </h2>
        </div>

        <button
          type="button"
          onClick={handlePrimaryAction}
          className={[
            'flex w-full items-center justify-between gap-4 rounded-[28px] px-5 py-5 text-left transition-all duration-200',
            isRecording
              ? 'animate-pulse bg-rose-500 text-white shadow-[0_28px_80px_-40px_rgba(244,63,94,0.42)]'
              : 'bg-cyan-500 text-slate-950 shadow-[0_28px_80px_-40px_rgba(34,211,238,0.42)] hover:-translate-y-0.5 hover:bg-cyan-400',
          ].join(' ')}
        >
          <div className="flex items-center gap-4">
            <div
              className={[
                'flex size-14 items-center justify-center rounded-2xl',
                isRecording ? 'bg-white/15' : 'bg-slate-950/10',
              ].join(' ')}
            >
              {isRecording ? <Square className="size-6 fill-current" /> : <Mic className="size-6" />}
            </div>

            <div className="space-y-1">
              <p className="text-base font-semibold tracking-tight">
                {isRecording ? 'Recording... Tap to Stop' : 'Tap to Record Symptoms'}
              </p>
              <p
                className={[
                  'text-sm',
                  isRecording ? 'text-white/80' : 'text-slate-950/75',
                ].join(' ')}
              >
                {isRecording
                  ? 'Keep the phone close so the patient voice stays clear.'
                  : 'Capture a voice note for low-bandwidth triage support.'}
              </p>
            </div>
          </div>

          <div
            className={[
              'min-w-[62px] rounded-full px-3 py-2 text-center text-sm font-semibold tabular-nums',
              isRecording ? 'bg-white/15 text-white' : 'bg-slate-950/10 text-slate-950',
            ].join(' ')}
          >
            {formatRecordingTime(recordingTime)}
          </div>
        </button>

        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      </div>
    </section>
  );
}
