import React, { useMemo } from 'react';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import TopFilter from './TopFilter';
import Results from './Results';
import SearchBox from './Box';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useLocation } from 'react-router-dom';
import { getSectionFromPathname } from '~/helpers';
import { useExploreContext } from '~/contexts';

export default function Search({
  innerRef,
  style
}: {
  innerRef: any;
  style: React.CSSProperties;
}) {
  const location = useLocation();
  const searchText = useExploreContext((v) => v.state.search.searchText);
  const category = useMemo(
    () => getSectionFromPathname(location.pathname)?.section,
    [location.pathname]
  );
  const isStringEmpty = useMemo(() => stringIsEmpty(searchText), [searchText]);

  return (
    <ErrorBoundary componentPath="Explore/Search">
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          ...style
        }}
      >
        <SearchBox
          style={{
            width: '100%',
            margin: 0
          }}
          category={category}
          innerRef={innerRef}
        />
        {!isStringEmpty && (
          <>
            <TopFilter
              className={css`
                width: 100%;
                margin-top: 16px;
              `}
              selectedFilter={category}
            />
            <Results searchText={searchText} filter={category} />
          </>
        )}
      </div>
    </ErrorBoundary>
  );
}
