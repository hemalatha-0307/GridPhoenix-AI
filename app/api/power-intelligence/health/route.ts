import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Check local services
    const services = [
      { name: 'Express Backend', url: 'http://localhost:5000/api/health' },
      { name: 'ML Service', url: 'http://localhost:8000/health' },
      { name: 'RL Service', url: 'http://localhost:8001/health' }
    ];

    const results = await Promise.all(
      services.map(async (s) => {
        try {
          const res = await fetch(s.url, { signal: AbortSignal.timeout(2000) });
          return { name: s.name, status: res.ok ? 'online' : 'offline', data: res.ok ? await res.json() : null };
        } catch (e) {
          return { name: s.name, status: 'offline', error: (e as Error).message };
        }
      })
    );

    return NextResponse.json({
      status: 'integrated',
      timestamp: new Date().toISOString(),
      services: results
    });
  } catch (error) {
    return NextResponse.json({ status: 'error', message: (error as Error).message }, { status: 500 });
  }
}
