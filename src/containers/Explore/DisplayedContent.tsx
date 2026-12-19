import React, { lazy, Suspense } from 'react';
import Discover from './Discover';
import AICards from './AICards';
import Videos from './Videos';
import Links from './Links';
import Subjects from './Subjects';
import Reflections from './Reflections';
import Loading from '~/components/Loading';

const Newspaper = lazy(() => import('../Newspaper'));
const Trade = lazy(() => import('./Trade'));

export default function DisplayedContent({ category }: { category: string }) {
  if (category === 'discover') {
    return <Discover />;
  }
  if (category === 'newspaper') {
    return (
      <Suspense fallback={<Loading text="Opening Twinkle Newspaper..." />}>
        <Newspaper />
      </Suspense>
    );
  }
  if (category === 'ai-cards') {
    return <AICards />;
  }
  if (category === 'trade') {
    return (
      <Suspense fallback={<Loading text="Opening Twinkle Trade..." />}>
        <Trade />
      </Suspense>
    );
  }
  if (category === 'videos') {
    return <Videos />;
  }
  if (category === 'links') {
    return <Links />;
  }
  if (category === 'subjects') {
    return <Subjects />;
  }
  if (category === 'reflections') {
    return <Reflections />;
  }
  return null;
}
