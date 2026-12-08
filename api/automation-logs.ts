import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  try {
    const workerUrl = process.env.WORKER_URL;
    const limit = req.query?.limit || 50;

    if (!workerUrl) {
      return res.status(200).json({
        ok: true,
        source: 'automation-logs',
        limit,
        worker: null,
        mode: 'standalone',
        data: [],
        message: 'WORKER_URL not configured. Standalone endpoint ready.',
      });
    }

    const response = await fetch(
      `${workerUrl}/automation/logs?limit=${limit}`,
    ).catch(() => null);
    const data = response ? await response.json().catch(() => null) : null;

    res.status(200).json({
      ok: true,
      source: 'automation-logs',
      limit,
      worker: workerUrl,
      data,
    });
  } catch (err: any) {
    res.status(500).json({
      ok: false,
      error: err.message,
      route: 'automation-logs',
    });
  }
}
