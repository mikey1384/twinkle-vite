import React, { useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '~/components/Icon';
import { trackEvent } from '~/helpers/analytics';
import { editionSearch, type Issue, type Language } from './issue';
import { getMagazineReturnDestination } from './returnNavigation';

export function Editions({ language }: { language: Language }) {
  const [search] = useSearchParams();
  const location = useLocation();
  return (
    <nav
      className="tw-editions"
      aria-label={language === 'ko' ? '언어 선택' : 'Language'}
    >
      {(['en', 'ko'] as const).map((lang) => (
        <Link
          key={lang}
          lang={lang}
          to={{ search: editionSearch(search, lang) }}
          state={location.state}
          replace
          preventScrollReset
          aria-current={lang === language ? 'true' : undefined}
        >
          {lang === 'en' ? 'English' : '한국어'}
        </Link>
      ))}
    </nav>
  );
}

export function Brand({ language }: { language: Language }) {
  const ko = language === 'ko';
  const location = useLocation();
  const navigate = useNavigate();
  const navigatingBackRef = useRef(false);
  useLayoutEffect(() => {
    navigatingBackRef.current = false;
  }, [location.key]);

  const destination = getMagazineReturnDestination(location.state);
  const returningToPrevious = destination.to !== '/';

  return (
    <Link
      className="tw-mast"
      to={destination.to}
      aria-label={
        returningToPrevious
          ? ko
            ? '트윈클 이전 페이지로 돌아가기'
            : 'Back to Twinkle'
          : ko
            ? '트윈클 홈으로 이동'
            : 'Go to Twinkle'
      }
      onClick={(event) => {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return;
        }
        const latest = getMagazineReturnDestination(location.state);
        if (latest.useHistoryBack) {
          event.preventDefault();
          if (navigatingBackRef.current) return;
          if (
            typeof window !== 'undefined' &&
            window.history.state?.key !== location.key
          ) {
            return;
          }
          navigatingBackRef.current = true;
          navigate(-1);
        }
      }}
    >
      <span>
        Twin<span>kle</span>
      </span>
      <b>World</b>
    </Link>
  );
}

export function Download({ issue }: { issue: Issue }) {
  return (
    <a
      className="tw-download"
      href={issue.pdf}
      download
      aria-label={
        issue.language === 'ko'
          ? '한국어판 PDF 다운로드'
          : 'Download the English PDF'
      }
      onClick={() =>
        trackEvent('magazine_download', {
          issue_number: issue.issue,
          edition: issue.language
        })
      }
    >
      <Icon icon="download" />
      <span>{issue.language === 'ko' ? 'PDF 다운로드' : 'Download PDF'}</span>
    </a>
  );
}
