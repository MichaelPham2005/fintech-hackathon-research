import { describe, expect, it } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductGateway } from '@/components/gateway/product-gateway';
import { getGatewayHealth, type ModeHealth } from '@/domain/shared/gateway';
import { featureRoutes, type FeatureFlags } from '@/domain/shared/navigation';
import { parsePublicEnv } from '@/infrastructure/config/env';
import { vi } from '@/i18n/vi';

const unknown: ModeHealth = {
  selfTest: 'unknown',
  liveTest: 'unknown',
  demoStage: 'unknown',
};
const allEnabled: FeatureFlags = {
  selfTest: true,
  liveTest: true,
  demoStage: true,
};
const modeNames = {
  selfTest: 'Trải nghiệm tình huống',
  liveTest: 'Cuộc gọi trực tiếp',
  demoStage: 'Demo tự động',
};

describe('gateway availability', () => {
  it('exposes the Live Test entry without a simulation badge', () => {
    const env = parsePublicEnv({});
    render(
      <ProductGateway
        flags={{
          selfTest: env.NEXT_PUBLIC_ENABLE_SELF_TEST,
          liveTest: env.NEXT_PUBLIC_ENABLE_LIVE_TEST,
          demoStage: env.NEXT_PUBLIC_ENABLE_DEMO_STAGE,
        }}
        health={unknown}
      />,
    );
    const live = within(
      screen.getByRole('region', { name: vi.gateway.liveTest.title }),
    );
    expect(
      live.getByRole('link', { name: vi.gateway.liveTest.cta }),
    ).toHaveAttribute('href', '/live');
    expect(live.queryByText('Mô phỏng giao diện')).not.toBeInTheDocument();
    expect(live.queryByText(vi.gateway.comingSoon)).not.toBeInTheDocument();
  });
  it.each(Array.from({ length: 8 }, (_, mask) => mask))(
    'respects every combination of flags (%i)',
    (mask) => {
      const flags = {
        selfTest: Boolean(mask & 1),
        liveTest: Boolean(mask & 2),
        demoStage: Boolean(mask & 4),
      };
      render(<ProductGateway flags={flags} health={unknown} />);
      expect(
        screen.getAllByRole('region', {
          name: /^(Trải nghiệm tình huống|Cuộc gọi trực tiếp|Demo tự động)$/,
        }),
      ).toHaveLength(3);
      for (const mode of Object.keys(flags) as (keyof FeatureFlags)[]) {
        const card = within(
          screen.getByRole('region', { name: modeNames[mode] }),
        );
        if (flags[mode])
          expect(card.getByRole('link')).toHaveAttribute(
            'href',
            featureRoutes[mode].href,
          );
        else {
          expect(card.queryByRole('link')).not.toBeInTheDocument();
          expect(card.getByRole('button', { name: 'Sắp có' })).toBeDisabled();
        }
      }
    },
  );
  it('isolates an unavailable service while keeping degraded and ready modes accessible', () => {
    render(
      <ProductGateway
        flags={allEnabled}
        health={{
          selfTest: 'ready',
          liveTest: 'unavailable',
          demoStage: 'degraded',
        }}
      />,
    );
    expect(
      screen.getByText(
        'Một số dịch vụ đang gián đoạn. Bạn vẫn có thể mở các chế độ còn khả dụng.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Khám phá tình huống' }),
    ).toHaveAttribute('href', '/self-test');
    expect(
      screen.getByRole('link', { name: 'Xem demo tự động' }),
    ).toHaveAttribute('href', '/demo-stage');
    const live = within(
      screen.getByRole('region', { name: modeNames.liveTest }),
    );
    expect(live.queryByRole('link')).not.toBeInTheDocument();
    expect(
      live.getByRole('button', { name: 'Tạm thời không khả dụng' }),
    ).toBeDisabled();
  });
  it('prevents navigation when every enabled service is unavailable', () => {
    render(
      <ProductGateway
        flags={allEnabled}
        health={{
          selfTest: 'unavailable',
          liveTest: 'unavailable',
          demoStage: 'unavailable',
        }}
      />,
    );
    expect(
      screen.queryByRole('link', { name: 'Khám phá tình huống' }),
    ).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="/self-test"]')).toBeNull();
    expect(document.querySelector('a[href="/live"]')).toBeNull();
    expect(
      screen.getByText(
        'Các chế độ trải nghiệm hiện tạm thời không khả dụng. Vui lòng thử lại sau.',
      ),
    ).toBeVisible();
  });
  it('keeps Self-Test first in keyboard order and visibly discloses the simulated preview', async () => {
    render(
      <ProductGateway
        flags={{ selfTest: true, liveTest: false, demoStage: false }}
        health={unknown}
      />,
    );
    await userEvent.tab();
    expect(
      screen.getByRole('link', { name: 'Khám phá tình huống' }),
    ).toHaveFocus();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Before money moves, words do.',
    );
    expect(
      screen.getByText(
        'CallShield chỉ phân tích hội thoại trong cuộc gọi trên CallShield. Sản phẩm không nghe các cuộc gọi điện thoại thông thường hoặc cuộc gọi từ ứng dụng khác.',
      ),
    ).toBeVisible();
    expect(screen.queryByText('Xử lý qua AI thật')).not.toBeInTheDocument();
    expect(screen.queryByText('Dịch vụ sẵn sàng')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Nội dung trải nghiệm đang được chuẩn bị.'),
    ).not.toBeInTheDocument();
  });
  it('describes the planned virtual-caller conversation in plain language without animation controls', () => {
    render(<ProductGateway flags={allEnabled} health={unknown} />);
    expect(
      screen.getByText(
        'Chọn tình huống mẫu, nghe người gọi ảo nói từng câu và trả lời bằng mic.',
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /hiệu ứng minh họa/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('list', { name: 'Minh họa cách CallShield hỗ trợ' }),
    ).toBeVisible();
    expect(
      screen.getByText('Minh họa tương tác · không phải kết quả AI trực tiếp'),
    ).toBeVisible();
    expect(screen.queryByText('Xử lý qua AI thật')).not.toBeInTheDocument();
  });
  it('does not let a disabled service affect reported health', () => {
    expect(
      getGatewayHealth(
        { selfTest: true, liveTest: false, demoStage: false },
        { selfTest: 'ready', liveTest: 'unavailable', demoStage: 'degraded' },
      ),
    ).toBe('ready');
  });
  it('switches grounded examples and keeps benign outcomes qualified', async () => {
    render(<ProductGateway flags={allEnabled} health={unknown} />);
    await userEvent.click(
      screen.getByRole('tab', { name: 'Nhắc bảo mật ngân hàng' }),
    );
    await waitFor(() =>
      expect(
        screen.getByText('NO ALERT · Không có yêu cầu đáng ngờ trong câu này'),
      ).toBeVisible(),
    );
    expect(
      screen.getAllByText('Tuyệt đối không đưa mã OTP cho bất kỳ ai.'),
    ).toHaveLength(2);
    await userEvent.click(screen.getByRole('tab', { name: 'Lời kể quá khứ' }));
    await waitFor(() =>
      expect(screen.getByText(/REPORTED · Lời kể lại/)).toBeVisible(),
    );
    expect(screen.getByText(/3.53 s và 4.75 s/)).toBeInTheDocument();
  });
  it('gates all eight deep links with Self-Test availability', () => {
    const { rerender } = render(
      <ProductGateway flags={allEnabled} health={unknown} />,
    );
    expect(document.querySelectorAll('a[href^="/self-test/"]')).toHaveLength(8);
    rerender(
      <ProductGateway
        flags={{ ...allEnabled, selfTest: false }}
        health={unknown}
      />,
    );
    expect(document.querySelectorAll('a[href^="/self-test/"]')).toHaveLength(0);
    rerender(
      <ProductGateway
        flags={allEnabled}
        health={{ ...unknown, selfTest: 'unavailable' }}
      />,
    );
    expect(document.querySelectorAll('a[href^="/self-test/"]')).toHaveLength(0);
  });
  it('does not promote incomplete health information to ready', () => {
    expect(
      getGatewayHealth(allEnabled, { ...unknown, selfTest: 'ready' }),
    ).toBe('unknown');
    expect(
      getGatewayHealth(
        { selfTest: false, liveTest: false, demoStage: false },
        unknown,
      ),
    ).toBe('unknown');
  });
});
