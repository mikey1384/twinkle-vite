import React from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Icon from '~/components/Icon';
import UsernameText from '~/components/Texts/UsernameText';
import { timeSince } from '~/helpers/timeStampHelpers';

const gridClass = css`
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 16px;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    gap: 12px;
  }
`;

const cardClass = css`
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  padding: 16px 18px;
  box-sizing: border-box;
  min-width: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  min-height: 136px;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease;
  &:hover {
    border-color: #cbd5e1;
    transform: translateY(-1px);
  }
`;

const titleClass = css`
  margin: 0;
  font-size: 16px;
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
  line-height: 1.48;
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

const effortBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 9999px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
`;

function stripExcerpt(text: string): string {
  return String(text || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[#*_`>[\]()!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function SubjectCardGrid({
  subjects,
  anchorPrefix,
  onOpenSubject
}: {
  subjects: any[];
  anchorPrefix: string;
  onOpenSubject?: (subject: any, index: number) => void;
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
        const rewardLevel = Number(subject.rewardLevel || 0);

        return (
          <article
            key={subject.id}
            className={cardClass}
            data-scroll-anchor-id={`explore-subjects:${anchorPrefix}:${subject.id}`}
            data-scroll-anchor-secondary-id={String(subject.id)}
            data-scroll-anchor-content-key={`subject:${subject.id}`}
            onClick={() => {
              onOpenSubject?.(subject, index);
              navigate(`/subjects/${subject.id}`);
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '10px'
                }}
              >
                <h3 className={titleClass}>{subject.title}</h3>
                {rewardLevel > 0 ? (
                  <span className={effortBadgeClass}>
                    <Icon icon="star" />
                    <span>{rewardLevel}</span>
                  </span>
                ) : null}
              </div>
              {excerpt ? <p className={excerptClass}>{excerpt}</p> : null}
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
          </article>
        );
      })}
    </div>
  );
}
