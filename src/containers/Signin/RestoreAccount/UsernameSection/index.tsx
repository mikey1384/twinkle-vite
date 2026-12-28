import React, { useEffect, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import AccountConfirm from './AccountConfirm';
import SearchInput from '~/components/Texts/SearchInput';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { useSearch } from '~/helpers/hooks';
import { useAppContext } from '~/contexts';

export default function UsernameSection({
  matchingAccount,
  onSetSearchedProfiles,
  onSetSearchText,
  onNextClick,
  searchText
}: {
  matchingAccount: any;
  onSetSearchedProfiles: (users: any[]) => void;
  onSetSearchText: (text: string) => void;
  onNextClick: () => void;
  searchText: string;
}) {
  const searchUsers = useAppContext((v) => v.requestHelpers.searchUsers);
  const [isBanned, setIsBanned] = useState(false);

  const { handleSearch, searching } = useSearch({
    onSearch: handleSearchUsers,
    onSetSearchText: (text) => onSetSearchText(text.trim()),
    onClear: () => onSetSearchedProfiles([])
  });

  useEffect(() => {
    if (!stringIsEmpty(searchText)) {
      handleSearch(searchText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ErrorBoundary componentPath="Signin/RestoreAccount/UsernameSection/index">
      <label>
        What is your username?
        <SearchInput
          autoFocus
          inputHeight="calc(48 * var(--px))"
          style={{ width: '100%', marginTop: 'calc(6 * var(--px))' }}
        placeholder="Type your username"
        onChange={(text) => {
          setIsBanned(false);
          handleSearch(text);
        }}
        value={searchText}
      />
      </label>
      <AccountConfirm
        searching={searching}
        matchingAccount={matchingAccount}
        onNextClick={onNextClick}
        style={{ marginTop: '1rem' }}
        notExist={!stringIsEmpty(searchText) && !searching && !matchingAccount}
        isBanned={isBanned}
      />
    </ErrorBoundary>
  );

  async function handleSearchUsers(text: string) {
    const users = await searchUsers(text);
    for (const user of users) {
      if (user.username === text && user.banned?.all) {
        return setIsBanned(true);
      }
    }
    onSetSearchedProfiles(users);
  }
}
