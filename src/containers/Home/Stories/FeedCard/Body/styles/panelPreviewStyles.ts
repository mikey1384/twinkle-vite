import { embedFrame } from '~/components/embedCardStyles';
import {
  Color,
  borderRadius,
  desktopMinWidth,
  tabletMaxWidth
} from '~/constants/css';

// These compact cards draw their own frame and grow with their text. Keep
// the sizing estimate for skeletons only, then let useCardWindow measure.
const framedTarget = ':is(.home-feed-card__target-preview--type-domainLaunch, .home-feed-card__target-preview--type-spotlightMoment)';

export const panelPreviewStyles = `
  /* Targets use their compact natural height and may grow for wrapped names
     or a listing. Keep the surrounding body flexible so nothing is clipped. */
  &.home-feed-card__body:has(> .home-feed-card__target-preview--type-url),
  &.home-feed-card__body:has(> .home-feed-card__target-preview--type-video),
  &.home-feed-card__body:has(> .home-feed-card__target-preview--type-build),
  &.home-feed-card__body:has(> .home-feed-card__target-preview--type-subject),
  &.home-feed-card__body:has(> .home-feed-card__target-preview--size-picture),
  &.home-feed-card__body:has(> .home-feed-card__target-preview--size-ai-card),
  &.home-feed-card__body:has(
      > .home-feed-card__target-preview--size-media-comment
    ),
  &.home-feed-card__body:has(
      > .home-feed-card__target-preview--size-subject-book
    ) {
    flex-basis: auto;
    height: auto;
  }
  &.home-feed-card__body:has(> .home-feed-card__panel-preview--size-bounty),
  &.home-feed-card__body:has(> .home-feed-card__target-preview--type-bounty),
  &.home-feed-card__body:has(
      > .home-feed-card__panel-preview--size-domain-launch
    ),
  &.home-feed-card__body:has(> .home-feed-card__target-preview${framedTarget}) {
    flex-basis: auto;
    height: auto;
  }
  .home-feed-card__panel-preview--size-bounty.home-feed-card__panel-preview,
  .home-feed-card__target-preview--type-bounty.home-feed-card__target-preview {
    height: auto;
    min-height: 0;
    overflow: visible;
  }
  .home-feed-card__panel-preview--size-domain-launch.home-feed-card__panel-preview,
  .home-feed-card__target-preview${framedTarget} {
    height: auto;
    min-height: 0;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
  }
  .home-feed-card__target-preview--type-bounty,
  ${framedTarget} {
    padding: 0;
  }
  .home-feed-card__panel-preview,
  .home-feed-card__target-preview {
    position: relative;
    box-sizing: border-box;
    width: 100%;
    overflow: hidden;
    border-radius: ${borderRadius};
    background: #fff;
  }
  .home-feed-card__panel-preview {
    height: max(20rem, 200px);
    border: 0;
    background: transparent;
  }
  .home-feed-card__target-preview {
    ${embedFrame}
    container-type: inline-size;
  }
  /* Wide subject previews own their shared frame so the home-feed target and
     full-width rich-text embed cannot drift into different card treatments. */
  .home-feed-card__target-preview--type-picture,
  .home-feed-card__target-preview--type-subject {
    border: 0;
    background: transparent;
  }
  /* The Arena paper also draws its own frame but uses a fixed slot. */
  .home-feed-card__target-preview--type-arenaChallenge.home-feed-card__target-preview,
  .home-feed-card__target-preview${framedTarget} {
    border: 0;
    border-radius: 0;
    background: transparent;
  }
  .home-feed-card__target-preview--type-aiCard {
    display: flex;
    align-items: center;
    padding: 0;
  }
  .home-feed-card__target-preview[data-feed-card-interactive='true'] {
    cursor: pointer;
  }
  .home-feed-card__panel-preview--has-attachment,
  .home-feed-card__panel-preview--build,
  .home-feed-card__panel-preview--daily-goals,
  .home-feed-card__panel-preview--pass,
  .home-feed-card__panel-preview--reflection,
  .home-feed-card__panel-preview--shared-topic,
  .home-feed-card__panel-preview--url,
  .home-feed-card__panel-preview--video {
    height: max(22rem, 220px);
  }
  .home-feed-card__panel-preview--rich-embed {
    height: max(27rem, 270px);
  }
  .home-feed-card__panel-preview--reflection {
    height: max(34rem, 340px);
  }
  .home-feed-card__panel-preview--reflection-compact {
    height: max(18rem, 270px);
  }
  .home-feed-card__panel-preview--subject {
    height: max(32rem, 320px);
  }
  .home-feed-card__panel-preview--subject-media-compact {
    height: max(21rem, 210px);
  }
  .home-feed-card__panel-preview--secret {
    height: max(12rem, 120px);
  }
  .home-feed-card__panel-preview--build {
    height: max(18rem, 180px);
  }
  .home-feed-card__panel-preview--subject-minimal {
    height: max(12rem, 120px);
  }
  .home-feed-card__panel-preview--profile-panel {
    height: max(24rem, 240px);
  }
  .home-feed-card__panel-preview--attachment-only {
    height: max(12rem, 120px);
  }
  .home-feed-card__panel-preview--text-compact {
    height: max(11rem, 110px);
  }
  .home-feed-card__panel-preview--text-tall {
    height: max(32rem, 320px);
  }
  .home-feed-card__panel-preview--reflection-tight {
    height: max(22rem, 220px);
  }
  .home-feed-card__panel-preview--size-attachment-only {
    height: max(12rem, 120px);
  }
  .home-feed-card__panel-preview--size-ai-story-listening {
    height: max(18rem, 180px);
  }
  .home-feed-card__panel-preview--size-ai-story-reading {
    height: max(20rem, 200px);
  }
  .home-feed-card__panel-preview--size-build {
    height: max(18rem, 180px);
  }
  .home-feed-card__panel-preview--size-compact {
    height: max(11rem, 110px);
  }
  .home-feed-card__panel-preview--size-compact-desktop {
    height: max(11rem, 110px);
  }
  /* A short comment above a target hugs its lines (helpers/sizing.ts
     getTargetTextFitPanelHeight); the card frame budgets this exact height. */
  .home-feed-card__panel-preview--size-compact.home-feed-card__panel-preview--text-fit {
    height: var(--home-feed-card-text-fit-panel-height, max(11rem, 110px));
  }
  .home-feed-card__panel-preview--size-fallback {
    height: max(20rem, 200px);
  }
  .home-feed-card__panel-preview--size-media {
    height: max(22rem, 220px);
  }
  .home-feed-card__panel-preview--size-picture-post {
    height: max(46rem, 460px);
  }
  .home-feed-card__panel-preview--url,
  .home-feed-card__panel-preview--size-url {
    height: max(25rem, 250px);
  }
  .home-feed-card__panel-preview--size-media-attachment {
    height: max(40rem, 400px);
  }
  .home-feed-card__panel-preview--size-media-attachment-with-text {
    height: max(45rem, 450px);
  }
  .home-feed-card__panel-preview--pass,
  .home-feed-card__panel-preview--size-pass {
    height: max(18.5rem, 185px);
  }
  .home-feed-card__panel-preview--size-mission-poster {
    height: max(36rem, 360px);
  }
  .home-feed-card__panel-preview--size-profile {
    height: max(24rem, 240px);
  }
  .home-feed-card__panel-preview--size-arena-challenge {
    height: max(32rem, 320px);
  }
  .home-feed-card__panel-preview--size-arena-daily {
    height: max(32rem, 320px);
  }
  .home-feed-card__panel-preview--size-reflection {
    height: max(27rem, 270px);
  }
  .home-feed-card__panel-preview--size-reflection-tall {
    height: max(34rem, 340px);
  }
  .home-feed-card__panel-preview--size-reflection-tight {
    height: max(22rem, 220px);
  }
  .home-feed-card__panel-preview--size-reflection-picture {
    height: max(30rem, 300px);
  }
  .home-feed-card__panel-preview--size-rich-image-compact {
    height: max(20rem, 200px);
  }
  .home-feed-card__panel-preview--size-rich-embed {
    height: max(27rem, 270px);
  }
  .home-feed-card__panel-preview--size-rich-embed-compact {
    height: max(21rem, 210px);
  }
  .home-feed-card__panel-preview--size-secret {
    height: max(12rem, 120px);
  }
  .home-feed-card__panel-preview--size-standard {
    height: max(20rem, 200px);
  }
  .home-feed-card__panel-preview--size-subject-media {
    height: max(21rem, 210px);
  }
  .home-feed-card__panel-preview--size-subject-minimal {
    height: max(12rem, 120px);
  }
  .home-feed-card__panel-preview--size-subject-root {
    height: max(15.5rem, 155px);
  }
  .home-feed-card__panel-preview--size-subject-root-text {
    height: max(29rem, 290px);
  }
  .home-feed-card__panel-preview--size-subject-comment-embed {
    height: var(--home-feed-card-comment-embed-panel-height, 100%);
  }
  .home-feed-card__panel-preview--size-subject-rich-embed {
    height: max(34rem, 340px);
  }
  .home-feed-card__panel-preview--size-subject-secret-compact {
    height: max(19rem, 190px);
  }
  .home-feed-card__panel-preview--size-subject-secret-fit {
    height: var(--home-feed-card-subject-secret-panel-height, 100%);
  }
  .home-feed-card__panel-preview--size-subject-secret-preview {
    height: max(22.5rem, 225px);
  }
  .home-feed-card__panel-preview--size-subject-secret-media {
    height: max(25rem, 250px);
  }
  .home-feed-card__panel-preview--size-subject-tall,
  .home-feed-card__panel-preview--size-tall {
    height: max(32rem, 320px);
  }
  .home-feed-card__target-preview {
    height: max(13rem, 130px);
  }
  .home-feed-card__target-preview--compact {
    height: max(8.5rem, 85px);
  }
  .home-feed-card__target-preview--size-compact {
    height: max(8.5rem, 85px);
  }
  .home-feed-card__target-preview--size-fallback,
  .home-feed-card__target-preview--size-standard {
    height: max(13rem, 130px);
  }
  .home-feed-card__target-preview--size-build-comment {
    height: max(15.5rem, 155px);
  }
  .home-feed-card__target-preview.home-feed-card__target-preview--type-url,
  .home-feed-card__target-preview.home-feed-card__target-preview--type-video,
  .home-feed-card__target-preview.home-feed-card__target-preview--type-build,
  .home-feed-card__target-preview.home-feed-card__target-preview--type-subject,
  .home-feed-card__target-preview--size-picture,
  .home-feed-card__target-preview--size-ai-card,
  .home-feed-card__target-preview--size-media-comment,
  .home-feed-card__target-preview--size-subject-book {
    height: auto;
    flex: 0 0 auto;
  }
  /* Prompt target: chip + title + instructions well. Must match
     TARGET_HEIGHT_REM['shared-prompt'] in helpers/sizing.ts — the card frame
     budgets this exact height. */
  .home-feed-card__target-preview--size-shared-prompt {
    height: max(16rem, 160px);
  }
  .home-feed-card__target-preview--size-rich-media-comment {
    height: max(20rem, 200px);
  }
  /* A finished mission's poster draws its own frame. Must match
     TARGET_HEIGHT_REM['mission-poster'] in helpers/sizing.ts. */
  .home-feed-card__target-preview--size-mission-poster.home-feed-card__target-preview {
    height: max(26rem, 260px);
    padding: 0;
    border: 0;
    background: transparent;
  }
  /* Compact Arena paper. Must match TARGET_HEIGHT_REM['arena-challenge'] in
     helpers/sizing.ts — the card frame budgets this exact height. */
  .home-feed-card__target-preview--size-arena-challenge {
    height: max(16rem, 160px);
  }
  /* Subject target carrying a promoted description embed (profile card,
     image, YouTube). Must match TARGET_HEIGHT_REM['subject-embed'] in
     helpers/sizing.ts — the card frame budgets this exact height. */
  .home-feed-card__target-preview--size-subject-embed {
    height: max(23rem, 230px);
  }
  .home-feed-card__target-preview > * {
    pointer-events: none;
  }
  .home-feed-card__target-preview .home-feed-card__target-comment-preview,
  .home-feed-card__target-preview .compact-comment-embed__copy,
  .home-feed-card__target-preview .compact-comment-embed__meta,
  .home-feed-card__target-preview .compact-comment-embed__username,
  .home-feed-card__target-preview .compact-comment-embed__username * {
    pointer-events: auto;
  }
  @media (min-width: ${desktopMinWidth}) and (max-width: ${tabletMaxWidth}) {
    &.home-feed-card__body.home-feed-card__body--tablet-media-attachment:has(
      > .home-feed-card__target-preview--size-media-comment
    ) {
      flex-basis: auto;
      height: auto;
    }
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__panel-preview--size-media-attachment-with-text {
      height: max(31rem, 310px);
    }
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__target-preview--size-compact {
      height: max(8.5rem, 85px);
    }
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__target-preview--size-fallback,
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__target-preview--size-standard:where(:not(${framedTarget})) {
      height: max(12rem, 120px);
    }
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__target-preview--size-build-comment {
      height: max(12rem, 120px);
    }
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__target-preview--size-shared-prompt {
      height: max(15rem, 150px);
    }
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__target-preview--size-rich-media-comment {
      height: max(18rem, 180px);
    }
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__target-preview--size-subject-embed {
      height: max(20rem, 200px);
    }
    &.home-feed-card__body--tablet-media-attachment
      .home-feed-card__target-preview--size-arena-challenge {
      height: max(14.5rem, 145px);
    }
  }
  h3:where(:not(.rich-text--block-preview *), .rich-text-embedded-component *) {
    margin: 0;
    padding-bottom: 0.08em;
    color: ${Color.black()};
    font-size: max(2rem, 20px);
    font-weight: 800;
    line-height: 1.28;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    text-overflow: ellipsis;
  }
  p {
    margin: 0;
  }
`;
