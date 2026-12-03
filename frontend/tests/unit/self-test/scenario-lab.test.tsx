import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScenarioLab } from '@/components/self-test/scenario-lab';
import { ScenarioCard } from '@/components/self-test/scenario-card';
import { AudioSourceBadge } from '@/components/self-test/audio-source-badge';
import { LabLoading } from '@/components/self-test/lab-loading';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import { MockScenarioCatalogueService } from '@/infrastructure/self-test/mock-scenario-service';
import { loadScenarioCatalogue } from '@/infrastructure/self-test/scenario-service';
import { parseScenarioCatalogue } from '@/infrastructure/self-test/scenario-schema';

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

describe('scenario catalogue contract', () => {
  it('enables all eight scenarios in the integrated AI mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEFAULT_EXECUTION_MODE', 'replay_real_pipeline');
    vi.resetModules();
    try {
      const { mockScenarioCatalogue: catalogue } =
        await import('@/mocks/scenario-catalogue');
      expect(catalogue).toHaveLength(8);
      for (const scenario of catalogue) {
        expect(scenario.enabled).toBe(true);
        expect(scenario.executionModes).toEqual(['replay_real_pipeline']);
      }
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
  it('returns eight unique P0 scenarios with documented fields and explicit simulation modes', async () => {
    const service = new MockScenarioCatalogueService();
    const scenarios = await service.listScenarios();
    expect(scenarios.map((scenario) => scenario.id)).toEqual([
      'police-impersonation',
      'family-emergency',
      'scholarship-fee',
      'otp-negation',
      'reported-scam',
      'speaker-correction',
      'insufficient-evidence',
      'ai-degraded',
    ]);
    for (const scenario of scenarios) {
      expect(scenario.executionModes).toEqual(['ui_simulation']);
      expect(scenario.audioSource).toBe('synthetic');
      expect(scenario.titleVi).toBeTruthy();
      expect(scenario.testGoalVi).toBeTruthy();
      expect(await service.getScenario(scenario.id)).toEqual(scenario);
    }
    expect(await service.getScenario('unknown')).toBeNull();
    scenarios[0].capabilityIds.push('modified');
    expect((await service.listScenarios())[0].capabilityIds).not.toContain(
      'modified',
    );
  });
  it('rejects ambiguous identifiers, unsafe route IDs and malformed transport data', () => {
    expect(() =>
      parseScenarioCatalogue([
        mockScenarioCatalogue[0],
        mockScenarioCatalogue[0],
      ]),
    ).toThrow();
    expect(() =>
      parseScenarioCatalogue([{ ...mockScenarioCatalogue[0], id: '../other' }]),
    ).toThrow();
    expect(() =>
      parseScenarioCatalogue([
        { ...mockScenarioCatalogue[0], executionModes: [] },
      ]),
    ).toThrow();
    expect(() =>
      parseScenarioCatalogue([
        { ...mockScenarioCatalogue[0], fixtureDurationMs: -1 },
      ]),
    ).toThrow();
  });
  it('maps catalogue failures to unavailable without exposing raw provider errors', async () => {
    const result = await loadScenarioCatalogue({
      listScenarios: async () => {
        throw new Error('Private provider error');
      },
      getScenario: async () => null,
    });
    expect(result).toEqual({ state: 'unavailable', scenarios: [] });
  });
});

describe('Scenario Lab', () => {
  it('hides removed scenarios, disables coming-soon scenarios, and renders active CTAs', () => {
    render(<ScenarioLab scenarios={mockScenarioCatalogue} />);
    expect(
      screen.queryByRole('region', { name: 'Chưa đủ bằng chứng' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'AI tạm gián đoạn' }),
    ).not.toBeInTheDocument();

    for (const id of ['reported-scam', 'speaker-correction']) {
      const scenario = mockScenarioCatalogue.find((s) => s.id === id)!;
      const card = within(
        screen.getByRole('region', { name: scenario.titleVi }),
      );
      expect(card.getByText('Sắp có')).toBeVisible();
      expect(card.getByRole('button', { name: /Sắp có/ })).toBeDisabled();
      expect(card.queryByRole('link')).not.toBeInTheDocument();
    }

    for (const id of [
      'police-impersonation',
      'family-emergency',
      'scholarship-fee',
      'otp-negation',
    ]) {
      const scenario = mockScenarioCatalogue.find((s) => s.id === id)!;
      const card = within(
        screen.getByRole('region', { name: scenario.titleVi }),
      );
      expect(card.getByText('Điểm đáng chú ý')).toBeVisible();
      expect(card.getByText(scenario.testGoalVi)).toBeVisible();
      expect(card.getByText('Âm thanh tổng hợp')).toBeVisible();
      expect(card.queryByText('Mô phỏng giao diện')).not.toBeInTheDocument();
      expect(
        card.getByRole('link', { name: 'Khám phá tình huống' }),
      ).toHaveAttribute('href', `/self-test/${scenario.id}`);
    }
    expect(screen.queryByText('Xử lý qua AI thật')).not.toBeInTheDocument();
  });
  it('filters capabilities and restores all visible scenarios', async () => {
    const user = userEvent.setup();
    render(<ScenarioLab scenarios={mockScenarioCatalogue} />);
    const filters = within(
      screen.getByRole('group', { name: 'Lọc theo khả năng hỗ trợ' }),
    );
    await user.click(filters.getByRole('button', { name: /Hiểu ngữ cảnh/ }));
    expect(screen.getAllByRole('button', { name: /Sắp có/ })).toHaveLength(2);
    expect(
      screen.queryByRole('region', { name: 'Giả danh công an' }),
    ).not.toBeInTheDocument();
    await user.click(filters.getByRole('button', { name: /Quyền riêng tư/ }));
    expect(
      screen.getByRole('region', { name: 'Nhắc không chia sẻ OTP' }),
    ).toBeVisible();
    await user.click(filters.getByRole('button', { name: /Tất cả/ }));
    expect(
      screen.getAllByRole('link', { name: 'Khám phá tình huống' }),
    ).toHaveLength(4);
  });
  it('keeps the guide visible without dismissal controls', () => {
    render(<ScenarioLab scenarios={mockScenarioCatalogue} />);
    const guide = within(
      screen.getByRole('complementary', { name: 'Gợi ý từ Khiên' }),
    );
    expect(guide.getByText('Hướng dẫn')).toBeVisible();
    expect(guide.getByText(/Bắt đầu với một tình huống rủi ro/)).toBeVisible();
    expect(guide.queryByRole('button')).not.toBeInTheDocument();
  });
  it('keeps enabled cards accessible during degradation and disables unavailable scenarios', () => {
    const scenarios = mockScenarioCatalogue.map((scenario, index) => ({
      ...scenario,
      enabled: index !== 0,
    }));
    render(<ScenarioLab scenarios={scenarios} health="degraded" />);
    expect(
      screen.getByText(/Các tình huống minh họa còn khả dụng/),
    ).toBeVisible();
    const disabled = within(
      screen.getByRole('region', { name: 'Giả danh công an' }),
    );
    expect(disabled.queryByRole('link')).not.toBeInTheDocument();
    expect(
      disabled.getByRole('button', { name: 'Tình huống chưa khả dụng' }),
    ).toBeDisabled();
    expect(
      screen.getAllByRole('link', { name: 'Khám phá tình huống' }),
    ).toHaveLength(3);
  });
  it('shows an empty catalogue without navigation to missing scenarios', () => {
    render(<ScenarioLab scenarios={[]} />);
    expect(
      screen.getByRole('heading', { name: 'Chưa có tình huống phù hợp' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('link', { name: 'Khám phá tình huống' }),
    ).not.toBeInTheDocument();
  });
  it('provides retry for an unavailable catalogue', async () => {
    render(<ScenarioLab scenarios={[]} state="unavailable" />);
    expect(
      screen.getByRole('heading', {
        name: 'Không thể tải thư viện tình huống',
      }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(refresh).toHaveBeenCalled();
  });
  it('keeps metadata readable when service health blocks all CTAs', () => {
    render(
      <ScenarioLab scenarios={mockScenarioCatalogue} health="unavailable" />,
    );
    expect(
      screen.getByText(/Bạn vẫn có thể xem mô tả tình huống/),
    ).toBeVisible();
    expect(
      screen.queryByRole('link', { name: 'Khám phá tình huống' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Tình huống chưa khả dụng' }),
    ).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: /Sắp có/ })).toHaveLength(2);
    expect(screen.getAllByText('Điểm đáng chú ý')).toHaveLength(6);
  });
  it('resets an empty category without losing the available catalogue', async () => {
    render(
      <ScenarioLab
        scenarios={mockScenarioCatalogue.filter(
          (scenario) => scenario.category === 'risk',
        )}
      />,
    );
    await userEvent.click(
      screen.getByRole('button', { name: /Quyền riêng tư/ }),
    );
    expect(
      screen.getByRole('heading', { name: 'Chưa có tình huống phù hợp' }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Tất cả' }));
    expect(
      screen.getAllByRole('link', { name: 'Khám phá tình huống' }),
    ).toHaveLength(3);
  });
  it('announces loading without exposing run controls', () => {
    render(<LabLoading />);
    expect(screen.getByText('Đang tải thư viện tình huống…')).toBeVisible();
    expect(
      screen.queryByRole('link', { name: 'Khám phá tình huống' }),
    ).not.toBeInTheDocument();
  });
  it.each([
    ['synthetic', 'Âm thanh tổng hợp'],
    ['consented_recording', 'Bản ghi có đồng thuận'],
    ['none', 'Không có âm thanh'],
  ] as const)('labels input source %s', (source, label) => {
    render(<AudioSourceBadge source={source} />);
    expect(screen.getByText(label)).toBeVisible();
  });
  it('never treats an available real execution mode as verified processing', () => {
    render(
      <ScenarioCard
        scenario={{
          ...mockScenarioCatalogue[0],
          executionModes: ['replay_real_pipeline'],
        }}
      />,
    );
    expect(
      screen.queryByText(/Chưa xác nhận xử lý AI/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Dữ liệu mẫu/)).not.toBeInTheDocument();
    expect(screen.queryByText('Xử lý qua AI thật')).not.toBeInTheDocument();
  });
});
