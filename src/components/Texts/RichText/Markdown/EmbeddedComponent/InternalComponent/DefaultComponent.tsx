import { embedCard, embedMeta, embedTitle } from '~/components/embedCardStyles';
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { SITE_URL_LABEL } from '~/constants/siteBrand';
import PublicGroupAvatar from '~/components/PublicGroupAvatar';
import { formatPublicGroupMembers } from '~/helpers/publicGroupFeed';
import { publicGroupLinkId, type PublicGroupPreview } from '~/helpers/publicGroupPreviews';
import PublicGroupLink from './PublicGroupLink';

interface DefaultEmbedPreviewConfig {
  description: string;
  icon: string;
  title: string;
}

const getDescriptionForLinkType: { [key: string]: (src: string) => string } = {
  users: (src) => {
    const parts = src.split('/');
    const username = parts[2];
    const type = parts[3];
    const subtype = parts[4];
    const byUser = subtype === 'byuser' ? 'Created' : 'Posted';
    const contentByUser = type === 'byuser' ? 'Content Created' : 'Posts';

    switch (type) {
      case 'all':
        if (subtype === 'byuser') {
          return `All Content Created by ${username}`;
        } else {
          return `All ${contentByUser} by ${username}`;
        }
      case 'watched':
        return `Videos Watched by ${username}`;
      case 'likes':
        if (subtype) {
          return `${
            subtype === 'all' ? 'All Posts' : capitalize(subtype)
          } Liked by ${username}`;
        } else {
          return `All Liked Posts by ${username}`;
        }
      case 'comments':
        return `Comments ${byUser} by ${username}`;
      case 'videos':
        return `Videos ${byUser} by ${username}`;
      case 'links':
        if (subtype === 'byuser') {
          return `Webpages Created by ${username}`;
        } else {
          return `Links ${byUser} by ${username}`;
        }
      case 'subjects':
        return `Subjects ${byUser} by ${username}`;
      case 'ai-stories':
        return `AI Stories ${byUser} by ${username}`;
      default:
        return `${username}'s Profile`;
    }
  },
  'ai-cards': () => 'Explore AI Cards',
  'shared-prompts': (src) => {
    const promptId = getPathParts(src)[1] || getSearchParam(src, 'promptId');
    return promptId ? 'View Shared Prompt' : 'Browse Shared Prompts';
  },
  missions: (src) => {
    const mission = getPathParts(src)[1];
    if (!mission) {
      return `Browse Missions`;
    }
    return `Mission: ${mission.replace(/-/g, ' ')}`;
  },
  chat: (src) => {
    const chatType = getPathParts(src)[1];
    if (chatType === 'vocabulary') {
      return 'Collect Vocabulary';
    } else if (chatType === 'ai-cards') {
      return 'Collect AI Cards';
    } else {
      return 'Chat';
    }
  },
  explore: (src) => {
    const exploreType = getPathParts(src)[0] || 'content';
    return `Explore ${capitalize(exploreType)}`;
  },
  app: () => 'Browse Lumine Apps',
  apps: () => 'Browse Lumine Apps',
  build: () => 'Browse Lumine Apps',
  builds: () => 'Browse Lumine Apps',
  comments: () => 'Browse Comments',
  'ai-stories': () => 'Browse AI Stories',
  'daily-reflections': () => 'Browse Daily Reflections',
  'achievement-unlocks': (src) => {
    return getPathParts(src)[1] ? 'View Achievement' : 'Achievement Unlocks';
  },
  achievements: (src) => {
    return getPathParts(src)[1] ? 'View Achievement' : 'Achievements';
  }
};

export default function DefaultComponent({
  isPreview,
  linkType,
  src
}: {
  isPreview?: boolean;
  linkType: string;
  src: string;
}) {
  const appliedLinkType = useMemo(() => {
    const exploreType = ['subjects', 'videos', 'links'];
    if (exploreType.includes(linkType)) {
      return 'explore';
    }
    return linkType;
  }, [linkType]);
  const linkLabel = useMemo(
    () =>
      getDescriptionForLinkType[appliedLinkType]?.(src) ||
      getGenericTitle(linkType),
    [appliedLinkType, linkType, src]
  );
  const previewConfig = useMemo(
    () =>
      getDefaultEmbedPreviewConfig({
        appliedLinkType,
        linkLabel,
        linkType,
        src
      }),
    [appliedLinkType, linkLabel, linkType, src]
  );

  if (!isPreview) {
    return (
      <div>
        <Link to={src} style={{ fontWeight: 'bold' }}>
          <u>{linkLabel}</u>
        </Link>
      </div>
    );
  }
  const pathId = publicGroupLinkId(src);
  return pathId ? (
    <PublicGroupLink pathId={pathId}>{renderCard}</PublicGroupLink>
  ) : renderCard();

  function renderCard(group?: PublicGroupPreview) {
    return (
      <Link
        className={`${compactDefaultEmbedClass} compact-default-internal-embed`}
        to={src}
        onClick={(event) => event.stopPropagation()}
      >
        {group ? (
          <div aria-hidden="true" className="link-artwork">
            <PublicGroupAvatar
              name={group.channelName}
              projectUrl={group.project?.thumbnailUrl}
              thumbPath={group.thumbPath}
            />
          </div>
        ) : (
          <span aria-hidden="true" className="link-icon">
            <Icon icon={previewConfig.icon} />
          </span>
        )}
        <span className="link-copy">
          <strong>{group?.channelName || previewConfig.title}</strong>
          <span className={group ? 'link-meta group-meta' : 'link-meta'}>
            {group
              ? `${group.project ? 'Team Chat' : 'Public group'} · ${formatPublicGroupMembers(group.memberCount)}`
              : previewConfig.description}
          </span>
        </span>
        <span className="link-action">
          {group && <span>{group.project ? 'Open chat' : 'Open group'}</span>}
          <Icon aria-hidden="true" icon="arrow-right" />
        </span>
      </Link>
    );
  }
}

