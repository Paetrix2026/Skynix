'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  AudioLines,
  Camera,
  CloudOff,
  Loader2,
  MapPin,
  Mic,
  ShieldAlert,
  type LucideIcon,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { signInAnonymously } from 'firebase/auth';
import AudioRecorder from '@/components/AudioRecorder';
import VideoConsult from '@/components/VideoConsult';
import useNetworkPing from '@/hooks/useNetworkPing';
import { auth } from '@/lib/firebase';

const POOR_CONNECTION_THRESHOLD_MS = 200;

type ActiveExperience = 'audio' | 'video' | null;

type PharmacyListing = {
  name: string;
  has_stock: boolean;
  distance?: string;
  available_medicines: string[];
  unavailable_medicines: string[];
};

type HospitalListing = {
  name: string;
  doctors_available: boolean;
  distance?: string;
};

type ActionCardProps = {
  icon: LucideIcon;
  iconClassName: string;
  iconSurfaceClassName: string;
  title: string;
  subtitle: string;
  detail: string;
  badge: string;
  badgeClassName: string;
  warning?: string;
  borderClassName: string;
  shadowClassName: string;
  disabled?: boolean;
  active?: boolean;
  activeRingClassName?: string;
  onClick?: () => void;
};

function ActionCard({
  icon: Icon,
  iconClassName,
  iconSurfaceClassName,
  title,
  subtitle,
  detail,
  badge,
  badgeClassName,
  warning,
  borderClassName,
  shadowClassName,
  disabled = false,
  active = false,
  activeRingClassName = 'ring-amber-300/40',
  onClick,
}: ActionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        'group w-full rounded-[28px] border p-5 text-left transition-all duration-200',
        disabled ? 'cursor-not-allowed' : 'hover:-translate-y-0.5 active:scale-[0.99]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-200/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950',
        active ? `ring-2 ${activeRingClassName} ring-offset-2 ring-offset-slate-950` : '',
        borderClassName,
        shadowClassName,
      ].join(' ')}
    >
      <div className="flex min-h-[188px] flex-col justify-between gap-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={[
                  'inline-flex rounded-full px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.22em]',
                  badgeClassName,
                ].join(' ')}
              >
                {badge}
              </span>

              {warning ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1 text-[0.68rem] font-medium uppercase tracking-[0.16em] text-rose-200">
                  <ShieldAlert className="size-3.5" />
                  {warning}
                </span>
              ) : null}
            </div>

            <div
              className={[
                'flex size-14 items-center justify-center rounded-2xl ring-1 ring-white/5',
                iconSurfaceClassName,
              ].join(' ')}
            >
              <Icon className={['size-7', iconClassName].join(' ')} />
            </div>
          </div>

          <div
            className={[
              'flex size-11 items-center justify-center rounded-full bg-slate-950/80 text-slate-500 transition-colors duration-200',
              disabled ? 'opacity-60' : 'group-hover:text-slate-200',
            ].join(' ')}
          >
            <ArrowRight className="size-5" />
          </div>
        </div>

        <div className="space-y-3">
          <div className="space-y-2">
            <p
              className={[
                'text-lg font-semibold tracking-tight',
                disabled ? 'text-slate-400' : 'text-slate-50',
              ].join(' ')}
            >
              {title}
            </p>
            <p
              className={[
                'text-sm leading-6',
                disabled ? 'text-slate-500' : 'text-slate-400',
              ].join(' ')}
            >
              {subtitle}
            </p>
          </div>

          <p
            className={[
              'text-xs uppercase tracking-[0.2em]',
              disabled ? 'text-slate-600' : 'text-slate-500',
            ].join(' ')}
          >
            {detail}
          </p>
        </div>
      </div>
    </button>
  );
}

function normalizeMedicineList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0,
    );
  }

  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function normalizePharmacyListings(payload: unknown): PharmacyListing[] {
  type RawPharmacy = {
    name: string;
    has_stock?: boolean;
    distance?: string;
    available_medicines?: unknown;
    unavailable_medicines?: unknown;
  };

  const nextPharmacies = Array.isArray(payload)
    ? payload
    : typeof payload === 'object' &&
        payload !== null &&
        Array.isArray((payload as { pharmacies?: unknown }).pharmacies)
      ? (payload as { pharmacies: unknown[] }).pharmacies
      : [];

  return nextPharmacies
    .filter(
      (pharmacy): pharmacy is RawPharmacy =>
        typeof pharmacy === 'object' &&
        pharmacy !== null &&
        typeof pharmacy.name === 'string',
    )
    .map((pharmacy) => {
      const available_medicines = normalizeMedicineList(pharmacy.available_medicines);
      const unavailable_medicines = normalizeMedicineList(pharmacy.unavailable_medicines);

      return {
        name: pharmacy.name,
        has_stock:
          typeof pharmacy.has_stock === 'boolean'
            ? pharmacy.has_stock
            : available_medicines.length > 0,
        distance:
          typeof pharmacy.distance === 'string' ? pharmacy.distance : undefined,
        available_medicines,
        unavailable_medicines,
      };
    });
}

