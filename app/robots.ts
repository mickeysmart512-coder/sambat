import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/studio-sambat-hq', '/dashboard'] },
    sitemap: 'https://djsambat.com/sitemap.xml',
  };
}
