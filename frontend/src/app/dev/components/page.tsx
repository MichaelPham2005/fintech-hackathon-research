import { notFound } from 'next/navigation';
import { FoundationGallery } from '@/components/dev/foundation-gallery';
export default function ComponentGalleryPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <FoundationGallery />;
}
