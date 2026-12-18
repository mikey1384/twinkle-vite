import React, { useMemo } from 'react';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import SubjectCardGrid from './SubjectCardGrid';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Loading from '~/components/Loading';
import { trackEvent } from '~/helpers/analytics';

const featuredLabel = 'Featured Subjects';
const noFeaturedSubjectsLabel = 'No Featured Subjects';

const sectionClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const headerClass = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

const headingClass = css`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: #0f172a;
`;

export default function Featured({
  loaded,
  expanded,
  subjects,
  onExpand
}: {
  loaded: boolean;
  expanded: boolean;
  subjects: any[];
  onExpand: () => void;
}) {
  const shownSubjects = useMemo(() => {
    if (expanded) {
      return subjects;
    }
    return subjects.length > 0 ? subjects.slice(0, 4) : [];
  }, [subjects, expanded]);

  return (
    <ErrorBoundary componentPath="Explore/Subjects/Featured">
      <section className={sectionClass}>
        <div className={headerClass}>
          <h2 className={headingClass}>{featuredLabel}</h2>
        </div>

        {!loaded ? (
          <Loading />
        ) : shownSubjects.length === 0 ? (
          <div style={{ fontSize: '14px', color: '#64748b' }}>
            {noFeaturedSubjectsLabel}
          </div>
        ) : (
          <SubjectCardGrid
            subjects={shownSubjects}
            anchorPrefix="featured"
            isFeaturedSection
            onOpenSubject={(subject, index) =>
              trackEvent('featured_click', {
                content_id: subject.id,
                content_type: subject.contentType,
                position: index + 1,
                board_size: subjects.length,
                surface: 'explore'
              })
            }
          />
        )}

        {!expanded && subjects.length > 4 ? (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
            <LoadMoreButton filled onClick={onExpand} />
          </div>
        ) : null}
      </section>
    </ErrorBoundary>
  );
}
