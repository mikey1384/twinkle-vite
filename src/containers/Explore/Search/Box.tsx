import React, { useEffect, useMemo, useRef } from 'react';
import SearchInput from '~/components/Texts/SearchInput';
import { useExploreContext } from '~/contexts';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';

const categoryLabels: Record<string, string> = {
  'ai-cards': 'AI Cards',
  subjects: 'Subjects',
  videos: 'Videos',
  links: 'Links'
};

export default function SearchBox({
  category,
  innerRef,
  style
}: {
  category: string;
  innerRef: React.RefObject<any>;
  style: React.CSSProperties;
}) {
  const searchText = useExploreContext((v) => v.state.search.searchText);
  const onChangeSearchInput = useExploreContext(
    (v) => v.actions.onChangeSearchInput
  );
  const lastReportedRef = useRef('');
  const placeholderLabel = useMemo(() => {
    const displayedCategory = categoryLabels[category] || category || 'items';
    return `Search ${displayedCategory}...`;
  }, [category]);

  useEffect(() => {
    const trimmed = String(searchText || '').trim();
    if (!trimmed) {
      lastReportedRef.current = '';
      return;
    }
    const timer = window.setTimeout(() => {
      if (lastReportedRef.current === `${category}:${trimmed}`) return;
      lastReportedRef.current = `${category}:${trimmed}`;
      const detail = category === 'ai-cards' ? 'ai_cards' : category;
      if (['subjects', 'videos', 'links', 'ai_cards'].includes(detail)) {
        reportFeatureHealth({
          feature: 'explore_engagement',
          outcome: 'search_submit',
          detail
        });
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [category, searchText]);

  return category === 'ai-cards' ? null : (
    <SearchInput
      style={style}
      inputHeight="4.4rem"
      innerRef={innerRef}
      placeholder={placeholderLabel}
      onChange={onChangeSearchInput}
      value={searchText}
    />
  );
}
