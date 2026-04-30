'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  Building2,
  CheckCircle2,
  CircleAlert,
  Loader2,
  RefreshCw,
  Stethoscope,
  Users,
  Video,
} from 'lucide-react';

type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

type DoctorQueueItem = {
  id: string;
  patient_summary: string;
  suspected_risk_level: RiskLevel;
  symptoms: string[];
  video_consult_url?: null | string;
};

type FacilityHospital = {
  name: string;
  doctors_available: boolean;
  distance?: string;
};

type ApiRecord = Record<string, unknown>;

const TRIAGE_API_BASE_URL =
  process.env.NEXT_PUBLIC_TRIAGE_API_BASE_URL ??
  'https://ablaze-tableful-unneeded.ngrok-free.dev';
const TRIAGE_QUEUE_ENDPOINT = `${TRIAGE_API_BASE_URL}/api/triage/queue`;
const TRIAGE_ASSIGN_ROOM_ENDPOINT = `${TRIAGE_API_BASE_URL}/api/triage/assign-room`;

const riskStyles: Record<
  RiskLevel,
  {
    borderClassName: string;
    badgeClassName: string;
    dotClassName: string;
  }
> = {
  HIGH: {
    borderClassName: 'border-rose-500/60',
    badgeClassName: 'bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/25',
    dotClassName: 'bg-rose-400',
  },
  MEDIUM: {
    borderClassName: 'border-amber-500/60',
    badgeClassName: 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/25',
    dotClassName: 'bg-amber-400',
  },
  LOW: {
    borderClassName: 'border-emerald-500/60',
    badgeClassName: 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/25',
    dotClassName: 'bg-emerald-400',
  },
};

function normalizeRiskLevel(value: unknown): RiskLevel {
  if (typeof value !== 'string') {
    return 'LOW';
  }

  const normalized = value.trim().toUpperCase();

  if (normalized === 'HIGH' || normalized === 'MEDIUM' || normalized === 'LOW') {
    return normalized;
  }

  return 'LOW';
}

function normalizeSymptoms(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
  }

  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function getString(record: ApiRecord, keys: string[], fallback = '') {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === 'string' && value.trim()) {
      return value;
    }
  }

  return fallback;
}

function getQueueArray(payload: unknown): ApiRecord[] {
  if (Array.isArray(payload)) {
    return payload.filter(
      (item): item is ApiRecord => typeof item === 'object' && item !== null,
    );
  }

  if (typeof payload !== 'object' || payload === null) {
    return [];
  }

  const container = payload as Record<string, unknown>;
  const candidates = [
    container.queue,
    container.data,
    container.items,
    container.results,
    container.patients,
    container.cards,
    container.records,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter(
        (item): item is ApiRecord => typeof item === 'object' && item !== null,
      );
    }
  }

  return [];
}

function normalizeQueue(payload: unknown): DoctorQueueItem[] {
  return getQueueArray(payload).map((record, index) => {
    const riskCard =
      typeof record.risk_card === 'object' && record.risk_card !== null
        ? (record.risk_card as ApiRecord)
        : {};

    return {
      id: getString(record, ['id', 'patient_id', 'case_id', 'triage_id'], `patient-${index + 1}`),
      patient_summary: getString(
        riskCard,
        ['patient_summary'],
        getString(record, ['patient_summary', 'summary', 'patientSummary']),
      ),
      suspected_risk_level: normalizeRiskLevel(
        riskCard.suspected_risk_level ??
          record.suspected_risk_level ??
          record.risk_level ??
          record.risk,
      ),
      symptoms: normalizeSymptoms(riskCard.symptoms ?? record.symptoms),
      video_consult_url: getString(
        record,
        ['video_consult_url', 'video_room_url', 'call_link', 'consult_link'],
        '',
      ) || null,
    };
  });
}