const mockNearbyHospitals: HospitalListing[] = [
  {
    name: 'Nabha Civil Hospital',
    doctors_available: true,
  },
  {
    name: 'Sood Nursing Home',
    doctors_available: false,
  },
];

export default function CitizenPage() {
  const { ping, isPoorConnection, isOffline } = useNetworkPing();
  const [activeExperience, setActiveExperience] = useState<ActiveExperience>(null);
  const [videoSessionKey, setVideoSessionKey] = useState(0);
  const [pharmacies, setPharmacies] = useState<PharmacyListing[]>([]);
  const [hasPrescriptionResults, setHasPrescriptionResults] = useState(false);
  const [hospitals, setHospitals] = useState<HospitalListing[]>([]);
  const [isScanningPrescription, setIsScanningPrescription] = useState(false);
  const [scanResultMessage, setScanResultMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resolvedExperience =
    isPoorConnection && activeExperience === 'video' ? 'audio' : activeExperience;

  const isRecorderOpen = resolvedExperience === 'audio';
  const isVideoConsultOpen = resolvedExperience === 'video';

  useEffect(() => {
    if (!auth || auth.currentUser) {
      return;
    }

    void signInAnonymously(auth).catch((error) => {
      console.error('Anonymous sign-in failed.', error);
    });
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchHospitals = async () => {
      try {
        const response = await fetch('/api/radar/nearby?type=hospital', {
          method: 'GET',
          cache: 'no-store',
        });

        if (!response.ok) {
          throw new Error(`Hospital radar request failed with status ${response.status}.`);
        }

        const payload = await response.json();
        const nextHospitals = Array.isArray(payload)
          ? payload
          : Array.isArray(payload.hospitals)
            ? payload.hospitals
            : [];

        if (!isMounted) {
          return;
        }

        setHospitals(
          nextHospitals
            .filter(
              (hospital): hospital is HospitalListing =>
                typeof hospital === 'object' &&
                hospital !== null &&
                typeof hospital.name === 'string' &&
                typeof hospital.doctors_available === 'boolean',
            )
            .map((hospital) => ({
              name: hospital.name,
              doctors_available: hospital.doctors_available,
              distance:
                typeof hospital.distance === 'string' ? hospital.distance : undefined,
            })),
        );
      } catch {
        if (!isMounted) {
          return;
        }

        setHospitals(mockNearbyHospitals);
      }
    };

    void fetchHospitals();

    return () => {
      isMounted = false;
    };
  }, []);

  const connectionLabel = isOffline
    ? 'Offline mode active'
    : ping === 0
      ? 'Checking your signal'
      : isPoorConnection
        ? 'Low bandwidth detected'
        : 'Live video available';

  const connectionDescription = isOffline
    ? 'Voice capture will keep working and can sync the moment your connection comes back.'
    : ping === 0
      ? 'Running a live network check to decide the safest triage path.'
      : isPoorConnection
        ? 'Latency is above the safe threshold, so the app is guiding you into the offline-friendly voice flow.'
        : 'Your connection is strong enough to start a real-time doctor consultation.';

  const statusPillClassName = isOffline
    ? 'bg-rose-500/15 text-rose-200'
    : isPoorConnection
      ? 'bg-amber-500/15 text-amber-200'
      : 'bg-emerald-500/15 text-emerald-200';

  const indicatorClassName = isOffline
    ? 'bg-rose-400'
    : isPoorConnection
      ? 'bg-amber-400'
      : 'bg-emerald-500';

  const pingLabel = isOffline ? 'Offline' : ping === 0 ? 'Measuring...' : `${ping} ms`;
  const recommendedMode = isPoorConnection ? 'Voice note mode' : 'Video consult mode';
  const pingPillLabel = isOffline
    ? '🔴 Offline'
    : ping === 0
      ? '🟡 Checking...'
      : isPoorConnection
        ? `🔴 ${ping}ms (Poor)`
        : `🟢 ${ping}ms`;

  const handlePrescriptionButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handlePrescriptionUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) {
      return;
    }

    setIsScanningPrescription(true);
    setScanResultMessage(null);
    setHasPrescriptionResults(false);
    setPharmacies([]);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile, selectedFile.name);

      const response = await fetch(
        'https://ablaze-tableful-unneeded.ngrok-free.dev/api/radar/prescription',
        {
          method: 'POST',
          headers: {
            'ngrok-skip-browser-warning': 'true',
          },
          body: formData,
        },
      );

      if (!response.ok) {
        throw new Error(`Prescription scan failed with status ${response.status}.`);
      }

      const payload = await response.json();
      const nextPharmacies = normalizePharmacyListings(
        Array.isArray(payload?.pharmacies) ? payload.pharmacies : payload,
      );

      setPharmacies(nextPharmacies);
      setHasPrescriptionResults(true);
      setIsScanningPrescription(false);
      setScanResultMessage(
        nextPharmacies.length > 0
          ? `Prescription analyzed. Found matches at ${nextPharmacies.length} nearby pharmacies.`
          : 'Prescription analyzed, but no nearby pharmacy matches were returned.',
      );
    } catch (error) {
      console.error('Unable to scan prescription.', error);
      setPharmacies([]);
      setHasPrescriptionResults(false);
      setIsScanningPrescription(false);
      setScanResultMessage('Unable to scan this prescription right now. Please try again.');
    }

    event.target.value = '';
  };

  const videoAction = {
    icon: Video,
    iconClassName: isPoorConnection ? 'text-slate-500' : 'text-cyan-400',
    iconSurfaceClassName: isPoorConnection ? 'bg-slate-950/60' : 'bg-slate-950/80',
    title: 'Talk to a Doctor Live',
    subtitle: 'Requires a strong internet connection.',
    detail: isPoorConnection
      ? 'Live consult is locked until your connection returns to a safe range.'
      : isVideoConsultOpen
        ? 'Camera is live below. Use the call controls to mute, hide video, or end the session.'
        : 'Best path for fast, face-to-face medical guidance right now.',
    badge: isPoorConnection
      ? 'Video Locked'
      : isVideoConsultOpen
        ? 'Consult Open'
        : 'Recommended Now',
    badgeClassName: isPoorConnection
      ? 'bg-slate-800/90 text-slate-400'
      : 'bg-cyan-400/15 text-cyan-200',
    warning: isPoorConnection ? 'Unavailable on slow networks.' : undefined,
    borderClassName: isPoorConnection
      ? 'border-slate-800 bg-slate-900/50'
      : isVideoConsultOpen
        ? 'border-cyan-300/60 bg-slate-900 hover:border-cyan-200/70'
        : 'border-cyan-400/40 bg-slate-900 hover:border-cyan-300/60',
    shadowClassName: isPoorConnection
      ? 'shadow-[0_18px_48px_-34px_rgba(15,23,42,0.88)]'
      : isVideoConsultOpen
        ? 'shadow-[0_26px_78px_-40px_rgba(34,211,238,0.42)] hover:shadow-[0_34px_90px_-44px_rgba(34,211,238,0.48)]'
        : 'shadow-[0_24px_70px_-36px_rgba(34,211,238,0.38)] hover:shadow-[0_32px_80px_-40px_rgba(34,211,238,0.45)]',
    disabled: isPoorConnection,
    active: isVideoConsultOpen,
    activeRingClassName: 'ring-cyan-300/40',
    onClick: isPoorConnection
      ? undefined
      : () => {
          setActiveExperience('video');
          setVideoSessionKey((currentKey) => currentKey + 1);
        },
  };

  const audioAction = {
    icon: isOffline ? CloudOff : Mic,
    iconClassName: 'text-amber-400',
    iconSurfaceClassName: 'bg-slate-950/80',
    title: 'Record your Symptoms',
    subtitle: 'Best for slow internet. We will analyze your voice instantly.',
    detail: isPoorConnection
      ? isOffline
        ? 'Offline-safe capture path enabled. Your note can sync when service returns.'
        : `Recommended because your latency is above ${POOR_CONNECTION_THRESHOLD_MS} ms.`
      : isRecorderOpen
        ? 'Recorder is open below. Capture the patient voice note and submit it to AI triage.'
        : 'Always available as a backup if your signal drops mid-session.',
    badge: isRecorderOpen ? 'Recorder Open' : isPoorConnection ? 'Recommended Now' : 'Backup Option',
    badgeClassName: isPoorConnection
      ? 'bg-amber-400/15 text-amber-200'
      : isRecorderOpen
        ? 'bg-amber-400/15 text-amber-200'
        : 'bg-slate-800 text-slate-300',
    borderClassName: isPoorConnection
      ? 'animate-pulse border-amber-400 bg-slate-900 hover:border-amber-300/65'
      : isRecorderOpen
        ? 'border-amber-400/60 bg-slate-900 hover:border-amber-300/70'
        : 'border-slate-800 bg-slate-900 hover:border-amber-400/50',
    shadowClassName: isPoorConnection
      ? 'shadow-[0_24px_70px_-36px_rgba(251,191,36,0.28)] hover:shadow-[0_32px_80px_-40px_rgba(251,191,36,0.35)]'
      : isRecorderOpen
        ? 'shadow-[0_24px_70px_-36px_rgba(251,191,36,0.24)] hover:shadow-[0_32px_80px_-40px_rgba(251,191,36,0.30)]'
        : 'shadow-[0_24px_60px_-32px_rgba(15,23,42,0.95)] hover:shadow-[0_28px_70px_-36px_rgba(217,119,6,0.32)]',
    active: isRecorderOpen,
    onClick: () => {
      setActiveExperience('audio');
    },
  };

  const videoExperience = (
    <div className="flex flex-col gap-4">
      <ActionCard {...videoAction} />

      {isVideoConsultOpen ? (
        <div className="rounded-[32px] border border-cyan-400/20 bg-slate-950/50 p-1 shadow-[0_24px_70px_-40px_rgba(34,211,238,0.24)]">
          <VideoConsult key={videoSessionKey} />
        </div>
      ) : null}
    </div>
  );

  const audioExperience = (
    <div className="flex flex-col gap-4">
      <ActionCard {...audioAction} />

      {isRecorderOpen ? (
        <div className="rounded-[32px] border border-amber-400/20 bg-slate-950/50 p-1 shadow-[0_24px_70px_-40px_rgba(251,191,36,0.22)]">
          <AudioRecorder />
        </div>
      ) : null}
    </div>
  );

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
          <section className="relative overflow-hidden rounded-[32px] border border-white/5 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-6 shadow-[0_30px_90px_-50px_rgba(34,211,238,0.45)] md:col-span-2 lg:col-span-3">
          <div className="absolute right-5 top-5">
            <span
              className={[
                'inline-flex items-center rounded-full px-3 py-1 text-[0.72rem] font-medium tracking-[0.08em]',
                isPoorConnection
                  ? 'bg-rose-500/15 text-rose-100 ring-1 ring-rose-400/25'
                  : 'bg-emerald-500/15 text-emerald-100 ring-1 ring-emerald-400/25',
              ].join(' ')}
            >
              {pingPillLabel}
            </span>
          </div>

          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3 pr-24">
              <span className="relative flex size-3">
                <span
                  className={[
                    'absolute inline-flex h-full w-full animate-ping rounded-full opacity-70',
                    indicatorClassName,
                  ].join(' ')}
                />
                <span
                  className={['relative inline-flex size-3 rounded-full', indicatorClassName].join(
                    ' ',
                  )}
                />
              </span>
              <span className="text-sm font-medium uppercase tracking-[0.24em] text-slate-300">
                {connectionLabel}
              </span>
              <span
                className={[
                  'inline-flex items-center rounded-full px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.2em]',
                  statusPillClassName,
                ].join(' ')}
              >
                {recommendedMode}
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="max-w-[12ch] text-4xl font-semibold tracking-tight text-slate-50 sm:text-[2.65rem]">
                Get Medical Help Now.
              </h1>
              <p className="max-w-sm text-sm leading-6 text-slate-400">
                {connectionDescription}
              </p>
            </div>
          </div>
          </section>

          <section className="grid grid-cols-2 gap-3 rounded-[28px] border border-white/5 bg-slate-900/70 p-4 backdrop-blur md:col-span-2 lg:col-span-1">
            <div className="rounded-2xl bg-slate-950/80 p-4">
              <div className="flex items-center gap-2 text-slate-300">
                {isOffline ? <WifiOff className="size-4" /> : <Wifi className="size-4" />}
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">Network</span>
              </div>
              <p className="mt-3 text-xl font-semibold text-slate-50">{pingLabel}</p>
            </div>

            <div className="rounded-2xl bg-slate-950/80 p-4">
              <p className="text-xs uppercase tracking-[0.22em] text-slate-500">Routing</p>
              <p className="mt-3 flex items-center gap-2 text-xl font-semibold text-slate-50">
                {isPoorConnection ? (
                  <AudioLines className="size-5 text-amber-400" />
                ) : (
                  <Video className="size-5 text-cyan-400" />
                )}
                {isPoorConnection ? 'Voice' : 'Video'}
              </p>
            </div>
          </section>

          {isPoorConnection ? (
            <>
              <div className="flex flex-col gap-4 md:col-span-1 lg:col-span-1">{audioExperience}</div>
              <div className="flex flex-col gap-4 md:col-span-1 lg:col-span-1">
                <ActionCard {...videoAction} />
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-4 md:col-span-1 lg:col-span-1">{videoExperience}</div>
              <div className="flex flex-col gap-4 md:col-span-1 lg:col-span-1">{audioExperience}</div>
            </>
          )}

          <section className="rounded-[28px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-42px_rgba(34,211,238,0.18)] md:col-span-2 lg:col-span-2">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-cyan-300">
                    <MapPin className="size-5 text-cyan-400" />
                    <h2 className="text-lg font-semibold tracking-tight text-slate-50">
                      Medical Prescription Analyzer
                    </h2>
                  </div>
                  <p className="text-sm leading-6 text-slate-400">
                    Scan a handwritten prescription and quickly check which nearby
                    pharmacies with your medicines in stock.
                  </p>
                </div>

                <div className="shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePrescriptionUpload}
                  />

                  <button
                    type="button"
                    onClick={handlePrescriptionButtonClick}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-medium text-slate-50 transition-all duration-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-200/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                  >
                    <Camera className="size-4" />
                    Scan Prescription
                  </button>
                </div>
              </div>

              {isScanningPrescription ? (
                <div className="flex items-center gap-3 rounded-2xl border border-cyan-400/20 bg-slate-950/70 px-4 py-3 text-sm text-slate-200">
                  <Loader2 className="size-4 animate-spin text-cyan-400" />
                  <span>Scanning Prescription...</span>
                </div>
              ) : scanResultMessage ? (
                <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-200">
                  {scanResultMessage}
                </div>
              ) : null}

              <div className="space-y-3">
                {hasPrescriptionResults
                  ? pharmacies.slice(0, 2).map((pharmacy, index) => (
                  <div
                    key={`${pharmacy.name}-${index}`}
                    className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-base font-semibold text-slate-50">
                          {pharmacy.name}
                        </p>
                        <div className="mt-3 space-y-2">
                          <p className="text-sm text-emerald-200">
                            ✅ Available: {pharmacy.available_medicines.join(', ')}
                          </p>
                          {pharmacy.unavailable_medicines.length > 0 ? (
                            <p className="text-sm text-rose-200">
                              ❌ Out of Stock: {pharmacy.unavailable_medicines.join(', ')}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                    ))
                  : null}
              </div>
            </div>
          </section>

          <section className="rounded-[28px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-42px_rgba(34,211,238,0.18)] md:col-span-2 lg:col-span-1">
            <div className="flex flex-col gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-cyan-300">
                  <MapPin className="size-5 text-cyan-400" />
                  <h2 className="text-lg font-semibold tracking-tight text-slate-50">
                    Nearby Hospitals - Nabha Region
                  </h2>
                </div>
                <p className="text-sm leading-6 text-slate-400">
                  Live tracking of hospital availability and emergency capacity.
                </p>
              </div>

              <div className="space-y-3">
                {hospitals.slice(0, 3).map((hospital, index) => (
                  <div
                    key={`${hospital.name}-${index}`}
                    className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-base font-semibold text-slate-50">
                          {hospital.name}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <span
                          className={[
                            'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium',
                            hospital.doctors_available
                              ? 'bg-emerald-500/15 text-emerald-200'
                              : 'bg-amber-500/15 text-amber-200',
                          ].join(' ')}
                        >
                          <span
                            className={[
                              'size-2 rounded-full',
                              hospital.doctors_available ? 'bg-emerald-400' : 'bg-amber-400',
                            ].join(' ')}
                          />
                          {hospital.doctors_available
                            ? '🟢 Doctors Available - Ready for Triage'
                            : '🟡 High Capacity - Routing elsewhere...'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-[28px] border border-white/5 bg-slate-900/60 p-5 backdrop-blur md:col-span-2 lg:col-span-3">
            <p className="text-sm leading-6 text-slate-400">
              We re-check your connection every 3 seconds and automatically lock the
              live video route if latency crosses {POOR_CONNECTION_THRESHOLD_MS} ms or
              the browser goes offline. Voice capture stays available as the
              low-bandwidth fallback, and tapping either card now opens the matching
              live experience directly in this screen.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
