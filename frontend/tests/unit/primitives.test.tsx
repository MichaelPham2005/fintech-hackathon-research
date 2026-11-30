import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
describe('accessible primitives', () => {
  it('does not submit a form by default', async () => {
    const submit = vi.fn((event) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <Button>Thử lại</Button>
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(submit).not.toHaveBeenCalled();
  });
  it('switches tabs using arrow keys', async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="one">
        <TabsList aria-label="Nội dung">
          <TabsTrigger value="one">Một</TabsTrigger>
          <TabsTrigger value="two">Hai</TabsTrigger>
        </TabsList>
        <TabsContent value="one">Nội dung một</TabsContent>
        <TabsContent value="two">Nội dung hai</TabsContent>
      </Tabs>,
    );
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Hai' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Nội dung hai');
  });
  it('opens accordion with Enter and exposes expanded state', async () => {
    const user = userEvent.setup();
    render(
      <Accordion type="single" collapsible>
        <AccordionItem value="help">
          <AccordionTrigger>Hướng dẫn</AccordionTrigger>
          <AccordionContent>Nội dung hướng dẫn</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Hướng dẫn' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByText('Nội dung hướng dẫn')).toBeVisible();
  });
  it('restores focus after closing a sheet with Escape', async () => {
    const user = userEvent.setup();
    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>Mở bảng</Button>
        </SheetTrigger>
        <SheetContent>
          <SheetTitle>Thông tin</SheetTitle>
          <SheetDescription>Mô tả nội dung</SheetDescription>
          <Button>Tiếp tục</Button>
        </SheetContent>
      </Sheet>,
    );
    await user.click(screen.getByRole('button', { name: 'Mở bảng' }));
    expect(screen.getByRole('dialog', { name: 'Thông tin' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mở bảng' })).toHaveFocus();
  });
});
