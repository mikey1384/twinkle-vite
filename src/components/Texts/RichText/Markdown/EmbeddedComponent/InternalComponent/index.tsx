import React, { useMemo } from 'react';
import BookEmbed from '~/components/Books/BookEmbed';
import LandEmbed from '~/components/LandEmbed';
import { isMagazineIssuePath } from '~/containers/Magazine/issue';
import { isNewspaperPath } from '~/helpers/newspaperLinks';
import { parseBookLink } from '~/helpers/bookEmbedHelpers';
import { parseLandLink } from '~/helpers/landLinks';
import ErrorBoundary from '~/components/ErrorBoundary';
import MainContentComponent, { LazyProfileAppEmbed } from './MainContentComponent';
import MissionComponent from './MissionComponent';
import MissionPassComponent from './MissionPassComponent';
import UserComponent from './UserComponent';
import DefaultComponent from './DefaultComponent';
import MagazineEmbed from './MagazineEmbed';
import NewspaperEmbed from './NewspaperEmbed';
import AICardComponent from './AICardComponent';
import SharedPromptComponent from './SharedPromptComponent';
import AchievementUnlockComponent from './AchievementUnlockComponent';
import AchievementComponent from './AchievementComponent';
import OpenWandCard from '~/components/SponsoredHelp/OpenWandCard';
import LumineAppHostEmbed from '../LumineAppHostEmbed';
import {
  embeddedAppPath,
  parseAppDomainEmbedLink,
  parseLumineAppHostLink
} from '~/helpers/lumineAppEmbedLinks';
import type { PublicAppAddress } from '~/helpers/publicAppAddress';
import type {
  RichTextEmbedPreviewMode,
  RichTextSubjectPreviewVariant
} from '../../../embedPreviewMode';