export default function DoctorDashboardPage() {
  const [queue, setQueue] = useState<DoctorQueueItem[]>([]);
  const [facilityHospital, setFacilityHospital] = useState<FacilityHospital | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [linkingPatientId, setLinkingPatientId] = useState('');
  const [successPatientId, setSuccessPatientId] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const patientCounts = useMemo(() => {
    return {
      total: queue.length,
      high: queue.filter((patient) => patient.suspected_risk_level === 'HIGH').length,
      medium: queue.filter((patient) => patient.suspected_risk_level === 'MEDIUM').length,
      low: queue.filter((patient) => patient.suspected_risk_level === 'LOW').length,
    };
  }, [queue]);

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(TRIAGE_QUEUE_ENDPOINT, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          'ngrok-skip-browser-warning': 'true',
        },
      });

      if (!response.ok) {
        throw new Error(`Queue request failed with status ${response.status}.`);
      }

      const payload = await response.json();
      const nextQueue = normalizeQueue(payload).filter(
        (patient) => patient.patient_summary.trim().length > 0,
      );

      setQueue(nextQueue);
      setLastSyncedAt(new Date());
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to load the triage queue right now.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchFacilityHospital = async () => {
      try {
        const response = await fetch('/api/radar/nearby?type=hospital', {
          method: 'GET',
          cache: 'no-store',
        });

        if (!response.ok) {
          throw new Error(`Facility radar request failed with status ${response.status}.`);
        }

        const payload = await response.json();
        const hospitals = Array.isArray(payload)
          ? payload
          : Array.isArray(payload.hospitals)
            ? payload.hospitals
            : [];

        const firstHospital = hospitals.find(
          (hospital): hospital is FacilityHospital =>
            typeof hospital === 'object' &&
            hospital !== null &&
            typeof hospital.name === 'string' &&
            typeof hospital.doctors_available === 'boolean',
        );

        if (!isMounted) {
          return;
        }

        setFacilityHospital(
          firstHospital
            ? {
                name: firstHospital.name,
                doctors_available: firstHospital.doctors_available,
                distance:
                  typeof firstHospital.distance === 'string'
                    ? firstHospital.distance
                    : undefined,
              }
            : null,
        );
      } catch (caughtError) {
        console.error('Unable to load facility overview.', caughtError);
      }
    };

    void fetchFacilityHospital();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const queueBootstrapId = window.setTimeout(() => {
      void loadQueue();
    }, 0);

    return () => {
      window.clearTimeout(queueBootstrapId);
    };
  }, [loadQueue]);

  const handleInitiateConsult = async (
    patient: DoctorQueueItem,
    videoRoomUrl: string,
  ) => {
    setLinkingPatientId(patient.id);
    setSuccessPatientId('');
    setError('');

    try {
      const response = await fetch(TRIAGE_ASSIGN_ROOM_ENDPOINT, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          patient_id: patient.id,
          patient_summary: patient.patient_summary,
          video_consult_url: videoRoomUrl,
        }),
      });

      if (!response.ok) {
        throw new Error(`Video link update failed with status ${response.status}.`);
      }

      await response.json().catch(() => null);

      setQueue((currentQueue) =>
        currentQueue.map((currentPatient) =>
          currentPatient.id === patient.id
            ? { ...currentPatient, video_consult_url: videoRoomUrl }
            : currentPatient,
        ),
      );
      setSuccessPatientId(patient.id);
      setLastSyncedAt(new Date());
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to attach the consult link to this patient.',
      );
    } finally {
      setLinkingPatientId('');
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-50 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="rounded-[32px] border border-slate-800 bg-slate-900/90 p-5 shadow-[0_28px_90px_-50px_rgba(34,211,238,0.28)] sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-4">
              <Link
                href="/doctor"
                className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-slate-200"
              >
                <ArrowLeft className="size-4" />
                Back to doctor login
              </Link>

              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/15 bg-cyan-400/5 px-4 py-2 text-xs font-medium uppercase tracking-[0.28em] text-cyan-200/80">
                  <Stethoscope className="size-4" />
                  Provider Console
                </div>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
                    Med-Triage Provider Hub
                  </h1>
                  <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-400 sm:text-base">
                    Review AI triage cards as they arrive from the voice pipeline,
                    escalate the highest-risk patients first, and push a video room
                    link back into the citizen experience in one click.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                void loadQueue();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-950/80 px-5 py-4 text-sm font-semibold text-slate-100 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:text-cyan-200"
            >
              <RefreshCw className={['size-4', isLoading ? 'animate-spin' : ''].join(' ')} />
              Refresh Queue
            </button>
          </div>
        </header>

        <section className="rounded-[32px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-48px_rgba(34,211,238,0.16)] sm:p-6">
          <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.28em] text-cyan-300/80">
                Live Facility Overview
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                Facility Capacity Status
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-400">
                Current load view for the active Nabha-region facility, combining the
                hospital radar feed with the live triage queue.
              </p>
            </div>

            <div className="rounded-[24px] border border-slate-800 bg-slate-950/80 px-4 py-4">
              <div className="flex items-start gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl border border-cyan-400/15 bg-cyan-400/5 text-cyan-300">
                  <Building2 className="size-5" />
                </div>
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                    Current Facility
                  </p>
                  <p className="text-sm font-semibold text-slate-100">
                    {facilityHospital?.name ?? 'Syncing facility radar...'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    {facilityHospital?.distance ? (
                      <span>{facilityHospital.distance} from citizen origin</span>
                    ) : (
                      <span>Using the closest available hospital from the radar feed</span>
                    )}
                    {facilityHospital ? (
                      <span
                        className={[
                          'inline-flex items-center gap-2 rounded-full px-2.5 py-1 font-medium',
                          facilityHospital.doctors_available
                            ? 'bg-emerald-500/15 text-emerald-200'
                            : 'bg-amber-500/15 text-amber-200',
                        ].join(' ')}
                      >
                        <span
                          className={[
                            'size-2 rounded-full',
                            facilityHospital.doctors_available
                              ? 'bg-emerald-400'
                              : 'bg-amber-400',
                          ].join(' ')}
                        />
                        {facilityHospital.doctors_available
                          ? 'Doctors available'
                          : 'High capacity'}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[28px] border border-slate-800 bg-slate-950/70 p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                  Active Patients
                </p>
                <Users className="size-4 text-cyan-300" />
              </div>
              <p className="mt-3 text-3xl font-semibold text-slate-50">{patientCounts.total}</p>
              <p className="mt-2 text-sm text-slate-400">Total cases in the live queue</p>
            </div>

            <div className="rounded-[28px] border border-rose-500/30 bg-slate-950/70 p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-[0.24em] text-rose-300/80">
                  High Risk
                </p>
                <CircleAlert className="size-4 text-rose-300" />
              </div>
              <p className="mt-3 text-3xl font-semibold text-slate-50">{patientCounts.high}</p>
              <p className="mt-2 text-sm text-slate-400">Immediate escalation candidates</p>
            </div>

            <div className="rounded-[28px] border border-amber-500/30 bg-slate-950/70 p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-[0.24em] text-amber-300/80">
                  Medium Risk
                </p>
                <Activity className="size-4 text-amber-300" />
              </div>
              <p className="mt-3 text-3xl font-semibold text-slate-50">
                {patientCounts.medium}
              </p>
              <p className="mt-2 text-sm text-slate-400">Cases needing near-term review</p>
            </div>

            <div className="rounded-[28px] border border-emerald-500/30 bg-slate-950/70 p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-[0.24em] text-emerald-300/80">
                  Low Risk
                </p>
                <CheckCircle2 className="size-4 text-emerald-300" />
              </div>
              <p className="mt-3 text-3xl font-semibold text-slate-50">{patientCounts.low}</p>
              <p className="mt-2 text-sm text-slate-400">Stable cases pending follow-up</p>
            </div>
          </div>
        </section>

        <section className="rounded-[32px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-48px_rgba(14,165,233,0.18)] sm:p-6">
          <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.28em] text-cyan-300/80">
                Patient Queue
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                AI Triage Queue
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-400">
                Each card is sourced from the live backend queue and highlights the
                patient summary, risk level, and extracted symptoms.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm text-slate-300">
              {lastSyncedAt
                ? `Last synced ${lastSyncedAt.toLocaleTimeString()}`
                : 'Waiting for first sync'}
            </div>
          </div>

          {error ? (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-4 text-sm text-rose-200">
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              <p>{error}</p>
            </div>
          ) : null}

          {isLoading ? (
            <div className="mt-6 flex items-center justify-center gap-3 rounded-[28px] border border-slate-800 bg-slate-950/60 px-5 py-12 text-slate-300">
              <Loader2 className="size-5 animate-spin text-cyan-300" />
              Loading patient queue...
            </div>
          ) : queue.length === 0 ? (
            <div className="mt-6 rounded-[28px] border border-slate-800 bg-slate-950/60 px-5 py-12 text-center">
              <p className="text-lg font-medium text-slate-100">No patient cards yet</p>
              <p className="mt-2 text-sm leading-7 text-slate-400">
                Once the audio triage backend saves new cases, they will appear here
                automatically on the next refresh.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
              {queue.map((patient) => {
                const riskStyle = riskStyles[patient.suspected_risk_level];
                const isLinking = linkingPatientId === patient.id;
                const isSuccess = successPatientId === patient.id;
                const videoRoomUrl = `https://meet.jit.si/skynix-triage-${patient.id}`;

                return (
                  <article
                    key={patient.id}
                    className={[
                      'rounded-[28px] border bg-slate-950/70 p-5 transition-transform duration-200 hover:-translate-y-0.5',
                      riskStyle.borderClassName,
                    ].join(' ')}
                  >
                    <div className="flex flex-col gap-5">
                      <div className="flex flex-wrap items-center gap-3">
                        <span
                          className={[
                            'inline-flex items-center gap-2 rounded-full px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.2em]',
                            riskStyle.badgeClassName,
                          ].join(' ')}
                        >
                          <span
                            className={['size-2 rounded-full', riskStyle.dotClassName].join(' ')}
                          />
                          {patient.suspected_risk_level} risk
                        </span>

                        {patient.video_consult_url ? (
                          <span className="rounded-full bg-cyan-400/15 px-3 py-1 text-[0.68rem] font-medium uppercase tracking-[0.18em] text-cyan-200">
                            Call link live
                          </span>
                        ) : null}
                      </div>

                      <p className="text-base leading-7 text-slate-100">
                        {patient.patient_summary}
                      </p>

                      <div className="flex flex-wrap gap-2">
                        {patient.symptoms.length > 0 ? (
                          patient.symptoms.map((symptom) => (
                            <span
                              key={`${patient.id}-${symptom}`}
                              className="rounded-full border border-white/5 bg-slate-900 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-slate-300"
                            >
                              {symptom}
                            </span>
                          ))
                        ) : (
                          <span className="rounded-full border border-white/5 bg-slate-900 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                            No symptoms parsed
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-sm text-slate-400">
                          {patient.video_consult_url ? (
                            <span className="inline-flex items-center gap-2 text-emerald-300">
                              <CheckCircle2 className="size-4" />
                              Citizen join link updated
                            </span>
                          ) : (
                            'Ready to initiate a live video consult.'
                          )}
                        </div>

                        <a
                          href={videoRoomUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            void handleInitiateConsult(patient, videoRoomUrl);
                          }}
                          className={[
                            'inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition-all duration-200',
                            isLinking
                              ? 'cursor-not-allowed bg-cyan-500/70 text-slate-950'
                              : 'bg-cyan-400 text-slate-950 hover:-translate-y-0.5 hover:bg-cyan-300',
                          ].join(' ')}
                        >
                          {isLinking ? (
                            <>
                              <Loader2 className="size-4 animate-spin" />
                              Linking Room...
                            </>
                          ) : (
                            <>
                              <Video className="size-4" />
                              🎥 Join Emergency Video Room
                            </>
                          )}
                        </a>
                      </div>

                      {isSuccess ? (
                        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                          Video room opened and patient record updated with the consult link.
                        </div>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
