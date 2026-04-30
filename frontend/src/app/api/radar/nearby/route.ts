import { NextRequest, NextResponse } from 'next/server';

const RADAR_API_BASE_URL =
  process.env.NEXT_PUBLIC_TRIAGE_API_BASE_URL ??
  'https://ablaze-tableful-unneeded.ngrok-free.dev';

const fallbackPharmacies = [
  {
    name: 'City Care Pharmacy',
    has_stock: true,
    distance: '0.5km',
  },
  {
    name: 'Village Health Meds',
    has_stock: false,
    distance: '2.1km',
  },
];

const fallbackHospitals = [
  {
    name: 'Nabha Civil Hospital',
    doctors_available: true,
    distance: '1.4km',
  },
  {
    name: 'City Care Emergency Centre',
    doctors_available: false,
    distance: '3.2km',
  },
];

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('type');
  const upstreamUrl = new URL('/api/radar/nearby', RADAR_API_BASE_URL);
  const fallbackPayload =
    type === 'pharmacy'
      ? fallbackPharmacies
      : type === 'hospital'
        ? fallbackHospitals
        : [];

  if (type) {
    upstreamUrl.searchParams.set('type', type);
  }

  try {
    const response = await fetch(upstreamUrl.toString(), {
      headers: {
        'ngrok-skip-browser-warning': 'true',
      },
      cache: 'no-store',
    });

    const bodyText = await response.text();
    const contentType = response.headers.get('content-type') ?? 'application/json';

    if (
      !response.ok ||
      contentType.includes('text/html') ||
      bodyText.includes('ERR_NGROK_3200')
    ) {
      if (fallbackPayload.length > 0) {
        return NextResponse.json(fallbackPayload, {
          status: 200,
          headers: {
            'X-Radar-Source': 'fallback',
          },
        });
      }
    }

    return new NextResponse(bodyText, {
      status: response.status,
      headers: {
        'Content-Type': contentType,
      },
    });
  } catch (error) {
    if (fallbackPayload.length > 0) {
      return NextResponse.json(fallbackPayload, {
        status: 200,
        headers: {
          'X-Radar-Source': 'fallback',
        },
      });
    }

    return NextResponse.json(
      {
        error: 'Unable to reach the radar service.',
        details: error instanceof Error ? error.message : 'Unknown upstream failure.',
      },
      { status: 502 },
    );
  }
}
