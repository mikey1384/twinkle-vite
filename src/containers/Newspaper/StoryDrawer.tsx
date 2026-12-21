import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import ContentPanel from '~/components/ContentPanel';
import { APP_SHELL_FIXED_BOTTOM_OFFSET_STYLE } from '~/constants/appShell';
import { mobileMaxWidth } from '~/constants/css';

const backdropClass = css`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.48);
  z-index: 950;
  display: flex;
  justify-content: flex-end;
  @media (max-width: ${mobileMaxWidth}) {
    bottom: ${APP_SHELL_FIXED_BOTTOM_OFFSET_STYLE};
  }
`;

const drawerClass = css`
  width: min(680px, 92vw);
  height: 100%;
  background: #f8fafc;
  border-left: 1px solid #cbd5e1;
  box-shadow: -16px 0 38px rgba(15, 23, 42, 0.2);
  display: flex;
  flex-direction: column;
  @media (max-width: ${mobileMaxWidth}) {
    width: 100vw;
    border-left: none;
  }
`;

const headerClass = css`
  position: sticky;
  top: 0;
  z-index: 10;
  padding: 12px 18px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const bodyClass = css`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 10px 8px 28px;
  }
`;

const headerBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
`;

export default function StoryDrawer({
  target,
  onClose
}: {
  target: {
    contentType: 'subject' | 'dailyReflection' | 'video' | 'url';
    contentId: number;
    path: string;
    headline?: string;
  } | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  return (
    <div
      className={backdropClass}
      role="dialog"
      aria-modal="true"
      aria-label={target.headline || 'Story discussion'}
      data-testid="newspaper-story-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={drawerClass}>
        <div className={headerClass}>
          <strong
            style={{
              fontSize: '14.5px',
              color: '#0f172a',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minWidth: 0
            }}
          >
            {target.headline || 'Featured Story'}
          </strong>
          <div style={{ display: 'inline-flex', gap: '8px', flexShrink: 0 }}>
            <Link to={target.path} className={headerBtnClass} onClick={onClose}>
              <span>Open full page</span>
              <Icon icon="external-link-alt" style={{ fontSize: '11px' }} />
            </Link>
            <button type="button" className={headerBtnClass} onClick={onClose}>
              <span>Close</span>
            </button>
          </div>
        </div>
        <div className={bodyClass}>
          <ContentPanel
            key={`${target.contentType}:${target.contentId}`}
            contentId={target.contentId}
            contentType={target.contentType}
            alwaysShow
            autoExpand
            commentsLoadLimit={8}
          />
        </div>
      </div>
    </div>
  );
}
