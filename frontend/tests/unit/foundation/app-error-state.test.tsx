import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorBoundary from '@/app/error';
import { AppErrorState } from '@/components/feedback/app-error-state';

it('invokes Next reset on retry without exposing the raw error', async () => {
  const reset = vi.fn();
  render(
    <ErrorBoundary
      error={new Error('sensitive-internal-error')}
      reset={reset}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect(reset).toHaveBeenCalledOnce();
  expect(
    screen.queryByText('sensitive-internal-error'),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute(
    'href',
    '/',
  );
});

it('does not offer a nonfunctional retry when no retry handler exists', () => {
  render(<AppErrorState />);
  expect(
    screen.queryByRole('button', { name: 'Thử lại' }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Về trang chủ' })).toBeVisible();
});
