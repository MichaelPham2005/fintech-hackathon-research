import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ReplyControls } from '@/components/self-test/workspace/reply-controls';
import { startReplyMicrophone } from '@/infrastructure/self-test/reply-microphone';
vi.mock('@/infrastructure/self-test/reply-microphone', () => ({
  startReplyMicrophone: vi.fn(),
}));
function setup() {
  const props = {
    disabled: false,
    ready: true,
    canAdvance: true,
    onAdvance: vi.fn(),
    onText: vi.fn().mockResolvedValue(true),
    onAudio: vi.fn(),
    onFinish: vi.fn(),
    onPurge: vi.fn(),
  };
  return { ...render(<ReplyControls {...props} />), props };
}
describe('single-user reply controls', () => {
  it('sends typed text without asking for microphone access', async () => {
    const { props } = setup();
    fireEvent.change(screen.getByLabelText('Lời đáp của bạn'), {
      target: { value: 'Tôi sẽ tự xác minh.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi lời đáp' }));
    await waitFor(() =>
      expect(props.onText).toHaveBeenCalledWith('Tôi sẽ tự xác minh.'),
    );
    expect(startReplyMicrophone).not.toHaveBeenCalled();
  });
  it('cancels a delayed microphone grant if the user already released', async () => {
    let grant!: (
      capture: Awaited<ReturnType<typeof startReplyMicrophone>>,
    ) => void;
    vi.mocked(startReplyMicrophone).mockReturnValueOnce(
      new Promise((resolve) => {
        grant = resolve;
      }),
    );
    const { props } = setup();
    const hold = screen.getByRole('button', { name: 'Giữ để ghi âm' });
    fireEvent.keyDown(hold, { key: ' ' });
    fireEvent.keyUp(hold, { key: ' ' });
    const cancel = vi.fn();
    await act(async () => grant({ cancel, finish: vi.fn() }));
    expect(cancel).toHaveBeenCalled();
    expect(props.onAudio).not.toHaveBeenCalled();
  });
});
