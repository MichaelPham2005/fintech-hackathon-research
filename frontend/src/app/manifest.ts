import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CallShield VN — Bảo vệ cuộc gọi tài chính bằng AI',
    short_name: 'CallShield VN',
    description:
      'Trợ lý AI nhận diện dấu hiệu lừa đảo và thao túng tài chính theo thời gian thực trong cuộc gọi tiếng Việt.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f0f7f8',
    theme_color: '#062333',
    lang: 'vi',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