export default function InternalComponent({
  rootId,
  rootType,
  src,
  buildPreviewVariant,
  commentPreviewMaxTextLines,
  commentPreviewVariant,
  embedPreviewMode,
  isPreview,
  isProfileComponent,
  showProfileApps,
  showCompactCommentTypeLabel = true,
  subjectPreviewVariant,
  theme,
  appAddress
}: {
  // the app's own address (server-verified) when this embed was written as
  // that address: the app's card then opens there instead of /app/<id>
  appAddress?: PublicAppAddress | null;
  buildPreviewVariant?: 'compact' | 'wide';
  commentPreviewMaxTextLines?: number;
  commentPreviewVariant?: 'column' | 'compact';
  embedPreviewMode?: RichTextEmbedPreviewMode;
  rootId?: number | string;
  rootType?: string;
  src: string;
  isPreview?: boolean;
  isProfileComponent?: boolean;
  showProfileApps?: boolean;
  showCompactCommentTypeLabel?: boolean;
  subjectPreviewVariant?: RichTextSubjectPreviewVariant;
  theme?: string;
}) {
  const InnerComponent = useMemo(() => {
    // A Lumine app's own address (<slug>.lumine.app, or its verified custom
    // domain written as the bare address) is the app: once resolved it
    // renders as /app/<id> with every prop kept, so it gets the same card
    // (status-message apps and profile rules included), pointed at the
    // app's canonical address as the API names it (never the written one).
    // (A Twinkle path, /..., is never one, even when it reads like a host.)
    const lumineAppLink = src.startsWith('/')
      ? null
      : parseLumineAppHostLink(src);
    const appDomainLink =
      lumineAppLink || src.startsWith('/') ? null : parseAppDomainEmbedLink(src);
    const appAddressLink = lumineAppLink || appDomainLink;
    if (appAddressLink && isProfileComponent && !showProfileApps) {
      // profile texts with no room for an app card keep a plain link
      return (
        <a href={appAddressLink.origin} target="_blank" rel="noopener noreferrer">
          {appAddressLink.host}
        </a>
      );
    }
    if (appAddressLink) {
      return (
        <LumineAppHostEmbed
          link={appAddressLink}
          isPreview={isPreview}
          theme={theme}
          renderApp={(buildId, address) => (
            <InternalComponent
              rootId={rootId}
              rootType={rootType}
              src={`/app/${buildId}`}
              appAddress={address}
              buildPreviewVariant={buildPreviewVariant}
              commentPreviewMaxTextLines={commentPreviewMaxTextLines}
              commentPreviewVariant={commentPreviewVariant}
              embedPreviewMode={embedPreviewMode}
              isPreview={isPreview}
              isProfileComponent={isProfileComponent}
              showProfileApps={showProfileApps}
              showCompactCommentTypeLabel={showCompactCommentTypeLabel}
              subjectPreviewVariant={subjectPreviewVariant}
              theme={theme}
            />
          )}
        />
      );
    }
    const urlParts = src.split('/');
    const linkType = urlParts[1];
    const linkSubType = urlParts[2];
    const contentId = linkSubType?.split(/[?#]/)?.[0];
    const book = parseBookLink(src);
    const land = parseLandLink(src);
    const mainContentTypes = [
      'videos',
      'links',
      'subjects',
      'comments',
      'ai-stories',
      'daily-reflections',
      'daily-rewards'
    ];
    if (isProfileComponent) {
      // A status message can show its owner's Lumine apps as short cards. Every other profile
      // text (bio bullets, the popup, the chat profile card) has no room for one, and the
      // remaining embed types stay plain links: a profile inside a profile would nest forever.
      if (
        showProfileApps &&
        !book &&
        !land &&
        ['app', 'apps', 'build', 'builds'].includes(linkType) &&
        contentId
      ) {
        return (
          <LazyProfileAppEmbed
            appAddress={appAddress}
            appPath={embeddedAppPath(src)}
            contentId={contentId}
            profileUserId={rootType === 'user' ? Number(rootId) || 0 : 0}
          />
        );
      }
      if (land && showProfileApps) return <LandEmbed land={land} compact />;
      return (
        <DefaultComponent linkType={linkType} src={src} />
      );
    }
    if (isMagazineIssuePath(src)) {
      const wide = rootType === 'subject' && embedPreviewMode === 'fullWidth';
      return <MagazineEmbed path={src} compact={isPreview && !wide} wide={wide} />;
    }
    if (isNewspaperPath(src)) {
      const wide = rootType === 'subject' && embedPreviewMode === 'fullWidth';
      return <NewspaperEmbed path={src} compact={isPreview && !wide} wide={wide} />;
    }
    if (book) {
      return (
        <BookEmbed
          subjectId={book.subjectId}
          path={book.path}
          compact={
            buildPreviewVariant === 'compact' ||
            embedPreviewMode === 'compactComment' ||
            embedPreviewMode === 'thumbnail'
          }
        />
      );
    }
    if (['app', 'apps', 'build', 'builds'].includes(linkType) && contentId) {
      const appCard = (
        <MainContentComponent
          appAddress={appAddress}
          appPath={embeddedAppPath(src)}
          contentType="build"
          contentId={contentId}
          buildPreviewVariant={buildPreviewVariant}
          isPreview={isPreview}
          showCompactCommentTypeLabel={showCompactCommentTypeLabel}
          theme={theme}
        />
      );
      return land ? (
        <LandEmbed
          land={land}
          appCard={appCard}
          compact={
            buildPreviewVariant === 'compact' ||
            embedPreviewMode === 'compactComment' ||
            embedPreviewMode === 'thumbnail'
          }
        />
      ) : (
        appCard
      );
    }
    if (mainContentTypes.includes(linkType) && contentId) {
      const contentType = linkType.slice(0, -1);
      return (
        <MainContentComponent
          contentType={contentType}
          contentId={contentId}
          commentPreviewMaxTextLines={commentPreviewMaxTextLines}
          commentPreviewVariant={commentPreviewVariant}
          embedPreviewMode={embedPreviewMode}
          isPreview={isPreview}
          showCompactCommentTypeLabel={showCompactCommentTypeLabel}
          subjectPreviewVariant={subjectPreviewVariant}
          theme={theme}
        />
      );
    }
    if (linkType === 'missions' && contentId) {
      return <MissionComponent src={src} isPreview={isPreview} isChat={rootType === 'chat'} />;
    }
    if (linkType === 'mission-passes' && contentId) {
      return <MissionPassComponent src={src} isPreview={isPreview} />;
    }
    if (linkType === 'users') {
      return <UserComponent src={src} isPreview={isPreview} isChat={rootType === 'chat'} />;
    }
    if (
      (linkType === 'ai-cards' ||
        (linkType === 'chat' && linkSubType === 'ai-cards')) &&
      rootType !== 'user'
    ) {
      return (
        <AICardComponent
          rootId={rootId}
          rootType={rootType}
          isPreview={isPreview}
          src={src}
        />
      );
    }
    if (linkType === 'wand' && Number(contentId) > 0) {
      return (
        <OpenWandCard
          openCardId={Number(contentId)}
          align={rootType === 'chat' ? 'left' : 'center'}
        />
      );
    }
    if (linkType === 'shared-prompts') {
      return <SharedPromptComponent src={src} isPreview={isPreview} isChat={rootType === 'chat'} />;
    }
    if (linkType === 'achievement-unlocks' && contentId) {
      return <AchievementUnlockComponent src={src} isPreview={isPreview} />;
    }
    if (linkType === 'achievements' && contentId) {
      return <AchievementComponent src={src} isPreview={isPreview} />;
    }
    return (
      <DefaultComponent linkType={linkType} src={src} isPreview />
    );
  }, [
    src,
    appAddress,
    buildPreviewVariant,
    commentPreviewMaxTextLines,
    commentPreviewVariant,
    embedPreviewMode,
    isProfileComponent,
    showProfileApps,
    isPreview,
    rootId,
    rootType,
    showCompactCommentTypeLabel,
    subjectPreviewVariant,
    theme
  ]);

  return (
    <ErrorBoundary componentPath="Texts/EmbeddedComponent/InternalComponent">
      {InnerComponent}
    </ErrorBoundary>
  );
}
