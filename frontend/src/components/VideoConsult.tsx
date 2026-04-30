'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';

type ControlButtonProps = {
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  icon: ReactNode;
};

function ControlButton({
  active = false,
  danger = false,
  disabled = false,
  label,
  onClick,
  icon,
}: ControlButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={[
        'inline-flex items-center justify-center rounded-full p-3 transition-all duration-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950',
        disabled ? 'cursor-not-allowed opacity-45' : 'hover:-translate-y-0.5',
        danger
          ? 'bg-rose-500 text-white hover:bg-rose-600'
          : active
            ? 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/25'
            : 'bg-slate-800 text-white hover:bg-slate-700',
      ].join(' ')}
    >
      {icon}
    </button>
  );
}

export default function VideoConsult() {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  const [isCallActive, setIsCallActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clearLocalPreview = useCallback(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  }, []);

  const stopLocalStream = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });
    localStreamRef.current = null;
    clearLocalPreview();
  }, [clearLocalPreview]);

  const startCamera = useCallback(async () => {
    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErrorMessage('Camera and microphone access are not supported in this browser.');
      return;
    }

    try {
      stopLocalStream();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      localStreamRef.current = stream;

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.muted = true;
        void localVideoRef.current.play().catch(() => {
          return undefined;
        });
      }

      setIsCallActive(true);
      setIsMuted(false);
      setIsVideoOff(false);
      setErrorMessage(null);
    } catch (error) {
      stopLocalStream();
      setIsCallActive(false);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to access the camera and microphone.',
      );
    }
  }, [stopLocalStream]);

  const toggleMute = () => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];

    if (!audioTrack) {
      return;
    }

    const nextMuted = !isMuted;
    audioTrack.enabled = !nextMuted;
    setIsMuted(nextMuted);
  };

  const toggleVideo = () => {
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];

    if (!videoTrack) {
      return;
    }

    const nextVideoOff = !isVideoOff;
    videoTrack.enabled = !nextVideoOff;
    setIsVideoOff(nextVideoOff);
  };

  const endCall = () => {
    stopLocalStream();
    setIsCallActive(false);
    setIsMuted(false);
    setIsVideoOff(false);
  };

  useEffect(() => {
    let isUnmounted = false;
    const remoteVideoElement = remoteVideoRef.current;

    const initializeCamera = async () => {
      if (!isUnmounted) {
        await startCamera();
      }
    };

    void initializeCamera();

    return () => {
      isUnmounted = true;
      stopLocalStream();

      if (remoteVideoElement) {
        remoteVideoElement.srcObject = null;
      }
    };
  }, [startCamera, stopLocalStream]);

  return (
    <section className="relative aspect-video w-full overflow-hidden rounded-[28px] border border-slate-800 bg-slate-900 shadow-[0_28px_90px_-48px_rgba(15,23,42,0.9)]">
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        className="h-full w-full object-cover"
      />

      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.12),transparent_35%),linear-gradient(180deg,rgba(15,23,42,0.1),rgba(2,6,23,0.92))]" />

      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <div className="space-y-3">
          <div className="mx-auto flex size-3 items-center justify-center">
            <span className="absolute inline-flex size-3 animate-ping rounded-full bg-cyan-400/70" />
            <span className="relative inline-flex size-3 rounded-full bg-cyan-300" />
          </div>

          <p className="text-base font-medium tracking-[0.02em] text-slate-100 sm:text-lg">
            Waiting for doctor to join...
          </p>
          <p className="max-w-sm text-sm leading-6 text-slate-400">
            Your camera preview is live. WebRTC signaling can plug into this screen next.
          </p>

          {errorMessage ? (
            <p className="mx-auto max-w-md rounded-full bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-200 ring-1 ring-rose-400/25">
              {errorMessage}
            </p>
          ) : null}
        </div>
      </div>

      <div className="absolute left-4 top-4 rounded-full border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-slate-200 backdrop-blur">
        {isCallActive ? 'Camera Live' : 'Call Ended'}
      </div>

      <div className="absolute bottom-4 right-4 overflow-hidden rounded-lg border-2 border-slate-700 bg-slate-950 shadow-xl">
        <div className="relative aspect-video w-28 sm:w-32">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={[
              'h-full w-full object-cover',
              isVideoOff ? 'opacity-0' : 'opacity-100',
            ].join(' ')}
          />

          {isVideoOff || !isCallActive ? (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950 text-[0.7rem] font-medium uppercase tracking-[0.18em] text-slate-400">
              {isCallActive ? 'Camera Off' : 'Preview Offline'}
            </div>
          ) : null}
        </div>
      </div>

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-4 rounded-full bg-slate-950/80 px-6 py-3 backdrop-blur">
        <ControlButton
          label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          onClick={toggleMute}
          active={isMuted}
          disabled={!isCallActive}
          icon={isMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
        />

        <ControlButton
          label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
          onClick={toggleVideo}
          active={isVideoOff}
          disabled={!isCallActive}
          icon={isVideoOff ? <VideoOff className="size-5" /> : <Video className="size-5" />}
        />

        <ControlButton
          label="End call"
          onClick={endCall}
          danger
          disabled={!isCallActive}
          icon={<PhoneOff className="size-5" />}
        />
      </div>
    </section>
  );
}
