import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import SearchInput from '~/components/Texts/SearchInput';
import ProfilePanel from '~/components/ProfilePanel';
import { useApplyUserCards } from '~/components/ProfilePanel/useApplyUserCards';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Loading from '~/components/Loading';
import PeopleFilterBar from './FilterBar';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useInputContext, useKeyContext } from '~/contexts';
import { useInfiniteScroll, useSearch } from '~/helpers/hooks';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import {
  LAST_ONLINE_FILTER_LABEL,
  RANKING_FILTER_LABEL
} from '~/constants/defaultValues';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

const searchUsersLabel = 'Search Users';
// Counted from the last key; the search itself goes out after 500ms.
const SLOW_SEARCH_MS = 1000;

function People() {
  const loadingMoreRef = useRef(false);
  const requestSeqRef = useRef(0);
  const loadUsers = useAppContext((v) => v.requestHelpers.loadUsers);
  const searchUsers = useAppContext((v) => v.requestHelpers.searchUsers);
  const onLoadUsers = useAppContext((v) => v.user.actions.onLoadUsers);
  const onLoadMoreUsers = useAppContext((v) => v.user.actions.onLoadMoreUsers);
  const onSearchUsers = useAppContext((v) => v.user.actions.onSearchUsers);
  const onSetOrderUsersBy = useAppContext(
    (v) => v.user.actions.onSetOrderUsersBy
  );
  const onClearUserSearch = useAppContext(
    (v) => v.user.actions.onClearUserSearch
  );

  const loadMoreButton = useAppContext((v) => v.user.state.loadMoreButton);
  const profilesLoaded = useAppContext((v) => v.user.state.profilesLoaded);
  const profiles = useAppContext((v) => v.user.state.profiles);
  const orderUsersBy = useAppContext((v) => v.user.state.orderUsersBy);
  const searchedProfiles = useAppContext((v) => v.user.state.searchedProfiles);
  const searchedProfilesFor = useAppContext(
    (v) => v.user.state.searchedProfilesFor
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const userIdRef = useRef(userId);
  const viewerRef = useRef<typeof userId | undefined>(undefined);
  userIdRef.current = userId;

  const applyUserCards = useApplyUserCards();
  const userSearchText = useInputContext((v) => v.state.userSearchText);
  const onSetSearchText = useInputContext((v) => v.actions.onSetSearchText);

  const searchRole = useRoleColor('search', { fallback: 'logoBlue' });
  const searchColor = searchRole.color;
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [initError, setInitError] = useState(false);
  const peopleListRef = useRef<HTMLDivElement | null>(null);
  const searchTextRef = useRef(userSearchText);
  const [searchText, setSearchText] = useState(userSearchText);
  const searchSeqRef = useRef(0);
  const [searchFailed, setSearchFailed] = useState(false);
  const [searchIsSlow, setSearchIsSlow] = useState(false);
  const { handleSearch, searching } = useSearch({
    onSearch: handleSearchUsers,
    onSetSearchText: handleSetSearchText
  });
  // While someone types on, the last answer stays up until the next one:
  // dropping it at every key made each pause in a typed email flash
  // "No Users Found" and start a new spinner.
  const searchHasAnswer = !stringIsEmpty(searchedProfilesFor);
  const searchIsOpen = searching || searchedProfilesFor !== searchText;
  const searchSpinnerShown = searching && (!searchHasAnswer || searchIsSlow);
  const prevOrderUsersBy = useRef(orderUsersBy);
  const dropdownLabel =
    orderUsersBy === LAST_ONLINE_FILTER_LABEL
      ? RANKING_FILTER_LABEL
      : LAST_ONLINE_FILTER_LABEL;

  const loadMoreButtonShown = useMemo(
    () =>
      stringIsEmpty(searchText) &&
      profilesLoaded &&
      !initialLoading &&
      !initError &&
      loadMoreButton,
    [initError, initialLoading, loadMoreButton, profilesLoaded, searchText]
  );

  useInfiniteScroll({
    scrollable:
      loadMoreButtonShown &&
      !loading &&
      profiles.length > 0 &&
      stringIsEmpty(searchText),
    feedsLength: profiles.length,
    onScrollToBottom: handleLoadMoreProfiles
  });

  useEffect(() => {
    const needsInit =
      !profilesLoaded || orderUsersBy !== prevOrderUsersBy.current;
    if (!needsInit) {
      setInitialLoading(false);
      setInitError(false);
      return;
    }
    const reqSeq = (requestSeqRef.current += 1);
    loadingMoreRef.current = false;
    setLoading(false);
    void loadInitialProfiles(reqSeq);
    return () => {
      requestSeqRef.current += 1;
      loadingMoreRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderUsersBy, profilesLoaded]);

  useEffect(() => {
    const lastViewer = viewerRef.current;
    viewerRef.current = userId;
    if (stringIsEmpty(searchText)) return;
    if (lastViewer && lastViewer !== userId) {
      // what the last account typed is not the next one's
      handleSearch('');
    } else if (lastViewer !== undefined || searchedProfilesFor !== searchText) {
      // a visitor signed in, or this page was left before the answer came
      handleSearch(searchText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (!searching) {
      setSearchIsSlow(false);
      return;
    }
    const timer = setTimeout(() => setSearchIsSlow(true), SLOW_SEARCH_MS);
    return () => clearTimeout(timer);
  }, [searching, searchText]);

  useEffect(() => {
    return function cleanUp() {
      requestSeqRef.current += 1;
      loadingMoreRef.current = false;
      searchSeqRef.current += 1;
      onSetSearchText({ category: 'user', searchText: searchTextRef.current });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayedProfiles = stringIsEmpty(searchText)
    ? profiles
    : searchedProfiles;

  useScrollAnchorRestoration({
    anchorKey: `home:people:${stringIsEmpty(searchText) ? orderUsersBy : `search:${searchText}`}`,
    containerRef: peopleListRef,
    initialScroll: { type: 'top' },
    itemsReady:
      (stringIsEmpty(searchText)
        ? profilesLoaded && !initialLoading && !initError
        : searchedProfilesFor === searchText) &&
      !searching &&
      displayedProfiles.length > 0
  });

  return (
    <div style={{ height: '100%' }}>
      <div
        data-twinkle-guide="people-search"
        className={css`
          @media (max-width: ${mobileMaxWidth}) {
            padding: 1rem 1.2rem 0;
          }
        `}
      >
        <SearchInput
          style={{ zIndex: 0 }}
          addonColor={searchColor}
          borderColor={searchColor}
          placeholder={`${searchUsersLabel}...`}
          onChange={handleSearch}
          value={searchText}
        />
      </div>
      <div
        ref={peopleListRef}
        style={{
          marginTop: '1rem',
          position: 'relative',
          minHeight: '30%',
          width: '100%',
          paddingBottom: loadMoreButtonShown ? 0 : '1rem'
        }}
      >
        <PeopleFilterBar
          style={{
            marginBottom: '1rem'
          }}
          onSetOrderByText={onSetOrderUsersBy}
          orderByText={orderUsersBy}
          dropdownLabel={dropdownLabel}
        />
        {(stringIsEmpty(searchText)
          ? initialLoading || (!profilesLoaded && !initError)
          : searchSpinnerShown) && (
          <Loading text={`${searching ? 'Searching' : 'Loading'} Users...`} />
        )}
        {initError && !initialLoading && stringIsEmpty(searchText) && (
          <LoadMoreButton
            filled
            label="Could not load users — Try Again"
            style={{ marginTop: '1rem', marginBottom: '1rem' }}
            onClick={handleRetryInit}
          />
        )}
        {profilesLoaded &&
          !initialLoading &&
          !initError &&
          stringIsEmpty(searchText) &&
          profiles.map((profile: { id: number }, index: number) => (
            <div
              key={profile.id}
              data-scroll-anchor-id={`home-user:${profile.id}`}
              data-scroll-anchor-secondary-id={String(profile.id)}
              data-scroll-anchor-content-key={`user:${profile.id}`}
            >
              <ProfilePanel
                style={{ marginTop: index === 0 ? 0 : '1rem' }}
                expandable
                profileId={profile.id}
              />
            </div>
          ))}
        {!stringIsEmpty(searchText) && !searching && searchFailed && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              height: '15rem'
            }}
          >
            <LoadMoreButton
              filled
              label="Could not search users — Try Again"
              onClick={() => handleSearch(searchText)}
            />
          </div>
        )}
        {!stringIsEmpty(searchText) &&
          searchHasAnswer &&
          !searchSpinnerShown && (
            <div
              aria-busy={searchIsOpen}
              style={{
                opacity: searchIsOpen ? 0.5 : 1,
                transition: 'opacity 0.15s ease'
              }}
            >
              {searchedProfiles.map((profile: { id: number }, index: number) => (
                <div
                  key={profile.id}
                  data-scroll-anchor-id={`home-user:${profile.id}`}
                  data-scroll-anchor-secondary-id={String(profile.id)}
                  data-scroll-anchor-content-key={`user:${profile.id}`}
                >
                  <ProfilePanel
                    style={{ marginTop: index === 0 ? 0 : '1rem' }}
                    expandable
                    profileId={profile.id}
                  />
                </div>
              ))}
              {searchedProfiles.length === 0 && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '15rem',
                    fontSize: '2.8rem'
                  }}
                >
                  No Users Found
                </div>
              )}
            </div>
          )}
        {loadMoreButtonShown && (
          <LoadMoreButton
            filled
            style={{ marginTop: '1rem', marginBottom: '1rem' }}
            onClick={handleLoadMoreProfiles}
            loading={loading}
          />
        )}
        <div
          className={css`
            display: ${loadMoreButton ? 'none' : 'block'};
            height: 7rem;
            @media (max-width: ${mobileMaxWidth}) {
              display: block;
              height: calc(var(--mobile-nav-total-height) + 2.5rem);
            }
          `}
        />
      </div>
    </div>
  );

  async function loadInitialProfiles(reqSeq: number) {
    setInitialLoading(true);
    setInitError(false);
    try {
      const data = await loadUsers({
        orderBy: orderUsersBy === RANKING_FILTER_LABEL ? 'twinkleXP' : ''
      });
      if (requestSeqRef.current !== reqSeq) return;
      applyUserCards(data);
      onLoadUsers(data);
      prevOrderUsersBy.current = orderUsersBy;
    } catch (error) {
      console.error(error);
      if (requestSeqRef.current === reqSeq) {
        setInitError(true);
      }
    } finally {
      if (requestSeqRef.current === reqSeq) {
        setInitialLoading(false);
      }
    }
  }

  function handleRetryInit() {
    const reqSeq = (requestSeqRef.current += 1);
    loadingMoreRef.current = false;
    setLoading(false);
    void loadInitialProfiles(reqSeq);
  }

  function handleSetSearchText(text: string) {
    searchSeqRef.current += 1;
    // a different search, not more or less of the same one
    if (
      stringIsEmpty(text) ||
      !(
        text.startsWith(searchedProfilesFor) ||
        searchedProfilesFor.startsWith(text)
      )
    ) {
      onClearUserSearch();
    }
    searchTextRef.current = text;
    setSearchText(text);
    setSearchFailed(false);
  }

  async function handleSearchUsers(text: string) {
    const searchSeq = searchSeqRef.current;
    const viewerId = userIdRef.current;
    // an earlier search can answer after a later one, after this page closed,
    // or after the account changed (cards carry what that viewer may see)
    const outdated = () =>
      searchSeqRef.current !== searchSeq || userIdRef.current !== viewerId;
    try {
      const users = await searchUsers(text, { withCards: true });
      if (outdated()) return;
      applyUserCards(users);
      onSearchUsers({ users, searchText: text });
    } catch (error) {
      console.error(error);
      if (outdated()) return;
      onClearUserSearch();
      setSearchFailed(true);
    }
  }

  async function handleLoadMoreProfiles() {
    if (loadingMoreRef.current || initialLoading || !loadMoreButtonShown) {
      return;
    }
    const lastProfile =
      profiles.length > 0 ? profiles[profiles.length - 1] : null;
    const lastUserId = Number(lastProfile?.id);
    if (!Number.isSafeInteger(lastUserId) || lastUserId <= 0) {
      return;
    }
    const reqSeq = requestSeqRef.current;
    loadingMoreRef.current = true;
    setLoading(true);
    try {
      const data = await loadUsers({
        lastActive: lastProfile?.lastActive ?? null,
        lastUserId,
        lastTwinkleXP: lastProfile?.twinkleXP ?? null,
        orderBy: orderUsersBy === RANKING_FILTER_LABEL ? 'twinkleXP' : ''
      });
      if (requestSeqRef.current !== reqSeq) return;
      applyUserCards(data);
      onLoadMoreUsers(data);
    } catch (error) {
      console.error(error);
    } finally {
      if (requestSeqRef.current === reqSeq) {
        loadingMoreRef.current = false;
        setLoading(false);
      }
    }
  }
}

export default memo(People);
