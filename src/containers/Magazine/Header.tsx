import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '~/components/Icon';
import { trackEvent } from '~/helpers/analytics';
import { editionSearch, type Issue, type Language } from './issue';

export function Editions({ language }: { language: Language }) {
  const [search] = useSearchParams();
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
  return (
    <Link
      className="tw-mast"
      to={ko ? '/magazine?lang=ko' : '/magazine'}
      aria-label={ko ? '트윈클 월드 잡지 목록' : 'Twinkle World magazine shelf'}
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
