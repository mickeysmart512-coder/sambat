'use client';

import dynamic from 'next/dynamic';

const RopeDJ = dynamic(() => import('@/components/RopeDJ'), {
  ssr: false,
  loading: () => null,
});

export default function RopeDJLoader() {
  return <RopeDJ />;
}
