import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import SubjectCardGrid from './SubjectCardGrid';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Loading from '~/components/Loading';
import { useAppContext, useExploreContext } from '~/contexts';

const recommendedSubjectsLabel = 'Recommended Subjects';

const sectionClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const headingClass = css`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: #0f172a;
`;

export default function Recommended({
  expanded,
  subjects,
  loaded,
  loadMoreButton,
  onExpand,
  style
}: {
  expanded: boolean;
  subjects: any[];
  loaded: boolean;
  loadMoreButton: boolean;
  onExpand: () => any;
  style?: React.CSSProperties;
}) {
  const loadRecommendedUploads = useAppContext(
    (v) => v.requestHelpers.loadRecommendedUploads
  );
  const onLoadMoreRecommendedSubjects = useExploreContext(
    (v) => v.actions.onLoadMoreRecommendedSubjects
  );
  const [loadingMore, setLoadingMore] = useState(false);

  const shownSubjects = useMemo(() => {
    if (expanded) {
      return subjects;
    }
    return subjects.slice(0, 4);
  }, [subjects, expanded]);

  return (
    <ErrorBoundary componentPath="Explore/Subjects/Recommended">
      <section className={sectionClass} style={style}>
        <h2 className={headingClass}>{recommendedSubjectsLabel}</h2>
        {!loaded ? (
          <Loading />
        ) : shownSubjects.length === 0 ? (
          <div style={{ fontSize: '14px', color: '#64748b' }}>
            No Recommended Subjects
          </div>
        ) : (
          <SubjectCardGrid
            subjects={shownSubjects}
            anchorPrefix="recommended"
            isRecommendedSection
          />
        )}
        {((!expanded && subjects.length > 4) || loadMoreButton) && loaded ? (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
            <LoadMoreButton
              filled
              loading={loadingMore}
              onClick={handleLoadMore}
            />
          </div>
        ) : null}
      </section>
    </ErrorBoundary>
  );

  async function handleLoadMore() {
    if (!expanded) {
      return onExpand();
    }
    setLoadingMore(true);
    try {
      const lastSubject = subjects[subjects.length - 1];
      const { results, loadMoreButton } = await loadRecommendedUploads({
        contentType: 'subject',
        limit: 10,
        lastRecommendationId: lastSubject.feedId ?? lastSubject.id,
        lastInteraction: lastSubject.lastInteraction
      });
      onLoadMoreRecommendedSubjects({ subjects: results, loadMoreButton });
    } finally {
      setLoadingMore(false);
    }
  }
}
