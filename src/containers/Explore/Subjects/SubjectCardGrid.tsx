import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import Icon from '~/components/Icon';
import {
  getSubjectSparkTier,
  normalizePrestigeLevel,
  SUBJECT_SPARK_FORUM_UNLOCK_LEVEL
} from '~/components/SubjectPrestigeBadge';
import { SparkForumCoverScene } from '~/components/SubjectSparkForum/SparkForumCoverArt';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import UsernameText from '~/components/Texts/UsernameText';
import { timeSince } from '~/helpers/timeStampHelpers';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';

const gridClass = css`
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    gap: 12px;
  }
`;

const cardShellClass = css`
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-sizing: border-box;
  min-width: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--tw-accent-border, #bfdbfe);
      transform: translateY(-2px);
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
    }
  }
`;

const cardBodyClass = css`
  padding: 15px 16px 13px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  flex: 1;
  min-width: 0;
`;

const mainRowClass = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
`;

const textColClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const thumbBoxClass = css`
  width: 84px;
  height: 68px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  position: relative;
  svg,
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
`;

const statusChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.3;
`;

const titleClass = css`
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.35;
  color: #0f172a;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const excerptClass = css`
  margin: 0;
  font-size: 13.5px;
  line-height: 1.46;
  color: #475569;
  overflow-wrap: anywhere;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const metaRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: #64748b;
`;

const sparkRibbonClass = css`
  width: 100%;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-top: 1px solid rgba(15, 23, 42, 0.06);
  box-sizing: border-box;
`;

interface CardVisualTone {
  ribbonBg?: string;
  ribbonInk?: string;
  ribbonText?: string;
  chip?: { label: string; bg: string; ink: string; border: string };
}

const SPARK_RIBBON_COLORS: Record<
  number,
  { ribbonBg: string; ribbonInk: string }
> = {
  1: { ribbonBg: '#fff4e6', ribbonInk: '#8a4a12' },
  2: { ribbonBg: '#ecfdf3', ribbonInk: '#135d3a' },
  3: { ribbonBg: '#f0f5ff', ribbonInk: '#1d3c78' },
  4: { ribbonBg: '#f6f0ff', ribbonInk: '#4b1f8f' },
  5: { ribbonBg: '#fffae0', ribbonInk: '#7a5600' },
  6: { ribbonBg: '#fff1f2', ribbonInk: '#881337' },
  7: { ribbonBg: '#f1f5f9', ribbonInk: '#273652' },
  8: { ribbonBg: '#1e2438', ribbonInk: '#fef9c3' }
};

function resolveCardTone(
  subject: any,
  {
    isFeaturedSection = false,
    isRecommendedSection = false
  }: { isFeaturedSection?: boolean; isRecommendedSection?: boolean }
): CardVisualTone {
  const sparkLevel = normalizePrestigeLevel(subject?.prestigeLevel);
  const sparkTier = getSubjectSparkTier(sparkLevel);
  if (sparkLevel >= 1 && sparkTier.tierIndex >= 1) {
    const band =
      SPARK_RIBBON_COLORS[sparkTier.tierIndex] || SPARK_RIBBON_COLORS[1];
    const isForum = sparkLevel >= SUBJECT_SPARK_FORUM_UNLOCK_LEVEL;
    const prefix = sparkLevel >= 100 ? '👑 ✦' : '✦';
    const forumTag =
      isForum && sparkTier.tierIndex >= 2 && sparkTier.tierIndex <= 3
        ? ' · Forum'
        : '';
    return {
      ribbonBg: band.ribbonBg,
      ribbonInk: band.ribbonInk,
      ribbonText: `${prefix} Spark Lv.${sparkLevel} · ${sparkTier.tierName}${forumTag}`
    };
  }

  const isFeatured = Boolean(isFeaturedSection || subject?.isFeatured);
  if (isFeatured) {
    return {
      chip: {
        label: '★ Featured',
        bg: 'var(--tw-accent-tint, #eff6ff)',
        ink: 'var(--tw-accent-ink, #1d4ed8)',
        border: 'var(--tw-accent-border, #bfdbfe)'
      }
    };
  }

  const isRecommended = Boolean(
    isRecommendedSection ||
      (Array.isArray(subject?.recommendations) &&
        subject.recommendations.length > 0) ||
      Number(subject?.totalRecommendations || 0) > 0
  );
  if (isRecommended) {
    return {
      chip: {
        label: '♥ Recommended',
        bg: 'var(--tw-partner-tint, #eef2ff)',
        ink: 'var(--tw-partner-ink, #4338ca)',
        border: 'var(--tw-partner-border, #c7d2fe)'
      }
    };
  }

  const replyCount = Number(subject?.numComments ?? subject?.commentCount ?? 0);
  const lastActivity = Number(
    subject?.lastInteraction || subject?.timeStamp || 0
  );
  const isActive =
    replyCount >= 5 ||
    (replyCount > 0 &&
      lastActivity > 0 &&
      Date.now() / 1000 - lastActivity <= 48 * 3600);
  if (isActive) {
    return {
      chip: {
        label: 'Active',
        bg: '#f1f5f9',
        ink: '#475569',
        border: '#e2e8f0'
      }
    };
  }

  return {};
}

function resolveAttachmentImageUrl(subject: any): string | null {
  if (!subject || subject.secretHidden) return null;
  const thumb = String(subject.thumbUrl || '').trim();
  if (thumb) {
    return thumb.startsWith('http')
      ? thumb
      : `${cloudFrontURL}${thumb.startsWith('/') ? '' : '/'}${thumb}`;
  }
  const filePath = String(subject.filePath || '').trim();
  const fileName = String(subject.fileName || '').trim();
  if (filePath && fileName) {
    const { fileType } = getFileInfoFromFileName(fileName);
    if (fileType === 'image') {
      return `${cloudFrontURL}/attachments/subject/${filePath}/${encodeURIComponent(
        fileName
      )}`;
    }
  }
  return null;
}

function resolveRootMediaUrl(subject: any): string | null {
  if (!subject || subject.secretHidden) return null;
  const rootType = String(subject.rootType || '');
  const rootObj = subject.rootObj;
  if (rootType === 'video') {
    const videoCode = String(rootObj?.content || '').trim();
    if (videoCode && /^[A-Za-z0-9_-]{6,20}$/.test(videoCode)) {
      return `https://img.youtube.com/vi/${videoCode}/mqdefault.jpg`;
    }
  }
  if (rootType === 'url') {
    const urlThumb = String(rootObj?.thumbUrl || '').trim();
    if (urlThumb && /^https?:\/\//i.test(urlThumb)) {
      return urlThumb;
    }
  }
  return null;
}

