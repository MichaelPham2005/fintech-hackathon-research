import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';

describe('Breadcrumbs', () => {
  it('links ancestors and marks the current page accessibly', () => {
    render(
      <Breadcrumbs
        items={[
          { label: 'Trang chủ', href: '/' },
          { label: 'Trải nghiệm tình huống', href: '/self-test' },
          { label: 'Giả danh công an' },
        ]}
      />,
    );

    const navigation = screen.getByRole('navigation', {
      name: 'Đường dẫn trang',
    });
    expect(
      within(navigation).getByRole('link', { name: 'Trang chủ' }),
    ).toHaveAttribute('href', '/');
    expect(
      within(navigation).getByRole('link', {
        name: 'Trải nghiệm tình huống',
      }),
    ).toHaveAttribute('href', '/self-test');
    expect(within(navigation).getByText('Giả danh công an')).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      within(navigation).queryByRole('link', { name: 'Giả danh công an' }),
    ).not.toBeInTheDocument();
  });
});
