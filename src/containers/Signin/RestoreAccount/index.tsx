import React, { useMemo, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import { cx } from '@emotion/css';
import ModalFooter from '~/components/Modal/Footer';
import StepHeading from '../StepHeading';
import { pageClass, stepClass } from '../SignUpForm/stepStyles';
import EmailSection from './EmailSection';
import UsernameSection from './UsernameSection';
import Button from '~/components/Button';
import Icon from '~/components/Icon';

export default function RestoreAccount({
  username,
  onShowLoginForm,
  onHide
}: {
  username: string;
  onShowLoginForm: () => void;
  onHide: () => void;
}) {
  // its own matches: the Users page may be open behind this window
  const [searchedProfiles, setSearchedProfiles] = useState<any[]>([]);
  const [section, setSection] = useState('username');
  const [searchText, setSearchText] = useState(username);

  const matchingAccount = useMemo(() => {
    if (
      searchedProfiles.filter(
        (profile: any) =>
          profile.username?.toLowerCase?.() === searchText?.toLowerCase?.()
      ).length > 0
    ) {
      return searchedProfiles[0];
    }
    return null;
  }, [searchText, searchedProfiles]);

  const disabled = useMemo(() => {
    if (section === 'username') return !matchingAccount;
    return false;
  }, [matchingAccount, section]);

  const headerTitle = useMemo(() => {
    if (section === 'username') return "No problem! We're here to help";
    if (section === 'email') {
      if (matchingAccount?.emailHint || matchingAccount?.verifiedEmailHint) {
        return `Email confirmation`;
      } else {
        return `No email address found. Ask your Twinkle teacher for help.`;
      }
    }
    return 'TBD';
  }, [matchingAccount, section]);

  return (
    <ErrorBoundary componentPath="Signin/RestoreAccount/index">
      <div
        className={cx(pageClass, stepClass)}
        onKeyDown={(event) => {
          if (
            event.key === 'Enter' &&
            (event.target as HTMLElement).tagName === 'INPUT' &&
            !disabled
          ) {
            handleNextClick();
          }
        }}
      >
        <StepHeading icon="key" title={headerTitle} />
        {section === 'username' && (
          <UsernameSection
            matchingAccount={matchingAccount}
            onNextClick={handleNextClick}
            onSetSearchedProfiles={setSearchedProfiles}
            onSetSearchText={setSearchText}
            searchText={searchText}
          />
        )}
        {section === 'email' && <EmailSection account={matchingAccount} />}
      </div>
      <ModalFooter>
        {section === 'username' && (
          <Button
            variant="ghost"
            color="theme"
            onClick={onShowLoginForm}
          >
            I remember my password
          </Button>
        )}
        <Button
          disabled={disabled}
          onClick={handleNextClick}
        >
          {section === 'username' ? (
            <>
              <span>Next</span>
              <Icon icon="chevron-right" />
            </>
          ) : (
            'Close'
          )}
        </Button>
      </ModalFooter>
    </ErrorBoundary>
  );

  function handleNextClick() {
    if (section === 'username') {
      return setSection('email');
    }
    onHide();
  }
}
