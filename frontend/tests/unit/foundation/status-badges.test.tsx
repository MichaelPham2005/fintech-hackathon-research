import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  pipelineStages,
  type PipelineVerification,
} from '@/domain/shared/status';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { ServiceHealthBadge } from '@/components/feedback/service-health-badge';
const verified: PipelineVerification = {
  source: 'backend',
  stages: {
    audio_ingestion: 'complete',
    speech_to_text: 'complete',
    semantic_analysis: 'complete',
    evidence_validation: 'complete',
    policy_evaluation: 'complete',
  },
};
describe('truthful foundation badges', () => {
  it('does not render a mode badge for simulated results', () => {
    render(<ExecutionModeBadge mode="ui_simulation" verification={verified} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('Mô phỏng giao diện')).not.toBeInTheDocument();
    expect(screen.queryByText(/Xử lý qua AI thật/)).not.toBeInTheDocument();
  });
  it.each(['live_pipeline', 'replay_real_pipeline'] as const)(
    'does not infer real processing from mode %s',
    (mode) => {
      render(<ExecutionModeBadge mode={mode} />);
      expect(
        screen.queryByText(/Chưa xác nhận xử lý AI/),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(/Dữ liệu mẫu/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Xử lý qua AI thật/)).not.toBeInTheDocument();
    },
  );
  it.each(pipelineStages)(
    'does not claim complete AI when %s is degraded',
    (stage) => {
      render(
        <ExecutionModeBadge
          mode="replay_real_pipeline"
          verification={{
            ...verified,
            stages: { ...verified.stages, [stage]: 'degraded' },
          }}
        />,
      );
      expect(screen.queryByText(/Xử lý qua AI thật/)).not.toBeInTheDocument();
    },
  );
  it('omits the replay execution badge after backend completion', () => {
    render(
      <ExecutionModeBadge
        mode="replay_real_pipeline"
        verification={verified}
      />,
    );
    expect(screen.queryByText(/Dữ liệu mẫu/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Xử lý qua AI thật/)).not.toBeInTheDocument();
  });
  it('does not render a status badge without health data', () => {
    render(<ServiceHealthBadge />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Chưa có thông tin trạng thái'),
    ).not.toBeInTheDocument();
  });
  it('communicates degraded service in text with an accessible status', () => {
    render(<ServiceHealthBadge health="degraded" />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Bảo vệ đang gián đoạn',
    );
  });
});