function stripExcerpt(text: string): string {
  return String(text || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[#*_`>[\]()!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function SubjectThumbnail({ subject }: { subject: any }) {
  const [imgFailed, setImgFailed] = useState(false);

  const attachmentUrl = resolveAttachmentImageUrl(subject);
  if (attachmentUrl && !imgFailed) {
    return (
      <div className={thumbBoxClass}>
        <img
          src={attachmentUrl}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  const sparkCoverKey =
    typeof subject?.sparkCoverKey === 'string' &&
    subject.sparkCoverKey &&
    subject.sparkCoverKey !== 'none'
      ? subject.sparkCoverKey
      : null;
  if (sparkCoverKey) {
    return (
      <div className={thumbBoxClass} aria-hidden="true">
        <SparkForumCoverScene coverKey={sparkCoverKey as any} />
      </div>
    );
  }

  const rootUrl = resolveRootMediaUrl(subject);
  if (rootUrl && !imgFailed) {
    return (
      <div className={thumbBoxClass}>
        <img
          src={rootUrl}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  // Zero fake placeholder icons for text-only subjects (10-12 ruling).
  return null;
}

export default function SubjectCardGrid({
  subjects,
  anchorPrefix,
  onOpenSubject,
  isFeaturedSection = false,
  isRecommendedSection = false
}: {
  subjects: any[];
  anchorPrefix: string;
  onOpenSubject?: (subject: any, index: number) => void;
  isFeaturedSection?: boolean;
  isRecommendedSection?: boolean;
}) {
  const navigate = useNavigate();

  return (
    <div className={gridClass} data-testid={`subjects-grid-${anchorPrefix}`}>
      {subjects.map((subject, index) => {
        const excerpt = stripExcerpt(subject.description);
        const replyCount = Number(
          subject.numComments ?? subject.commentCount ?? 0
        );
        const likeCount = Array.isArray(subject.likes)
          ? subject.likes.length
          : Number(subject.numLikes || 0);
        const tone = resolveCardTone(subject, {
          isFeaturedSection,
          isRecommendedSection
        });

        return (
          <article
            key={subject.id}
            className={cardShellClass}
            data-scroll-anchor-id={`explore-subjects:${anchorPrefix}:${subject.id}`}
            data-scroll-anchor-secondary-id={String(subject.id)}
            data-scroll-anchor-content-key={`subject:${subject.id}`}
            onClick={() => {
              onOpenSubject?.(subject, index);
              navigate(`/subjects/${subject.id}`);
            }}
          >
            <div className={cardBodyClass}>
              <div className={mainRowClass}>
                <div className={textColClass}>
                  {tone.chip ? (
                    <span
                      className={statusChipClass}
                      style={{
                        background: tone.chip.bg,
                        color: tone.chip.ink,
                        border: `1px solid ${tone.chip.border}`
                      }}
                    >
                      {tone.chip.label}
                    </span>
                  ) : null}
                  <h3 className={titleClass}>{subject.title}</h3>
                  {excerpt ? <p className={excerptClass}>{excerpt}</p> : null}
                  {!subject.secretHidden && (
                    <WritingProvenanceBadge
                      {...subject}
                      contentType="subject"
                      contentId={subject.id}
                    />
                  )}
                </div>
                <SubjectThumbnail subject={subject} />
              </div>

              <div className={metaRowClass}>
                <span onClick={(e) => e.stopPropagation()}>
                  {subject.uploader?.username ? (
                    <UsernameText user={subject.uploader} />
                  ) : (
                    'Community'
                  )}
                  {subject.timeStamp ? ` · ${timeSince(subject.timeStamp)}` : ''}
                </span>
                <span style={{ display: 'inline-flex', gap: '10px' }}>
                  {likeCount > 0 ? (
                    <span>
                      <Icon icon="thumbs-up" /> {likeCount}
                    </span>
                  ) : null}
                  <span>
                    <Icon icon="comment" /> {replyCount}
                  </span>
                </span>
              </div>
            </div>

            {tone.ribbonText ? (
              <div
                className={sparkRibbonClass}
                style={{
                  background: tone.ribbonBg,
                  color: tone.ribbonInk
                }}
              >
                <span>{tone.ribbonText}</span>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
