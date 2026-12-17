import React, { useState, useMemo } from 'react';
import { css, cx } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import SectionPanel from '~/components/SectionPanel';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import SelectFeaturedSubjects from './SelectFeaturedSubjects';
import ReorderFeaturedSubjects from './ReorderFeaturedSubjects';
import FeaturedItemCard from './FeaturedItemCard';
import { getFeaturedExpandLabel } from './FeaturedItemHelpers';
import Button from '~/components/Button';
import { desktopMinWidth, mobileMaxWidth } from '~/constants/css';
import { useProfileContext, useKeyContext } from '~/contexts';
import {
  applyMyProfileFeaturedRefs,
  profileFeaturedItemKey,
  profileFeaturedRefsFromItems
} from '~/helpers/profileFeatured';

const emptyOwnLabel =
  'Feature your favorite subjects and comments to show them here';
const emptyVisitorLabel = 'Nothing featured yet';
const selectLabel = 'Select';
const reorderLabel = 'Reorder';

const gridClass = css`
  width: 100%;
  display: grid;
  grid-template-columns: repeat(
    auto-fill,
    minmax(min(100%, max(300px, calc((100% - 12px) / 2))), 1fr)
  );
  gap: 12px;
  align-items: stretch;
  @media (min-width: ${desktopMinWidth}) {
    > :last-child:nth-child(odd):not(:only-child) {
      grid-column: 1 / -1;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
`;

const singleItemGridClass = css`
  grid-template-columns: minmax(0, 1fr);
`;

const itemWrapClass = css`
  min-width: 0;
  display: flex;
`;

const expandRowClass = css`
  display: flex;
  justify-content: center;
  margin-top: 12px;
`;

// Profile "Featured": subjects and the member's own comments in one list, in
// the order they chose (the section key stays featuredSubjects). Cards render
// directly from the canonical rows loaded via GET /user/featured/items.
export default function FeaturedSubjects({
  loaded,
  selectedTheme,
  items = [],
  username,
  userId
}: {
  loaded: boolean;
  selectedTheme: string;
  items: any[];
  username: string;
  userId: number;
}) {
  const myId = useKeyContext((v) => v.myState.userId);
  const isOwnProfile = myId === userId;
  const [reorderModalShown, setReorderModalShown] = useState(false);
  const [selectModalShown, setSelectModalShown] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const onSetFeaturedSubjects = useProfileContext(
    (v) => v.actions.onSetFeaturedSubjects
  );
  const shownItems = useMemo(() => {
    if (isExpanded) {
      return items;
    }
    return items.length > 0 ? items.slice(0, 3) : [];
  }, [items, isExpanded]);

  return (
    <ErrorBoundary componentPath="Explore/Subjects/Featured">
      <SectionPanel
        elevated
        title="Featured"
        loaded={loaded}
        customColorTheme={selectedTheme}
        button={
          isOwnProfile ? (
            <div style={{ display: 'flex' }}>
              <Button
                variant="solid"
                tone="raised"
                color="darkerGray"
                disabled={!loaded}
                style={{ marginLeft: 'auto' }}
                onClick={() => setSelectModalShown(true)}
              >
                {selectLabel}
              </Button>
              <Button
                variant="solid"
                tone="raised"
                color="darkerGray"
                disabled={!loaded}
                style={{ marginLeft: '1rem' }}
                onClick={() => setReorderModalShown(true)}
              >
                {reorderLabel}
              </Button>
            </div>
          ) : null
        }
        isEmpty={items.length === 0}
        emptyMessage={isOwnProfile ? emptyOwnLabel : emptyVisitorLabel}
      >
        <div
          className={cx(gridClass, shownItems.length === 1 && singleItemGridClass)}
          data-testid="profile-featured-grid"
        >
          {shownItems.map((item: any) => (
            <div
              key={profileFeaturedItemKey(item)}
              className={itemWrapClass}
              data-scroll-anchor-id={`profile-featured-${
                item.contentType === 'comment' ? 'comment' : 'subject'
              }:${item.id}`}
              data-scroll-anchor-secondary-id={
                item.contentType === 'comment' ? undefined : String(item.id)
              }
              data-scroll-anchor-content-key={profileFeaturedItemKey(item)}
            >
              <FeaturedItemCard item={item} />
            </div>
          ))}
        </div>
        {!isExpanded && items.length > 3 && (
          <div className={expandRowClass}>
            <LoadMoreButton
              variant="ghost"
              theme={selectedTheme}
              label={getFeaturedExpandLabel(items.length)}
              onClick={() => setIsExpanded(true)}
            />
          </div>
        )}
      </SectionPanel>
      {selectModalShown && (
        <SelectFeaturedSubjects
          onHide={() => setSelectModalShown(false)}
          onSubmit={handleSaved}
        />
      )}
      {reorderModalShown && (
        <ReorderFeaturedSubjects
          onHide={() => setReorderModalShown(false)}
          onSubmit={handleSaved}
        />
      )}
    </ErrorBoundary>
  );

  // Both windows hand back the server's canonical list after saving.
  function handleSaved({
    items: savedItems,
    refs
  }: {
    items: any[];
    refs?: any[];
  }) {
    onSetFeaturedSubjects({ username, subjects: savedItems });
    applyMyProfileFeaturedRefs(
      myId,
      Array.isArray(refs) ? refs : profileFeaturedRefsFromItems(savedItems)
    );
    setSelectModalShown(false);
    setReorderModalShown(false);
  }
}
