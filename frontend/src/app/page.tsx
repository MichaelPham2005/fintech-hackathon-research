import { ProductGateway } from '@/components/gateway/product-gateway';
import { featureFlags } from '@/infrastructure/config/env';
import { serviceHealth } from '@/infrastructure/config/service-health';
export default function Home() {
  return <ProductGateway flags={featureFlags} health={serviceHealth} />;
}
