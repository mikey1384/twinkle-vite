import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import ScopedTheme from '~/theme/ScopedTheme';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

const PEEK_MIN_VISIBLE = 14;
const PEEK_MIN_CLIPPED = 10;
const PEEK_MIN_CONTENT_VISIBLE = 15;
const PEEK_MIN_CONTENT_CLIPPED = 8;
const PEEK_COMFORTABLE_CONTENT_VISIBLE = 19;
const PEEK_COMFORTABLE_CONTENT_CLIPPED = 12;
const PEEK_MIN_PAD = 6;
const PEEK_MAX_PAD = 22;
const PEEK_MIN_GAP = 2;
const PEEK_MAX_GAP = 18;

interface TabSpan {
  left: number;
  right: number;
  padLeft: number;
  padRight: number;
}

interface PeekBounds {
  minPad: number;
  maxPad: number;
  minGap: number;
  maxGap: number;
}

interface PeekAdjustment {
  padPx: number;
  gapPx: number;
}

function clampValue(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getTabContentThresholds(
  contentWidth: number,
  comfortable: boolean
): { minContentVis: number; minContentClip: number } {
  const targetVis = comfortable
    ? PEEK_COMFORTABLE_CONTENT_VISIBLE
    : PEEK_MIN_CONTENT_VISIBLE;
  const targetClip = comfortable
    ? PEEK_COMFORTABLE_CONTENT_CLIPPED
    : PEEK_MIN_CONTENT_CLIPPED;

  if (contentWidth <= 0) {
    return { minContentVis: 0, minContentClip: 0 };
  }
  if (contentWidth >= targetVis + targetClip) {
    return { minContentVis: targetVis, minContentClip: targetClip };
  }
  // For very short labels (e.g. "All"), split proportionally so both sides peek.
  const ratio = targetVis / (targetVis + targetClip);
  return {
    minContentVis: contentWidth * ratio,
    minContentClip: contentWidth * (1 - ratio)
  };
}

function isTabVisuallyPeeking(
  containerWidth: number,
  boxLeft: number,
  boxRight: number,
  padLeft: number,
  padRight: number,
  comfortable: boolean
) {
  const boxVisible = containerWidth - boxLeft;
  const boxClipped = boxRight - containerWidth;
  if (boxVisible < PEEK_MIN_VISIBLE || boxClipped < PEEK_MIN_CLIPPED) {
    return false;
  }

  const contentLeft = boxLeft + padLeft;
  const contentRight = boxRight - padRight;
  const contentWidth = Math.max(0, contentRight - contentLeft);
  const { minContentVis, minContentClip } = getTabContentThresholds(
    contentWidth,
    comfortable
  );

  return (
    containerWidth - contentLeft >= minContentVis &&
    contentRight - containerWidth >= minContentClip
  );
}

function hasTabStraddling(
  containerWidth: number,
  tabs: TabSpan[],
  comfortable: boolean
) {
  return tabs.some((tab) =>
    isTabVisuallyPeeking(
      containerWidth,
      tab.left,
      tab.right,
      tab.padLeft,
      tab.padRight,
      comfortable
    )
  );
}

function computePeekAdjustment(
  containerWidth: number,
  tabs: TabSpan[],
  basePad: number,
  baseGap: number,
  bounds?: PeekBounds
): PeekAdjustment | null {
  if (tabs.length < 2 || containerWidth <= 0) return null;

  const lastTab = tabs[tabs.length - 1];
  if (lastTab.right <= containerWidth + 2) return null;

  if (hasTabStraddling(containerWidth, tabs, true)) {
    return null;
  }

  const minPad = bounds ? bounds.minPad : Math.min(basePad, PEEK_MIN_PAD);
  const maxPad = bounds ? bounds.maxPad : Math.max(basePad, PEEK_MAX_PAD);
  const minGap = bounds ? bounds.minGap : Math.min(baseGap, PEEK_MIN_GAP);
  const maxGap = bounds ? bounds.maxGap : Math.max(baseGap, PEEK_MAX_GAP);

  const padMinDelta = minPad - basePad;
  const padMaxDelta = maxPad - basePad;
  const gapMinDelta = minGap - baseGap;
  const gapMaxDelta = maxGap - baseGap;

  const solveBoundedLinear = (a: number, b: number, targetShift: number) => {
    const denom = a * a + b * b;
    if (denom === 0) return { padDelta: 0, gapDelta: 0 };
    let padDelta = clampValue((targetShift * a) / denom, padMinDelta, padMaxDelta);
    let gapDelta =
      b > 0
        ? clampValue((targetShift - a * padDelta) / b, gapMinDelta, gapMaxDelta)
        : 0;
    if (a > 0) {
      padDelta = clampValue(
        (targetShift - b * gapDelta) / a,
        padMinDelta,
        padMaxDelta
      );
    }
    return { padDelta, gapDelta };
  };

  let bestScore = Infinity;
  let bestAdjustment: PeekAdjustment | null = null;

  const consider = (tabIndex: number, padDelta: number, gapDelta: number) => {
    const tab = tabs[tabIndex];
    const newPad = basePad + padDelta;
    const newBoxLeft = tab.left + 2 * tabIndex * padDelta + tabIndex * gapDelta;
    const newBoxRight =
      tab.right + 2 * (tabIndex + 1) * padDelta + tabIndex * gapDelta;

    const passesMin = isTabVisuallyPeeking(
      containerWidth,
      newBoxLeft,
      newBoxRight,
      newPad,
      newPad,
      false
    );
    if (!passesMin) {
      return;
    }

    const passesComfortable = isTabVisuallyPeeking(
      containerWidth,
      newBoxLeft,
      newBoxRight,
      newPad,
      newPad,
      true
    );
    const crampPenalty = padDelta < -2.5 ? (-2.5 - padDelta) * 2.5 : 0;
    const firstTabPenalty = tabIndex === 0 ? 50 : 0;
    const comfortPenalty = passesComfortable ? 0 : 100;
    const score =
      Math.abs(padDelta) * 1.4 +
      Math.abs(gapDelta) * 1.0 +
      crampPenalty +
      firstTabPenalty +
      comfortPenalty;

    if (score < bestScore) {
      bestScore = score;
      bestAdjustment = {
        padPx: Number(newPad.toFixed(1)),
        gapPx: Number((baseGap + gapDelta).toFixed(1))
      };
    }
  };

  for (let k = 0; k < tabs.length; k++) {
    const tab = tabs[k];
    const contentLeft = tab.left + tab.padLeft;
    const contentRight = tab.right - tab.padRight;
    const contentWidth = Math.max(0, contentRight - contentLeft);
    const { minContentVis, minContentClip } = getTabContentThresholds(
      contentWidth,
      true
    );

    const idealContentVis = clampValue(
      contentWidth * 0.48,
      minContentVis,
      Math.max(minContentVis, contentWidth - minContentClip)
    );
    const idealContentClip = clampValue(
      contentWidth * 0.38,
      minContentClip,
      Math.max(minContentClip, contentWidth - minContentVis)
    );

    // Content block of tab k shifts rigidly by (2 * k + 1) * padDelta + k * gapDelta.
    const coeffPad = 2 * k + 1;
    const coeffGap = k;

    if (containerWidth - contentLeft < idealContentVis) {
      const pullTargets = [idealContentVis, minContentVis];
      for (const targetVis of pullTargets) {
        const shift = containerWidth - targetVis - contentLeft;
        const { padDelta, gapDelta } = solveBoundedLinear(
          coeffPad,
          coeffGap,
          shift
        );
        consider(k, padDelta, gapDelta);
      }
    }

    if (contentRight - containerWidth < idealContentClip) {
      const pushTargets = [idealContentClip, minContentClip];
      for (const targetClip of pushTargets) {
        const shift = containerWidth + targetClip - contentRight;
        const { padDelta, gapDelta } = solveBoundedLinear(
          coeffPad,
          coeffGap,
          shift
        );
        consider(k, padDelta, gapDelta);
      }
    }
  }

  return bestAdjustment;
}

function measureTabsAtRest(navSection: HTMLDivElement, navs: HTMLElement[]): TabSpan[] {
  const containerRect = navSection.getBoundingClientRect();
  const scrollLeft = navSection.scrollLeft;
  return navs.map((nav) => {
    const rect = nav.getBoundingClientRect();
    const cs = window.getComputedStyle(nav);
    const parsedLeft = parseFloat(cs.paddingLeft);
    const parsedRight = parseFloat(cs.paddingRight);
    return {
      left: rect.left - containerRect.left + scrollLeft,
      right: rect.right - containerRect.left + scrollLeft,
      padLeft: Number.isFinite(parsedLeft) ? parsedLeft : 0,
      padRight: Number.isFinite(parsedRight) ? parsedRight : 0
    };
  });
}

function clearPeekStyles(navSection: HTMLDivElement) {
  if (navSection.hasAttribute('data-peek-active')) {
    navSection.removeAttribute('data-peek-active');
  }
  navSection.style.removeProperty('--filterbar-peek-gap');
  navSection.style.removeProperty('--filterbar-peek-px');
  navSection.style.removeProperty('--filterbar-tab-px-delta');
}

function applyPeekStyles(
  navSection: HTMLDivElement,
  padPx: number,
  gapPx: number,
  basePad: number
) {
  navSection.style.setProperty('--filterbar-peek-gap', `${gapPx.toFixed(1)}px`);
  navSection.style.setProperty('--filterbar-peek-px', `${padPx.toFixed(1)}px`);
  navSection.style.setProperty(
    '--filterbar-tab-px-delta',
    `${(padPx - basePad).toFixed(1)}px`
  );
  navSection.setAttribute('data-peek-active', 'true');
}

interface FilterBarProps {
  color?: string;
  className?: string;
  children?: React.ReactNode;
  trailing?: React.ReactNode;
  innerRef?: React.Ref<HTMLDivElement>;
  style?: React.CSSProperties;
  bordered?: boolean;
  variant?: 'segmented' | 'folder' | 'underline';
}

export default function FilterBar({
  color,
  className,
  children,
  trailing,
  innerRef,
  style,
  bordered = false,
  variant = 'segmented'
}: FilterBarProps) {
  const { themeName: resolvedThemeName } = useRoleColor('alert', {
    themeName: color,
    fallback: 'gold'
  });

  const outerRef = useRef<HTMLDivElement | null>(null);
  const navSectionRef = useRef<HTMLDivElement | null>(null);
  const fadeRef = useRef<HTMLDivElement | null>(null);
  const lastMeasuredWidthRef = useRef<number>(-1);
  const lastActiveIndexRef = useRef<number | null>(null);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const setOuterNodeRef = useCallback(
    (node: HTMLDivElement | null) => {
      outerRef.current = node;
      if (typeof innerRef === 'function') {
        innerRef(node);
      } else if (innerRef && typeof innerRef === 'object') {
        (innerRef as React.MutableRefObject<HTMLDivElement | null>).current =
          node;
      }
    },
    [innerRef]
  );

  const updateScrollFade = useCallback(() => {
    const navEl = navSectionRef.current;
    if (!navEl) return;
    const isScrollable = navEl.scrollWidth > navEl.clientWidth + 2;
    const hasMoreRight =
      isScrollable &&
      navEl.scrollLeft + navEl.clientWidth < navEl.scrollWidth - 2;
    setCanScrollRight((prev) => (prev === hasMoreRight ? prev : hasMoreRight));

    const outerEl = outerRef.current;
    const fadeEl = fadeRef.current;
    if (outerEl && fadeEl) {
      const rightInset = Math.max(
        0,
        outerEl.clientWidth - (navEl.offsetLeft + navEl.offsetWidth)
      );
      fadeEl.style.top = `${navEl.offsetTop}px`;
      fadeEl.style.height = `${navEl.offsetHeight}px`;
      fadeEl.style.bottom = 'auto';
      fadeEl.style.right = `${rightInset}px`;
    }
  }, []);

  const adjustPeekGeometry = useCallback(() => {
    const navEl = navSectionRef.current;
    if (!navEl || navEl.clientWidth <= 0) return;

    lastMeasuredWidthRef.current = navEl.clientWidth;

    const computedNavEl = window.getComputedStyle(navEl);
    if (
      computedNavEl.flexWrap === 'wrap' ||
      computedNavEl.overflowX === 'visible'
    ) {
      clearPeekStyles(navEl);
      updateScrollFade();
      return;
    }

    const navs = Array.from(navEl.children).filter(
      (child): child is HTMLElement => child.tagName === 'NAV'
    );

    clearPeekStyles(navEl);

    if (navs.length < 2 || navEl.scrollWidth <= navEl.clientWidth + 2) {
      updateScrollFade();
      return;
    }

    const containerWidth = navEl.clientWidth;
    const baselineTabs = measureTabsAtRest(navEl, navs);
    const parsedGap = parseFloat(window.getComputedStyle(navEl).columnGap);
    const baseGap = Number.isFinite(parsedGap) ? parsedGap : 0;
    const firstNavStyle = window.getComputedStyle(navs[0]);
    const parsedPadLeft = parseFloat(firstNavStyle.paddingLeft);
    const parsedPadRight = parseFloat(firstNavStyle.paddingRight);
    const basePad =
      ((Number.isFinite(parsedPadLeft) ? parsedPadLeft : 0) +
        (Number.isFinite(parsedPadRight) ? parsedPadRight : 0)) /
      2;

    const bounds: PeekBounds = {
      minPad: Math.min(basePad, PEEK_MIN_PAD),
      maxPad: Math.max(basePad, PEEK_MAX_PAD),
      minGap: Math.min(baseGap, PEEK_MIN_GAP),
      maxGap: Math.max(baseGap, PEEK_MAX_GAP)
    };

    const adjustment = computePeekAdjustment(
      containerWidth,
      baselineTabs,
      basePad,
      baseGap,
      bounds
    );

    if (adjustment) {
      applyPeekStyles(navEl, adjustment.padPx, adjustment.gapPx, basePad);

      // Single bounded verification pass in case subpixel rounding or
      // non-uniform child padding left the boundary slightly off.
      const verifiedTabs = measureTabsAtRest(navEl, navs);
      if (!hasTabStraddling(containerWidth, verifiedTabs, false)) {
        const corrective = computePeekAdjustment(
          containerWidth,
          verifiedTabs,
          adjustment.padPx,
          adjustment.gapPx,
          bounds
        );
        if (corrective) {
          applyPeekStyles(navEl, corrective.padPx, corrective.gapPx, basePad);
        }
      }
    }

    updateScrollFade();
  }, [updateScrollFade]);

  const scrollActiveTabIntoView = useCallback(() => {
    const navEl = navSectionRef.current;
    if (!navEl) return;
    const navs = Array.from(navEl.children).filter(
      (child): child is HTMLElement => child.tagName === 'NAV'
    );
    const activeIdx = navs.findIndex((nav) => nav.classList.contains('active'));
    if (activeIdx === -1 || activeIdx === lastActiveIndexRef.current) return;

    const isInitial = lastActiveIndexRef.current === null;
    lastActiveIndexRef.current = activeIdx;

    if (navEl.scrollWidth <= navEl.clientWidth + 2) return;

    const activeNav = navs[activeIdx];
    const containerRect = navEl.getBoundingClientRect();
    const activeRect = activeNav.getBoundingClientRect();
    const isHiddenRight = activeRect.right > containerRect.right - 2;
    const isHiddenLeft = activeRect.left < containerRect.left + 2;

    if (!isHiddenRight && !isHiddenLeft) return;

    const hasNextTab = activeIdx < navs.length - 1;
    const rightBuffer = hasNextTab ? 36 : 12;
    let targetScrollLeft = navEl.scrollLeft;

    if (isHiddenRight) {
      targetScrollLeft =
        navEl.scrollLeft + (activeRect.right - containerRect.right) + rightBuffer;
    } else if (isHiddenLeft) {
      const parsedLeftPad = parseFloat(window.getComputedStyle(navEl).paddingLeft);
      const leftPad = Number.isFinite(parsedLeftPad) ? parsedLeftPad : 0;
      const leftAnchor = Math.min(leftPad, navEl.clientWidth * 0.45);
      targetScrollLeft = Math.max(
        0,
        navEl.scrollLeft - (containerRect.left + leftAnchor - activeRect.left) - 12
      );
    }

    const maxScrollLeft = Math.max(0, navEl.scrollWidth - navEl.clientWidth);
    const clampedTarget = clampValue(targetScrollLeft, 0, maxScrollLeft);
    if (Math.abs(clampedTarget - navEl.scrollLeft) > 1) {
      navEl.scrollTo({
        left: clampedTarget,
        behavior: isInitial ? 'auto' : 'smooth'
      });
      updateScrollFade();
    }
  }, [updateScrollFade]);

  useLayoutEffect(() => {
    adjustPeekGeometry();
    scrollActiveTabIntoView();
  }, [adjustPeekGeometry, scrollActiveTabIntoView, children, variant, className, bordered]);

  useEffect(() => {
    const navEl = navSectionRef.current;
    if (!navEl) return;

    const handleScroll = () => {
      updateScrollFade();
    };

    navEl.addEventListener('scroll', handleScroll, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (!navSectionRef.current) return;
        const currentWidth = navSectionRef.current.clientWidth;
        if (Math.abs(currentWidth - lastMeasuredWidthRef.current) > 0.5) {
          adjustPeekGeometry();
        } else {
          updateScrollFade();
        }
      });
      resizeObserver.observe(navEl);
    }

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) {
          adjustPeekGeometry();
        }
      });
    }

    return () => {
      cancelled = true;
      navEl.removeEventListener('scroll', handleScroll);
      resizeObserver?.disconnect();
    };
  }, [adjustPeekGeometry, updateScrollFade]);

  const formatCssValue = (
    value: React.CSSProperties[keyof React.CSSProperties] | undefined,
    fallback: string
  ) => {
    if (value === undefined) return fallback;
    if (typeof value === 'number') return `${value}px`;
    return value;
  };

  const { height, fontSize, ...styleRest } = style || {};
  const resolvedHeight = formatCssValue(height, 'calc(44 * var(--px))');
  const resolvedFontSize = formatCssValue(fontSize, 'calc(14 * var(--px))');

  const wrapperClass = css`
    width: 100%;
    display: block;
    margin-bottom: 1rem;
  `;

  const isFolder = variant === 'folder';
  const isUnderline = variant === 'underline';

  const fadeRgb = isUnderline || isFolder ? '255, 255, 255' : '241, 245, 249';
  const fadeHex = isUnderline || isFolder ? '#ffffff' : '#f1f5f9';
  const fadeRadius =
    !isUnderline && !isFolder && bordered && !trailing
      ? '0 calc(10 * var(--px)) calc(10 * var(--px)) 0'
      : '0';

  const peekAndFadeCss = `
    > .nav-section[data-peek-active='true'] {
      column-gap: var(--filterbar-peek-gap) !important;
    }

    > .nav-section[data-peek-active='true'] > nav {
      padding-left: var(--filterbar-peek-px) !important;
      padding-right: var(--filterbar-peek-px) !important;
    }

    ${
      isUnderline
        ? `
    > .nav-section[data-peek-active='true'] > nav::after {
      left: max(6px, var(--filterbar-peek-px));
      right: max(6px, var(--filterbar-peek-px));
    }
    `
        : ''
    }

    > .filterbar-scroll-fade {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      width: 28px;
      pointer-events: none;
      z-index: 2;
      opacity: 0;
      border-radius: ${fadeRadius};
      background: linear-gradient(
        to right,
        rgba(${fadeRgb}, 0) 0%,
        rgba(${fadeRgb}, 0.55) 58%,
        ${fadeHex} 100%
      );
      transition: opacity 0.15s var(--tw-ease);
    }

    > .filterbar-scroll-fade[data-visible='true'] {
      opacity: 1;
    }
  `;

  // Something new is waiting in this tab: yellow text and a dot. No filled
  // background, which reads as the tab you are on (Mikey, 2026-12-30).
  const alertCss = `
    > .nav-section > nav.alert {
      color: #d99a00;
      font-weight: 700;
    }

    > .nav-section > nav.alert:not(.active)::before {
      content: '';
      order: 1;
      flex: none;
      width: calc(8 * var(--px));
      height: calc(8 * var(--px));
      border-radius: 50%;
      background: #fbbf24;
    }
  `;

  const filterBarClass = isUnderline
    ? css`
        position: relative;
        width: 100%;
        display: flex;
        align-items: stretch;
        gap: 0;
        min-height: ${resolvedHeight};
        font-size: ${resolvedFontSize};
        font-family: var(--tw-font-ui);
        background: #ffffff;
        border: none;
        border-bottom: 1px solid #e2e8f0;
        border-radius: 0;
        overflow: visible;

        > .nav-section {
          flex: 1 1 auto;
          display: flex;
          align-items: stretch;
          gap: 0;
          overflow-x: auto;
          scrollbar-width: none;
          -ms-overflow-style: none;
          min-width: 0;
        }

        > .nav-section::-webkit-scrollbar {
          display: none;
        }

        > .nav-section > nav {
          position: relative;
          flex: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: calc(6 * var(--px));
          min-height: ${resolvedHeight};
          padding: calc(10 * var(--px)) calc(14 * var(--px));
          font-weight: 600;
          line-height: 1.2;
          color: #64748b;
          background: transparent;
          cursor: pointer;
          touch-action: manipulation;
          white-space: nowrap;
          outline: none;
          transition:
            color 0.15s var(--tw-ease),
            background-color 0.15s var(--tw-ease);

          &::after {
            content: '';
            position: absolute;
            left: calc(14 * var(--px));
            right: calc(14 * var(--px));
            bottom: 0;
            height: 3px;
            border-radius: 9999px 9999px 0 0;
            background: transparent;
            transition: background-color 0.15s var(--tw-ease);
          }

          &:focus {
            outline: none;
          }

          &:focus-visible {
            outline: 2px solid #94a3b8;
            outline-offset: -3px;
            border-radius: 6px;
          }
        }

        > .nav-section > nav > a {
          color: inherit;
          text-decoration: none;
          outline: none;
        }

        @media (hover: hover) and (pointer: fine) {
          > .nav-section > nav:not(.active):hover {
            color: #0f172a;
            background: rgba(15, 23, 42, 0.025);
          }
        }

        > .nav-section > nav.active {
          color: var(--tw-tab-ink, var(--tw-partner-ink, #0f766e));
          font-weight: 700;

          &::after {
            background: var(--tw-tab-ink, var(--tw-partner-ink, #0f766e));
          }
        }

        > .filterbar-trailing {
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          gap: calc(6 * var(--px));
          padding: 0 calc(8 * var(--px)) 0 0;
        }

        ${alertCss}
    ${peekAndFadeCss}
      `
    : isFolder
    ? css`
        position: relative;
        width: 100%;
        display: flex;
        align-items: flex-end;
        gap: calc(6 * var(--px));
        padding: calc(8 * var(--px)) 0 0 0;
        min-height: ${resolvedHeight};
        font-size: ${resolvedFontSize};
        font-family: var(--tw-font-ui);
        background: #ffffff;
        overflow: visible;
        border-radius: 0;
        border: none;

        > .nav-section {
          flex: 1 1 auto;
          display: flex;
          align-items: flex-end;
          gap: calc(4 * var(--px));
          overflow-x: auto;
          scrollbar-width: none;
          -ms-overflow-style: none;
          min-width: 0;
        }

        > .nav-section::-webkit-scrollbar {
          display: none;
        }

        > .nav-section > nav {
          position: relative;
          flex: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: calc(6 * var(--px));
          min-height: calc(40 * var(--px));
          padding: calc(8 * var(--px)) calc(16 * var(--px));
          border: 1px solid transparent;
          border-bottom: none;
          border-radius: 8px 8px 0 0;
          font-weight: 600;
          color: #64748b;
          background: transparent;
          cursor: pointer;
          touch-action: manipulation;
          white-space: nowrap;
          outline: none;
          transition:
            background-color 0.15s var(--tw-ease),
            color 0.15s var(--tw-ease),
            border-color 0.15s var(--tw-ease);

          &:focus {
            outline: none;
          }

          &:focus-visible {
            outline: 2px solid #94a3b8;
            outline-offset: -2px;
          }
        }

        > .nav-section > nav > a {
          color: inherit;
          text-decoration: none;
          outline: none;
          &:focus {
            outline: none;
          }
        }

        @media (hover: hover) and (pointer: fine) {
          > .nav-section > nav:not(.active):hover {
            background: rgba(241, 245, 249, 0.65);
            color: #0f172a;
          }
        }

        > .nav-section > nav.active {
          background: #ffffff;
          color: var(--tw-tab-ink, var(--tw-partner-ink, #0f766e));
          font-weight: 700;
          border-color: #e2e8f0;
          border-bottom: none;
          box-shadow: none;
          z-index: 1;
        }

        > .filterbar-trailing {
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          gap: calc(6 * var(--px));
          padding-bottom: calc(6 * var(--px));
        }

        @media (max-width: ${mobileMaxWidth}) {
          padding-top: calc(6 * var(--px));
          > .nav-section {
            gap: calc(2 * var(--px));
          }
          > .nav-section > nav {
            flex: 1 0 auto;
            min-width: 0;
            min-height: calc(36 * var(--px));
            padding: calc(7 * var(--px)) calc(10 * var(--px));
          }
        }

        ${alertCss}
    ${peekAndFadeCss}
      `
    : css`
    position: relative;
    width: 100%;
    display: flex;
    align-items: stretch;
    gap: calc(6 * var(--px));
    padding: 0;
    min-height: ${resolvedHeight};
    font-size: ${resolvedFontSize};
    font-family: var(--tw-font-ui);
    background: #f1f5f9;
    overflow: visible;
    border-radius: ${bordered ? 'calc(11 * var(--px))' : '0'};
    border: ${bordered
      ? '1px solid rgba(15, 23, 42, 0.06)'
      : 'none'};
    ${bordered
      ? ''
      : 'border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;'}

    > .nav-section {
      flex: 1 1 auto;
      display: flex;
      align-items: stretch;
      box-sizing: border-box;
      padding: ${bordered
        ? 'calc(4 * var(--px))'
        : 'calc(4 * var(--px)) calc(6 * var(--px))'};
      gap: calc(4 * var(--px));
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: none;
      -ms-overflow-style: none;
      min-width: 0;
    }

    > .nav-section::-webkit-scrollbar {
      display: none;
    }

    > .nav-section > nav {
      position: relative;
      flex: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: calc(6 * var(--px));
      min-height: calc(34 * var(--px));
      padding: calc(6 * var(--px)) calc(12 * var(--px));
      border-radius: calc(7 * var(--px));
      font-weight: 600;
      line-height: 1.2;
      color: #475569;
      background: transparent;
      cursor: pointer;
      touch-action: manipulation;
      transition:
        background-color 0.15s var(--tw-ease),
        color 0.15s var(--tw-ease),
        box-shadow 0.15s var(--tw-ease);
      white-space: nowrap;
      border-bottom: none;
      outline: none;

      &:focus {
        outline: none;
      }

      &:focus-visible {
        outline: 2px solid #94a3b8;
        outline-offset: -2px;
      }
    }

    > .nav-section > nav > a {
      color: inherit;
      text-decoration: none;
      outline: none;

      &:focus {
        outline: none;
      }
    }

    > .nav-section > nav.super-alert {
      animation: colorChange 6s infinite alternate;
    }

    @media (hover: hover) and (pointer: fine) {
      > .nav-section > nav:not(.active):hover {
        background: rgba(255, 255, 255, 0.55);
        color: #1e293b;
      }
    }

    > .nav-section > nav.active {
      background: #ffffff;
      color: var(--tw-tab-ink, var(--tw-partner-ink, #0f766e));
      font-weight: 700;
      border-bottom: none;
      box-shadow:
        0 1px 2px rgba(15, 23, 42, 0.08),
        0 0 0 0.5px rgba(15, 23, 42, 0.04);
    }

    > .nav-section > nav.active.super-alert {
      animation: colorAndBorderChange 6s infinite alternate;
    }

    > .filterbar-trailing {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      gap: calc(6 * var(--px));
      padding: calc(4 * var(--px)) calc(6 * var(--px)) calc(4 * var(--px)) 0;
    }

    @media (max-width: ${mobileMaxWidth}) {
      flex-wrap: wrap;
      align-items: center;
      gap: calc(6 * var(--px));
      padding: 0;
      border-radius: 0;
      border-left: none;
      border-right: none;
      border-top: 1px solid #e2e8f0;
      border-bottom: 1px solid #e2e8f0;

      > .nav-section {
        width: 100%;
        flex-shrink: 0;
        padding: calc(4 * var(--px)) calc(6 * var(--px));
      }

      > .nav-section > nav {
        flex: 1;
        padding: calc(6 * var(--px)) calc(10 * var(--px));
      }
    }

    ${alertCss}
    ${peekAndFadeCss}

    @keyframes colorChange {
      0% {
        color: #7f5af0;
      }
      25% {
        color: #2cb1ff;
      }
      50% {
        color: #3ddc97;
      }
      75% {
        color: #ffb400;
      }
      100% {
        color: #ff4f8b;
      }
    }

    @keyframes colorAndBorderChange {
      0% {
        color: #7f5af0;
      }
      25% {
        color: #2cb1ff;
      }
      50% {
        color: #3ddc97;
      }
      75% {
        color: #ffb400;
      }
      100% {
        color: #ff4f8b;
      }
    }
  `;

  const innerClassName = className
    ? `${filterBarClass} ${className}`
    : filterBarClass;

  const scopedThemeStyle =
    styleRest && Object.keys(styleRest).length
      ? (styleRest as React.CSSProperties)
      : undefined;

  return (
    <ScopedTheme
      theme={resolvedThemeName as any}
      roles={['filter', 'filterText', 'filterActive', 'alert']}
      className={wrapperClass}
      style={scopedThemeStyle}
    >
      <div ref={setOuterNodeRef} className={innerClassName}>
        {/* A row of tabs: Zero and Ciel may switch tabs even inside XP
            activities (to reach Review or Rankings), never play them. */}
        <div ref={navSectionRef} className="nav-section" data-agent-tabs="">
          {children}
        </div>
        <div
          ref={fadeRef}
          className="filterbar-scroll-fade"
          aria-hidden="true"
          data-visible={canScrollRight ? 'true' : 'false'}
        />
        {trailing ? (
          <div className="filterbar-trailing">{trailing}</div>
        ) : null}
      </div>
    </ScopedTheme>
  );
}
