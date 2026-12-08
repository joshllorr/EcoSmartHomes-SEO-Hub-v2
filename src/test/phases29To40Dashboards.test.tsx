import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ContractorQualityDashboard from '../dashboard/ContractorQualityDashboard';
import GrantSubmissionsDashboard from '../dashboard/GrantSubmissionsDashboard';
import HomeUpgradeInsightsDashboard from '../dashboard/HomeUpgradeInsightsDashboard';
import NationalInsightsDashboard from '../dashboard/NationalInsightsDashboard';
import OrchestratorConsole from '../dashboard/OrchestratorConsole';

describe('Phases 29–40 Master Suite Dashboards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('HomeUpgradeInsightsDashboard updates metrics on Refresh Insights in offline fallback mode', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<HomeUpgradeInsightsDashboard />);

    expect(screen.getByText('114')).toBeInTheDocument();
    expect(screen.getByText('342')).toBeInTheDocument();
    expect(screen.getByText('Sync #1')).toBeInTheDocument();

    const refreshBtn = await screen.findByRole('button', {
      name: /Refresh Insights/i,
    });
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText('115')).toBeInTheDocument();
    expect(screen.getByText('346')).toBeInTheDocument();
    expect(screen.getByText('Local Fallback')).toBeInTheDocument();
  });

  it('HomeUpgradeInsightsDashboard updates metrics from live /api/upgrades/all payload', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      const isSecond = url.includes('refresh=2');
      return new Response(
        JSON.stringify({
          ok: true,
          bundles: [],
          metrics: {
            totalHomeowners: isSecond ? 120 : 114,
            totalRecommendations: isSecond ? 360 : 342,
            avgSavingsPerHome: isSecond ? '€1,350/year' : '€1,280/year',
            totalCo2Reduction: isSecond
              ? '226.4 tonnes/year'
              : '214.8 tonnes/year',
            categoryBreakdown: [
              {
                category: 'storage',
                label: 'Smart Battery Storage',
                count: isSecond ? 92 : 88,
                avgCost: '€4,500',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    render(<HomeUpgradeInsightsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Live Telemetry')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Refresh Insights/i }));

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('226.4 tonnes/year')).toBeInTheDocument();
  });

  it('NationalInsightsDashboard updates KPIs and sync counter on Generate Fresh Snapshot', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<NationalInsightsDashboard />);

    expect(screen.getByText('214.8 tonnes/yr')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /Generate Fresh Snapshot/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
    expect(screen.getByText('217.2 tonnes/yr')).toBeInTheDocument();
  });

  it('GrantSubmissionsDashboard populates queue and advances submission status even offline', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<GrantSubmissionsDashboard />);

    expect(screen.getByText('SEAI-2026-89412')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /Approve Application/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Mark Funds Disbursed/i }),
      ).toBeInTheDocument();
    });
  });

  it('ContractorQualityDashboard populates rows even when API fails and increments sync', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<ContractorQualityDashboard />);

    expect(screen.getByText(/GreenHeat Solutions/i)).toBeInTheDocument();

    const refreshBtn = await screen.findByRole('button', {
      name: /Refresh Scores/i,
    });
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(screen.getByText('Sync #2')).toBeInTheDocument();
    });
  });

  it('OrchestratorConsole increments cycles when Execute Full Cycle is clicked', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<OrchestratorConsole />);

    expect(screen.getByText('124')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Execute Full Cycle/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('125')).toBeInTheDocument();
    });
    expect(screen.getByText('Sync #2')).toBeInTheDocument();
  });
});
