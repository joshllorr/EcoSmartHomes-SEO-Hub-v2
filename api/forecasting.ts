import type { VercelRequest, VercelResponse } from '@vercel/node';

export interface ServerlessRetrofitForecast {
  generatedAt: number;
  horizonMonths: number;
  runCount: number;
  recalibrated: boolean;
  demandForecast: Record<string, number>;
  upgradeForecast: Record<string, number>;
  techAdoptionForecast: Record<string, number>;
  contractorCapacityForecast: {
    elite: number;
    strong: number;
    risky: number;
  };
  avgApprovalTimeForecastDays: number;
  avgInstallationTimeForecastDays: number;
  carbonOffsetForecastTonnes: number;
  savingsForecastEuro: number;
  bottleneckRisk: {
    contractorShortage: number;
    berAssessorShortage: number;
    seaiQueuePressure: number;
  };
}

const RECALIBRATION_DELTAS = [0, 0.025, -0.018, 0.042, -0.029, 0.035];

export function computeRetrofitForecast(
  rawMonths: number,
  options?: { rerun?: boolean; runCount?: number },
): ServerlessRetrofitForecast {
  const parsed = Number.isFinite(rawMonths) ? Math.round(rawMonths) : 6;
  const months = Math.min(36, Math.max(1, parsed));
  const runCount = Math.max(1, Math.round(options?.runCount ?? 1));
  const recalibrated = Boolean(options?.rerun);

  const delta =
    recalibrated && runCount >= 1
      ? RECALIBRATION_DELTAS[
          (Math.max(0, runCount - 2) % (RECALIBRATION_DELTAS.length - 1)) + 1
        ]
      : 0;
  const growthFactor = (1 + months * 0.03) * (1 + delta);
  const horizonRatio = (months - 6) / 6;

  const clampRisk = (val: number) => Math.min(98, Math.max(5, Math.round(val)));

  return {
    generatedAt: Date.now(),
    horizonMonths: months,
    runCount,
    recalibrated,
    demandForecast: {
      Limerick: Math.round(42 * growthFactor),
      Cork: Math.round(36 * growthFactor),
      Clare: Math.round(22 * growthFactor),
      Kerry: Math.round(14 * growthFactor),
    },
    upgradeForecast: {
      storage: Math.round(88 * growthFactor),
      insulation: Math.round(104 * growthFactor),
      solar: Math.round(92 * growthFactor),
      controls: Math.round(58 * growthFactor),
    },
    techAdoptionForecast: {
      solar: Math.round(92 * growthFactor),
      heatPump: Math.round(84 * growthFactor),
      insulation: Math.round(104 * growthFactor),
      ventilation: Math.round(28 * growthFactor),
      controls: Math.round(58 * growthFactor),
      battery: Math.round(88 * growthFactor),
    },
    contractorCapacityForecast: {
      elite: Math.round(3 * growthFactor),
      strong: Math.round(2 * growthFactor),
      risky: 0,
    },
    avgApprovalTimeForecastDays: Math.max(1, Math.round(4 * growthFactor)),
    avgInstallationTimeForecastDays: Math.max(1, Math.round(6 * growthFactor)),
    carbonOffsetForecastTonnes: Math.round(214.8 * growthFactor * 10) / 10,
    savingsForecastEuro: Math.round(1280 * growthFactor),
    bottleneckRisk: {
      contractorShortage: clampRisk(28 + horizonRatio * 8 + delta * 120),
      berAssessorShortage: clampRisk(32 + horizonRatio * 7 + delta * 100),
      seaiQueuePressure: clampRisk(18 + horizonRatio * 6 + delta * 90),
    },
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        body = {};
      }
    }

    const rawMonths =
      method === 'POST'
        ? (body?.months ?? req.query?.months ?? 6)
        : (req.query?.months ?? 6);
    const months = parseInt(String(rawMonths), 10);

    const isGenerate =
      method === 'POST' ||
      req.query?.action === 'generate' ||
      Boolean(body?.rerun);
    const rawRunCount =
      body?.runCount ?? req.query?.runCount ?? (isGenerate ? 2 : 1);
    const parsedRunCount = parseInt(String(rawRunCount), 10);

    const forecast = computeRetrofitForecast(months, {
      rerun: isGenerate,
      runCount: Number.isFinite(parsedRunCount) ? parsedRunCount : 1,
    });

    return res.status(200).json(forecast);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to compute forecast';
    return res.status(500).json({ ok: false, error: message });
  }
}
