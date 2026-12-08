import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import SubjectCardGrid from './SubjectCardGrid';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Loading from '~/components/Loading';
import { useAppContext, useExploreContext } from '~/contexts';
import { SITE_NAME } from '~/constants/siteBrand';

const madeByUsersLabel = `Made By ${SITE_NAME} Users`;
const noUserMadeContentLabel = 'No user made content';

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

export default function MadeByUsers({
  expanded,
  loaded,
  loadMoreButton,
  onExpand,
  subjects,
  style
}: {
  expanded: boolean;
  loaded: boolean;
  loadMoreButton: boolean;
  onExpand: () => any;
  subjects: any[];
  style?: React.CSSProperties;
}) {
  const loadByUserUploads = useAppContext(
    (v) => v.requestHelpers.loadByUserUploads
  );
  const onLoadMoreByUserSubjects = useExploreContext(
    (v) => v.actions.onLoadMoreByUserSubjects
  );
  const [loadingMore, setLoadingMore] = useState(false);

  const shownSubjects = useMemo(() => {
    if (expanded) {
      return subjects;
    }
    return subjects.slice(0, 4);
  }, [subjects, expanded]);

  return (
    <ErrorBoundary componentPath="Explore/Subjects/MadeByUsers">
      <section className={sectionClass} style={style}>
        <h2 className={headingClass}>{madeByUsersLabel}</h2>
        {!loaded ? (
          <Loading />
        ) : shownSubjects.length === 0 ? (
          <div style={{ fontSize: '14px', color: '#64748b' }}>
            {noUserMadeContentLabel}
          </div>
        ) : (
          <SubjectCardGrid subjects={shownSubjects} anchorPrefix="by-user" />
        )}
        {((!expanded && subjects?.length > 4) || loadMoreButton) && loaded ? (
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
      const { results, loadMoreButton: loadMoreButtonShown } =
        await loadByUserUploads({
          contentType: 'subject',
          limit: 10,
          lastId: subjects?.[subjects?.length - 1]?.id
        });
      onLoadMoreByUserSubjects({
        subjects: results,
        loadMoreButton: loadMoreButtonShown
      });
    } finally {
      setLoadingMore(false);
    }
  }
}
