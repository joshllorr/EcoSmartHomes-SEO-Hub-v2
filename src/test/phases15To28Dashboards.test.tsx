import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AdvisorDashboard from '../dashboard/AdvisorDashboard';
import Content from '../dashboard/Content';
import ContractorDashboard from '../dashboard/ContractorDashboard';
import Ecosystem from '../dashboard/Ecosystem';
import Evolution from '../dashboard/Evolution';
import GrantIntelligence from '../dashboard/GrantIntelligence';
import Negotiation from '../dashboard/Negotiation';

describe('Phases 15–28 Strategy & Retrofit Dashboards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Negotiation increments sync counter and updates rewards offline', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<Negotiation />);

    const btn = await screen.findByRole('button', {
      name: /Fetch Council Votes/i,
    });
    await waitFor(() => expect(btn).not.toBeDisabled());
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.getByText('Local Fallback')).toBeInTheDocument();
  });

  it('Ecosystem renders objective keys while Evolution fetches /api/evolution/latest', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('/api/evolution/latest')) {
          return new Response(
            JSON.stringify({
              ok: true,
              timestamp: Date.now(),
              strategy: {
                mutations: 7,
                biases: { 'adjust-keywords': 0.94, 'adjust-regions': 0.89 },
                planHistory: [
                  {
                    timestamp: Date.now() - 86400000,
                    plan: [{ type: 'adjust-keywords', reason: 'SEAI push' }],
                    longReward: 0.92,
                    simulatedReward: 0.88,
                  },
                ],
              },
              simulation: {
                simState: { cpcVolatility: 0.22, regionalDemandShock: 0.17 },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            timestamp: Date.now(),
            heatmap: { scrollDepth: 0.45, clickConcentration: 0.3 },
            fusion: { rank: 2, backlinks: 26, keywords: ['seai grant'] },
            growth: {
              bias: 'balanced',
              backlinkTrend: 'up',
              heatmapTrend: 'strong-up',
            },
            strategy: {
              increaseRetrofitLeads: 0.22,
              growLimerickDemand: 0.17,
            },
            simulation: {
              simState: { cpcVolatility: 0.26, regionalDemandShock: 0.17 },
            },
            negotiation: { approved: true },
            budget: { recommendedShift: 0.12 },
            watchdog: { alerts: ['Competitor SERP Rank shifted'] },
            landing: { suggestions: ['Improve CTA clarity'] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      });

    const { unmount } = render(<Ecosystem />);
    await waitFor(() => {
      expect(screen.getByText('Live Telemetry')).toBeInTheDocument();
    });
    expect(screen.getByText(/increaseRetrofitLeads/i)).toBeInTheDocument();
    unmount();

    render(<Evolution />);
    const evolveBtn = await screen.findByRole('button', {
      name: /Fetch Evolution Metrics/i,
    });
    await waitFor(() => expect(evolveBtn).not.toBeDisabled());
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(([u]) =>
        String(u).includes('/api/evolution/latest'),
      ),
    ).toBe(true);
  });

  it('Content generates fresh offline draft variant on Generate Fresh Content Draft', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<Content />);

    const btn = await screen.findByRole('button', {
      name: /Generate Fresh Content Draft/i,
    });
    await waitFor(() => expect(btn).not.toBeDisabled());
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText(/Pass #2/i)).toBeInTheDocument();
  });

  it('GrantIntelligence updates funnel metrics and dynamic BER summary', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<GrantIntelligence view="insights" />);

    const refreshBtn = await screen.findByRole('button', {
      name: /Refresh Analytics/i,
    });
    await waitFor(() => expect(refreshBtn).not.toBeDisabled());
    expect(
      screen.getByText(/A2 \(62%\), B1 \(31%\), A3 \(7%\)/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Grant Funnel/i }));
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText('145')).toBeInTheDocument();
  });

  it('AdvisorDashboard populates bookings offline and confirms pending bookings', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<AdvisorDashboard view="bookings" />);

    await waitFor(() => {
      expect(screen.getByText("Sarah O'Connor")).toBeInTheDocument();
    });

    const confirmButtons = screen.getAllByRole('button', {
      name: /Confirm Booking/i,
    });
    await waitFor(() => expect(confirmButtons[0]).not.toBeDisabled());
    fireEvent.click(confirmButtons[0]);

    await waitFor(() => {
      expect(
        screen.getByText(/Booking bkg_2026_09_301 confirmed locally/i),
      ).toBeInTheDocument();
    });
  });

  it('ContractorDashboard populates job queue offline and transitions job status', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<ContractorDashboard view="jobs" />);

    await waitFor(() => {
      expect(
        screen.getByText(/Air-to-Water Heat Pump Installation/i),
      ).toBeInTheDocument();
    });

    const startBtn = screen.getByRole('button', { name: /Start Job/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/Job job_2026_09_501 updated to in_progress locally/i),
      ).toBeInTheDocument();
    });

    const completeButtons = screen.getAllByRole('button', {
      name: /Mark Complete/i,
    });
    fireEvent.click(completeButtons[0]);

    await waitFor(() => {
      expect(
        screen.getByText(/Job job_2026_09_501 updated to completed locally/i),
      ).toBeInTheDocument();
    });
  });
});
