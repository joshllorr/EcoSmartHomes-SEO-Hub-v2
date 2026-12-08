import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import SERPAnalyzerTab from '../components/SERPAnalyzerTab';
import type { SERPResult } from '../components/SERP/SERPViewer';
import { generateTopicAwareSERP } from '../../api/seo/serp-analysis';

function SerpTestHarness({
  initialKeyword = 'ber rating upgrade steps',
}: {
  initialKeyword?: string;
}) {
  const [currentSerp, setCurrentSerp] = useState<SERPResult | null>(null);
  return (
    <SERPAnalyzerTab
      currentSerp={currentSerp}
      initialKeyword={initialKeyword}
      onSerpAnalyzed={setCurrentSerp}
    />
  );
}

describe('SERPAnalyzerTab Quick Targets & Input Stability', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads clicked Quick Targets without reverting back to initialKeyword', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (_input, init) => {
        const parsed = JSON.parse(String(init?.body || '{}')) as {
          keyword?: string;
        };
        const kw = parsed.keyword || 'BER rating Ireland';
        const serp = generateTopicAwareSERP(kw);
        return new Response(
          JSON.stringify({
            success: true,
            ok: true,
            serp,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      });

    render(<SerpTestHarness initialKeyword="ber rating upgrade steps" />);

    await waitFor(() => {
      expect(
        screen.getByText(/“ber rating upgrade steps”/i),
      ).toBeInTheDocument();
    });

    const solarBtn = screen.getByRole('button', {
      name: 'solar pv grants ireland',
    });
    await waitFor(() => expect(solarBtn).not.toBeDisabled());
    fireEvent.click(solarBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/“solar pv grants ireland”/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByDisplayValue('solar pv grants ireland'),
    ).toBeInTheDocument();

    const insulationBtn = screen.getByRole('button', {
      name: 'attic insulation grant application process 2026',
    });
    await waitFor(() => expect(insulationBtn).not.toBeDisabled());
    fireEvent.click(insulationBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/“attic insulation grant application process 2026”/i),
      ).toBeInTheDocument();
    });
    expect(
      fetchSpy.mock.calls.some(([, init]) =>
        String(init?.body || '').includes(
          'attic insulation grant application process 2026',
        ),
      ),
    ).toBe(true);
  });

  it('preserves typed custom keywords and runs manual Google SERP analysis', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const parsed = JSON.parse(String(init?.body || '{}')) as {
        keyword?: string;
      };
      const kw = parsed.keyword || 'BER rating Ireland';
      return new Response(
        JSON.stringify({
          success: true,
          ok: true,
          serp: generateTopicAwareSERP(kw),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    render(<SerpTestHarness initialKeyword="ber rating upgrade steps" />);

    const analyzeBtn = await screen.findByRole('button', {
      name: /Analyze Google SERP/i,
    });
    await waitFor(() => expect(analyzeBtn).not.toBeDisabled());

    const input = screen.getByPlaceholderText(/Enter target Limerick V94/i);
    fireEvent.change(input, {
      target: { value: 'cavity wall grant clare 2026' },
    });

    expect(
      screen.getByDisplayValue('cavity wall grant clare 2026'),
    ).toBeInTheDocument();

    fireEvent.click(analyzeBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/“cavity wall grant clare 2026”/i),
      ).toBeInTheDocument();
    });
  });

  it('loads topic-aware fallback results when Quick Target is clicked offline', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Backend unavailable'),
    );

    render(<SerpTestHarness initialKeyword="ber rating upgrade steps" />);

    await waitFor(() => {
      expect(
        screen.getByText(/“ber rating upgrade steps”/i),
      ).toBeInTheDocument();
    });

    const limerickBtn = screen.getByRole('button', {
      name: 'SEAI grants Limerick V94',
    });
    await waitFor(() => expect(limerickBtn).not.toBeDisabled());
    fireEvent.click(limerickBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/“SEAI grants Limerick V94”/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/29\/100/)).toBeInTheDocument();
  });
});
