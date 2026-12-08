import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { computeRetrofitForecast } from '../../api/forecasting';
import RetrofitForecastDashboard from '../dashboard/RetrofitForecastDashboard';

describe('RetrofitForecastDashboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('updates horizon and metrics on 12 Months and Re-Run Model even when API is unavailable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Network unavailable'),
    );

    render(<RetrofitForecastDashboard />);

    expect(
      screen.getByText('6-Month Ireland Retrofit Market Forecast'),
    ).toBeInTheDocument();
    expect(screen.getByText('253.5 tonnes/yr')).toBeInTheDocument();
    expect(screen.getByText('Run #1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '12 Months' }));

    await waitFor(() => {
      expect(
        screen.getByText('12-Month Ireland Retrofit Market Forecast'),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText('Predicted Technology Adoption (12 Months)'),
    ).toBeInTheDocument();
    expect(screen.getByText('292.1 tonnes/yr')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Re-Run Model/i }));

    await waitFor(() => {
      expect(screen.getByText('Run #2')).toBeInTheDocument();
    });
    expect(screen.queryByText('292.1 tonnes/yr')).not.toBeInTheDocument();
    expect(screen.getByText('Local Fallback')).toBeInTheDocument();
  });

  it('uses live API responses for horizon switches and Re-Run Model', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        if (
          init?.method === 'POST' &&
          url.includes('/api/forecasting/generate')
        ) {
          const body = JSON.parse(String(init.body || '{}'));
          const payload = computeRetrofitForecast(body.months ?? 6, {
            rerun: true,
            runCount: body.runCount ?? 2,
          });
          return new Response(JSON.stringify(payload), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const monthsMatch = url.match(/months=(\d+)/);
        const months = monthsMatch ? Number(monthsMatch[1]) : 6;
        const payload = computeRetrofitForecast(months);
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      });

    render(<RetrofitForecastDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Live Model')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '12 Months' }));

    await waitFor(() => {
      expect(
        screen.getByText('12-Month Ireland Retrofit Market Forecast'),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('292.1 tonnes/yr')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Re-Run Model/i }));

    await waitFor(() => {
      expect(screen.getByText('Run #2')).toBeInTheDocument();
    });
    expect(screen.getByText('299.4 tonnes/yr')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes('/api/forecasting/generate'),
      ),
    ).toBe(true);
  });
});
