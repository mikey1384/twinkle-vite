import React, { useState, useCallback, useEffect, useRef } from 'react';
import Icon from '~/components/Icon';
import FullTextReveal from '~/components/Texts/FullTextReveal';
import { textIsOverflown } from '~/helpers';
import { canHover } from '~/styles/hover';
import { useOutsideClick } from '~/helpers/hooks';
import { chatSubnavRowClass } from '../../containers';
import { cx } from '@emotion/css';
import { contextRowClass } from '../styles';

export default function TopicItem({
  icon,
  children,
  onClick,
  onIntent,
  isSelected
}: {
  icon: string;
  children: React.ReactNode;
  onClick: () => void;
  // about to be opened (pointer over, finger down, focus): start loading
  onIntent?: () => void;
  isSelected: boolean;
}) {
  const usesTap = !canHover();
  const [showFullText, setShowFullText] = useState(false);
  const timerRef = useRef<number | null>(null);
  const topicRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  const handleDismiss = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setShowFullText(false);
  }, []);

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
  }, []);

  const handleInteraction = useCallback(
    (
      event: React.MouseEvent<HTMLSpanElement> | React.TouchEvent<HTMLSpanElement>
    ) => {
      if (usesTap) {
        if (isSelected) {
          if (textIsOverflown(event.currentTarget)) {
            setShowFullText((prev) => !prev);
          }
        }
      } else {
        if (textIsOverflown(event.currentTarget)) {
          timerRef.current = window.setTimeout(() => {
            setShowFullText(true);
          }, 500);
        }
      }
    },
    [usesTap, isSelected]
  );

  const handleMouseLeave = useCallback(() => {
    if (!usesTap) {
      handleDismiss();
    }
  }, [usesTap, handleDismiss]);

  useOutsideClick(topicRef, handleDismiss, {
    enabled: usesTap && showFullText,
    closeOnScroll: true
  });

  return (
    <div style={{ position: 'relative' }} ref={topicRef}>
      <button
        type="button"
        aria-current={isSelected ? 'page' : undefined}
        className={cx(chatSubnavRowClass, contextRowClass, isSelected && 'active')}
        onClick={onClick}
        onPointerEnter={onIntent}
        onPointerDown={onIntent}
        onFocus={(event) => {
          onIntent?.();
          if (event.currentTarget.matches(':focus-visible') &&
              textRef.current && textIsOverflown(textRef.current)) {
            setShowFullText(true);
          }
        }}
        onBlur={handleDismiss}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && showFullText) {
            event.stopPropagation();
            handleDismiss();
          }
        }}
      >
        <Icon icon={icon} />
          <span
            ref={textRef}
            className="chat-context-label"
            onMouseEnter={usesTap ? undefined : handleInteraction}
            onMouseLeave={usesTap ? undefined : handleMouseLeave}
            onClick={usesTap ? handleInteraction : undefined}
          >
            {children}
          </span>
      </button>
      <FullTextReveal
        anchorRef={topicRef}
        onDismiss={handleDismiss}
        show={showFullText}
        text={children}
        direction="left"
        style={{
          fontSize: 'max(14px, 1.4rem)',
          width: 'max-content',
          maxWidth: 'min(32rem, calc(100vw - 24px))',
          maxHeight: 'min(50vh, 24rem)',
          overflowY: 'auto'
        }}
      />
    </div>
  );
}
