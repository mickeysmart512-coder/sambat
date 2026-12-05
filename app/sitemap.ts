import type { MetadataRoute } from 'next';

const publicRoutes = ['', '/about', '/experiences', '/music', '/gallery', '/tour', '/tickets', '/booking', '/book'];

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((route) => ({
    url: `https://djsambat.com${route || '/'}`,
    changeFrequency: route === '' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : 0.7,
  }));
}
