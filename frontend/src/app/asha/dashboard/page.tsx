 'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  MapPin,
  PackageX,
  Play,
  Plus,
  RadioTower,
} from 'lucide-react';

type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

type LiveTriagePatient = {
  id: string;
  risk_card: {
    patient_summary: string;
    suspected_risk_level: RiskLevel;
    symptoms: string[];
  };
};

type LivePharmacy = {
  name: string;
  has_stock: boolean;
};

type HospitalListing = {
  name: string;
  doctors_available: boolean;
};

const LIVE_API_BASE_URL = 'https://ablaze-tableful-unneeded.ngrok-free.dev';
const QUEUE_ENDPOINT = `${LIVE_API_BASE_URL}/api/triage/queue`;
const PHARMACY_ENDPOINT = `${LIVE_API_BASE_URL}/api/radar/nearby?type=pharmacy`;
const HOSPITAL_ENDPOINT = `${LIVE_API_BASE_URL}/api/radar/nearby?type=hospital`;

const riskStyles: Record<
  RiskLevel,
  {
    cardBorder: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  HIGH: {
    cardBorder: 'border-rose-500/70',
    badgeClass: 'bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/25',
    dotClass: 'bg-rose-400',
  },
  MEDIUM: {
    cardBorder: 'border-amber-500/70',
    badgeClass: 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/25',
    dotClass: 'bg-amber-400',
  },
  LOW: {
    cardBorder: 'border-emerald-500/70',
    badgeClass: 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/25',
    dotClass: 'bg-emerald-400',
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

function getCollection(payload: unknown, keys: string[]) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (typeof payload !== 'object' || payload === null) {
    return [];
  }

  const record = payload as Record<string, unknown>;

  for (const key of keys) {
    const value = record[key];

    if (Array.isArray(value)) {
      return value;
    }
  }

  return [];
}

function MedicineStatus({
  label,
  inStock,
}: {
  label: string;
  inStock: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/5 bg-slate-950/80 px-3 py-3">
      <span className="text-sm text-slate-300">{label}</span>
      {inStock ? (
        <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-emerald-300">
          <span className="size-2 rounded-full bg-emerald-400" />
          In stock
        </span>
      ) : (
        <span className="inline-flex items-center gap-2 rounded-full bg-rose-500/15 px-2.5 py-1 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-rose-200">
          <PackageX className="size-3.5" />
          OUT OF STOCK
        </span>
      )}
    </div>
  );
}

export default function AshaDashboardPage() {
  const [triageQueue, setTriageQueue] = useState<LiveTriagePatient[]>([]);
  const [pharmacyRadar, setPharmacyRadar] = useState<LivePharmacy[]>([]);
  const [hospitals, setHospitals] = useState<HospitalListing[]>([]);

  useEffect(() => {
    const fetchTriageQueue = async () => {
      try {
        const res = await fetch(QUEUE_ENDPOINT, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'ngrok-skip-browser-warning': 'true',
          },
        });

        if (!res.ok) {
          throw new Error(`Queue request failed with status ${res.status}.`);
        }

        const data = await res.json();
        const nextQueue = getCollection(data, ['queue', 'patients', 'items', 'data', 'results'])
          .filter(
            (patient): patient is Record<string, unknown> =>
              typeof patient === 'object' && patient !== null,
          )
          .map((patient, index) => {
            const riskCard =
              typeof patient.risk_card === 'object' && patient.risk_card !== null
                ? (patient.risk_card as Record<string, unknown>)
                : {};

            return {
              id:
                typeof patient.id === 'string'
                  ? patient.id
                  : typeof patient.patient_id === 'string'
                    ? patient.patient_id
                    : `patient-${index + 1}`,
              risk_card: {
                patient_summary:
                  typeof riskCard.patient_summary === 'string'
                    ? riskCard.patient_summary
                    : '',
                suspected_risk_level: normalizeRiskLevel(riskCard.suspected_risk_level),
                symptoms: normalizeSymptoms(riskCard.symptoms),
              },
            };
          })
          .filter((patient) => patient.risk_card.patient_summary.trim().length > 0);

        setTriageQueue(nextQueue);
      } catch {
        setTriageQueue([]);
      }
    };

    const fetchPharmacies = async () => {
      try {
        const res = await fetch(PHARMACY_ENDPOINT, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'ngrok-skip-browser-warning': 'true',
          },
        });

        if (!res.ok) {
          throw new Error(`Pharmacy request failed with status ${res.status}.`);
        }

        const data = await res.json();
        const nextPharmacies = getCollection(data, ['pharmacies', 'items', 'data', 'results'])
          .filter(
            (pharmacy): pharmacy is Record<string, unknown> =>
              typeof pharmacy === 'object' && pharmacy !== null && typeof pharmacy.name === 'string',
          )
          .map((pharmacy) => ({
            name: pharmacy.name as string,
            has_stock:
              typeof pharmacy.has_stock === 'boolean'
                ? pharmacy.has_stock
                : typeof pharmacy.stock_paracetamol === 'boolean'
                  ? pharmacy.stock_paracetamol
                  : true,
          }));

        setPharmacyRadar(nextPharmacies);
      } catch {
        setPharmacyRadar([]);
      }
    };

    const fetchHospitals = async () => {
      try {
        const res = await fetch(HOSPITAL_ENDPOINT, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'ngrok-skip-browser-warning': 'true',
          },
        });

        if (!res.ok) {
          throw new Error(`Hospital request failed with status ${res.status}.`);
        }

        const data = await res.json();
        const nextHospitals = getCollection(data, ['hospitals', 'items', 'data', 'results']);

        setHospitals(
          nextHospitals.filter(
            (hospital): hospital is HospitalListing =>
              typeof hospital === 'object' &&
              hospital !== null &&
              typeof hospital.name === 'string' &&
              typeof hospital.doctors_available === 'boolean',
            ),
        );
      } catch {
        setHospitals([]);
      }
    };

    void fetchTriageQueue();
    void fetchPharmacies();
    void fetchHospitals();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-50 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="rounded-[32px] border border-slate-800 bg-slate-900/90 p-5 shadow-[0_28px_90px_-50px_rgba(34,211,238,0.28)] sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-4">
              <Link
                href="/asha"
                className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-slate-200"
              >
                <ArrowLeft className="size-4" />
                Back to login
              </Link>

              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/15 bg-cyan-400/5 px-4 py-2 text-xs font-medium uppercase tracking-[0.28em] text-cyan-200/80">
                  <Activity className="size-4" />
                  Field Operations
                </div>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
                    ASHA Operational Hub
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">
                    Coordinate live triage decisions, escalate high-risk patients,
                    and monitor medicine availability from one unified command center.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-cyan-500 px-5 py-4 text-sm font-semibold text-slate-950 transition-all duration-200 hover:-translate-y-0.5 hover:bg-cyan-400"
            >
              <Plus className="size-4" />
              New Assisted Triage
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(280px,0.25fr)_minmax(0,0.75fr)]">
          <aside className="flex flex-col gap-6">
            <section className="rounded-[32px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-48px_rgba(59,130,246,0.22)] sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.28em] text-cyan-300/80">
                    Pharmacy Radar
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                    Live Pharmacy Radar
                  </h2>
                </div>
                <div className="flex size-12 items-center justify-center rounded-2xl border border-cyan-400/15 bg-slate-950 text-cyan-300">
                  <RadioTower className="size-5" />
                </div>
              </div>

              <div className="mt-6 space-y-4">
                {pharmacyRadar.length > 0 ? (
                  pharmacyRadar.map((pharmacy) => (
                    <section
                      key={pharmacy.name}
                      className="rounded-[28px] border border-slate-800 bg-slate-950/70 p-4"
                    >
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <h3 className="text-base font-semibold text-slate-100">{pharmacy.name}</h3>
                        <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-slate-300">
                          Live
                        </span>
                      </div>

                      <div className="space-y-3">
                        <MedicineStatus label="Essential medicines" inStock={pharmacy.has_stock} />
                      </div>
                    </section>
                  ))
                ) : (
                  <div className="rounded-[28px] border border-slate-800 bg-slate-950/70 px-4 py-5 text-sm text-slate-400">
                    No pharmacies found
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-[32px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-48px_rgba(34,211,238,0.18)] sm:p-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-cyan-300">
                  <MapPin className="size-5 text-cyan-400" />
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
                    Nearby Hospitals - Nabha Region
                  </h2>
                </div>
                <p className="text-sm leading-7 text-slate-400">
                  Live tracking of hospital availability and emergency capacity.
                </p>
              </div>

              <div className="mt-6 space-y-4">
                {hospitals.length > 0 ? (
                  hospitals.slice(0, 2).map((hospital) => (
                    <div
                      key={hospital.name}
                      className="rounded-[28px] border border-slate-800 bg-slate-950/70 p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-base font-semibold text-slate-100">
                          {hospital.name}
                        </p>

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
                  ))
                ) : (
                  <div className="rounded-[28px] border border-slate-800 bg-slate-950/70 px-4 py-5 text-sm text-slate-400">
                    Syncing hospital availability from the live radar...
                  </div>
                )}
              </div>
            </section>
          </aside>

          <section className="rounded-[32px] border border-slate-800 bg-slate-900 p-5 shadow-[0_24px_70px_-48px_rgba(14,165,233,0.18)] sm:p-6">
            <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-cyan-300/80">
                  Active Triage Queue
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                  Active Triage Queue
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-400">
                  Review AI-assisted summaries, risk classifications, and symptom clusters
                  before escalating cases to a doctor.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm text-slate-300">
                {triageQueue.length} active patients
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {triageQueue.length > 0 ? (
                triageQueue.map((patient) => {
                  const styles = riskStyles[patient.risk_card.suspected_risk_level];

                  return (
                    <article
                      key={patient.id}
                      className={[
                        'rounded-[28px] border bg-slate-950/70 p-5 transition-transform duration-200 hover:-translate-y-0.5',
                        styles.cardBorder,
                      ].join(' ')}
                    >
                      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center gap-3">
                            <span
                              className={[
                                'inline-flex items-center gap-2 rounded-full px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.2em]',
                                styles.badgeClass,
                              ].join(' ')}
                            >
                              <span className={['size-2 rounded-full', styles.dotClass].join(' ')} />
                              {patient.risk_card.suspected_risk_level} risk
                            </span>

                            <span className="rounded-full bg-slate-800 px-3 py-1 text-[0.68rem] font-medium uppercase tracking-[0.2em] text-slate-300">
                              Voice note received
                            </span>
                          </div>

                          <p className="max-w-3xl text-base leading-7 text-slate-100">
                            {patient.risk_card.patient_summary}
                          </p>

                          <div className="flex flex-wrap gap-2">
                            {patient.risk_card.symptoms.map((symptom) => (
                              <span
                                key={`${patient.id}-${symptom}`}
                                className="rounded-full border border-white/5 bg-slate-900 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-slate-300"
                              >
                                {symptom}
                              </span>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-medium text-slate-200 transition-all duration-200 hover:border-cyan-400/40 hover:text-cyan-200"
                        >
                          <Play className="size-4 fill-current" />
                          Play Audio
                        </button>
                      </div>
                    </article>
                  );
                })
              ) : (
                <div className="rounded-[28px] border border-slate-800 bg-slate-950/70 px-4 py-5 text-sm text-slate-400">
                  No active patients
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