const compactDefaultEmbedClass = css`
  ${embedCard}
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: max(1rem, 10px);
  container-type: inline-size;
  width: 100%;
  text-decoration: none;
  &:hover, &:hover *, &:focus-visible * {
    text-decoration: none;
  }
  .link-artwork {
    width: max(4.2rem, 42px);
    height: max(4.2rem, 42px);
    > div {
      font-size: max(2rem, 20px);
    }
  }
  .link-icon {
    display: inline-flex;
    width: max(3rem, 30px);
    justify-content: center;
    color: var(--tw-accent, #387ac3);
    font-size: max(1.9rem, 19px);
  }
  .link-action {
    ${embedMeta}
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--tw-link, #2563a5);
    white-space: nowrap;
    @container (max-width: 355px) {
      span {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    }
  }
  .link-copy {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 0.3rem;
    strong {
      ${embedTitle}
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  }
  .link-meta {
    ${embedMeta}
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    &.group-meta {
      white-space: normal;
    }
  }
`;

function getDefaultEmbedPreviewConfig({
  appliedLinkType,
  linkLabel,
  linkType,
  src
}: {
  appliedLinkType: string;
  linkLabel: string;
  linkType: string;
  src: string;
}): DefaultEmbedPreviewConfig {
  const pathParts = getPathParts(src);
  const linkSubType = pathParts[1] || '';

  if (appliedLinkType === 'explore') {
    return getExplorePreviewConfig({ linkLabel, linkType });
  }

  if (linkType === 'chat' && linkSubType === 'vocabulary') {
    return {
      description: 'Practice saved words and grow your vocabulary.',
      icon: 'book',
      title: linkLabel
    };
  }

  if (linkType === 'chat' && linkSubType === 'ai-cards') {
    return {
      description: 'Open the AI card collection from chat.',
      icon: 'sparkles',
      title: linkLabel
    };
  }

  switch (appliedLinkType) {
    case 'missions':
      return {
        description: 'Find guided missions, tasks, and rewards.',
        icon: 'clipboard-check',
        title: linkLabel
      };
    case 'ai-cards':
      return {
        description: 'Browse cards, filters, and collection paths.',
        icon: 'sparkles',
        title: linkLabel
      };
    case 'shared-prompts':
      return {
        description: 'Browse reusable prompts shared by the community.',
        icon: 'book-open',
        title: linkLabel
      };
    case 'achievement-unlocks':
      return {
        description: 'Open recent unlocks and achievement progress.',
        icon: 'trophy',
        title: linkLabel
      };
    case 'achievements':
      return {
        description: 'Explore this achievement and how to earn it.',
        icon: 'certificate',
        title: linkLabel
      };
    case 'app':
    case 'apps':
    case 'build':
    case 'builds':
      return {
        description: 'Browse Lumine apps and interactive builds.',
        icon: 'rocket',
        title: linkLabel
      };
    case 'comments':
      return {
        description: 'Open comments and conversation threads.',
        icon: 'comment',
        title: linkLabel
      };
    case 'ai-stories':
      return {
        description: 'Browse AI reading and listening stories.',
        icon: 'book-open',
        title: linkLabel
      };
    case 'daily-reflections':
      return {
        description: 'Browse daily reflection prompts and responses.',
        icon: 'sparkles',
        title: linkLabel
      };
    case 'users':
      return {
        description: 'Open this profile or profile collection.',
        icon: 'user',
        title: linkLabel
      };
    default:
      return {
        description: SITE_URL_LABEL.replace(/^www\./, '') + src.split(/[?#]/, 1)[0],
        icon: linkType === 'chat' ? 'comments' : 'link',
        title: linkLabel
      };
  }
}

function getExplorePreviewConfig({
  linkLabel,
  linkType
}: {
  linkLabel: string;
  linkType: string;
}): DefaultEmbedPreviewConfig {
  if (linkType === 'videos') {
    return {
      description: 'Browse shared videos and lessons.',
      icon: 'play',
      title: linkLabel
    };
  }
  if (linkType === 'links') {
    return {
      description: 'Browse shared webpages and resources.',
      icon: 'link',
      title: linkLabel
    };
  }
  return {
    description: 'Browse active subjects and discussions.',
    icon: 'comments',
    title: linkLabel
  };
}

function getPathParts(src: string) {
  const normalizedSrc = String(src || '')
    .replace(/<u>|<\/u>/g, '__')
    .trim();
  try {
    const url = new URL(normalizedSrc, 'https://twinkle.local');
    return url.pathname.replace(/^\/+/, '').split('/').filter(Boolean);
  } catch {
    return normalizedSrc
      .split('?')[0]
      .split('#')[0]
      .replace(/^\/+/, '')
      .split('/')
      .filter(Boolean);
  }
}

function getSearchParam(src: string, key: string) {
  const normalizedSrc = String(src || '')
    .replace(/<u>|<\/u>/g, '__')
    .trim();
  try {
    const url = new URL(normalizedSrc, 'https://twinkle.local');
    return url.searchParams.get(key);
  } catch {
    const search = normalizedSrc.includes('?')
      ? normalizedSrc.split('?')[1].split('#')[0]
      : '';
    return new URLSearchParams(search).get(key);
  }
}

function getGenericTitle(linkType: string) {
  if (!linkType) return 'Home';
  return capitalize(linkType.split(/[?#]/, 1)[0].replace(/-/g, ' '));
}

function capitalize(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
