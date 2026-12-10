import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { shouldShowSparkTreeButton } from '~/helpers/subjectSparkForum';
import SparkForumIcon from './SparkForumIcon';
import { useSparkForum } from './SparkForumContext';

const ownerButtonCss = css`
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin-left: 0.8rem;
  padding: 0.3rem 0.5rem 0.3rem 0.9rem;
  border-radius: 999px;
  border: 1px solid #d6dbe4;
  background: #fff;
  color: #374151;
  font: inherit;
  font-size: 1.15rem;
  font-weight: 800;
  line-height: 1.4;
  vertical-align: middle;
  white-space: nowrap;
  box-shadow: 0 1px 0 #e1e6ee;
  transition:
    border-color 0.15s,
    transform 0.1s;
  &:hover {
    border-color: #1fae6b;
  }
  &:active {
    transform: translateY(1px);
  }
  svg {
    width: 1.3rem;
    height: 1.3rem;
    color: #16804f;
  }
  .spark-owner-button__pill {
    display: inline-flex;
    align-items: center;
    padding: 0 0.6rem;
    border-radius: 999px;
    font-size: 1.05rem;
    font-weight: 900;
    background: #1fae6b;
    color: #fff;
    border: 1px solid #0f6b40;
  }
  .spark-owner-button__pill[data-empty='true'] {
    background: #f1f5f9;
    color: #64748b;
    border-color: #e1e6ee;
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin-left: 0.5rem;
  }
`;

// A quiet Lv.10+ button for the owner (even in plain mode, so the owner can
// always open the tree and opt in) and for Co-Keepers of an active forum.
// Every other surface renders nothing.
export default function SparkTreeOwnerButton({ subjectId }: { subjectId: number }) {
  const forum = useSparkForum();
  const sparkForum = forum?.sparkForum;
  if (
    !forum ||
    !sparkForum ||
    forum.subjectId !== Number(subjectId) ||
    !shouldShowSparkTreeButton(sparkForum)
  ) {
    return null;
  }
  const isOwner = sparkForum.viewerRole === 'owner';
  return (
    <button
      type="button"
      className={ownerButtonCss}
      onClick={() =>
        isOwner ? forum.setTreeOpen(true) : forum.openControls('content')
      }
      aria-label={
        isOwner
          ? `Spark Tree: ${sparkForum.availableBranchPoints} Branch Points to spend`
          : 'Keeper tools'
      }
    >
      <SparkForumIcon name={isOwner ? 'tree' : 'shield'} />
      {isOwner ? (sparkForum.plainMode ? 'Customize' : 'Spark Tree') : 'Keeper tools'}
      {isOwner ? (
        <span
          className="spark-owner-button__pill"
          data-empty={sparkForum.availableBranchPoints > 0 ? undefined : 'true'}
        >
          {sparkForum.availableBranchPoints}
        </span>
      ) : null}
    </button>
  );
}
