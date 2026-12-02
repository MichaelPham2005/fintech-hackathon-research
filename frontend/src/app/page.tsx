import { ProductGateway } from '@/components/gateway/product-gateway';
import { featureFlags } from '@/infrastructure/config/env';
import { serviceHealth } from '@/infrastructure/config/service-health';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'CallShield VN — Before money moves, words do.',
  description:
    'Bảo vệ quyết định tài chính trong hội thoại tiếng Việt: bằng chứng nguyên văn, cảnh báo theo ngữ cảnh và trải nghiệm 8 tình huống có đồng thuận.',
};
export default function Home() {
  return <ProductGateway flags={featureFlags} health={serviceHealth} />;
}
