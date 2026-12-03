import { ProductGateway } from '@/components/gateway/product-gateway';
import { featureFlags } from '@/infrastructure/config/env';
import { serviceHealth } from '@/infrastructure/config/service-health';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    absolute: 'CallShield VN — Bảo vệ cuộc gọi tài chính bằng AI',
  },
  description:
    'Bảo vệ quyết định tài chính trong cuộc gọi tiếng Việt bằng AI: trích dẫn bằng chứng nguyên văn, cảnh báo thao túng theo ngữ cảnh và trải nghiệm trực tiếp 8 tình huống thực tế.',
};
export default function Home() {
  return <ProductGateway flags={featureFlags} health={serviceHealth} />;
}
