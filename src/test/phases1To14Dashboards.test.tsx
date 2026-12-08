import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Backlinks from '../dashboard/Backlinks';
import Competitors from '../dashboard/Competitors';
import Growth from '../dashboard/Growth';
import Heatmap from '../dashboard/Heatmap';
import MARL from '../dashboard/MARL';
import Simulation from '../dashboard/Simulation';

describe('Phases 1–14 Core Intelligence Dashboards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Backlinks discovers additional backlinks on Scan Domain even offline', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<Backlinks />);

    expect(screen.getByText('Sync #1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Scan Domain/i }));

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(
      screen.getByText(/One Stop Shop SEAI Grant Directory/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Local Fallback')).toBeInTheDocument();
  });

  it('Competitors updates payload sizes on Run SERP Diff Scan from live API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          competitors: [
            {
              domain: 'retrofitireland.ie',
              contentSize: 19999,
              rankChange: 4,
              strategy: 'Regional Eircode landing page moat',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<Competitors />);

    fireEvent.click(
      screen.getByRole('button', { name: /Run SERP Diff Scan/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText('19,999 bytes')).toBeInTheDocument();
    expect(screen.getByText('Live Telemetry')).toBeInTheDocument();
  });

  it('Heatmap refreshes county scores in offline fallback mode', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<Heatmap />);

    const refreshBtn = await screen.findByRole('button', {
      name: /Refresh Regional Trends/i,
    });
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText('Score: 90')).toBeInTheDocument();
  });

  it('MARL evaluates squad consensus and displays status message offline', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<MARL />);

    fireEvent.click(
      screen.getByRole('button', { name: /Trigger Squad Consensus Vote/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText(/Local Consensus Cycle #2/i)).toBeInTheDocument();
  });

  it('Growth updates forecast and slope on Fetch Growth Model', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<Growth />);

    const fetchBtn = await screen.findByRole('button', {
      name: /Fetch Growth Model/i,
    });
    fireEvent.click(fetchBtn);

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText(/\+29% Traffic/i)).toBeInTheDocument();
  });

  it('Simulation updates stress metrics on Run Market Stress Test', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<Simulation />);

    const runBtn = await screen.findByRole('button', {
      name: /Run Market Stress Test/i,
    });
    fireEvent.click(runBtn);

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText('+9 Links')).toBeInTheDocument();
  });
});
