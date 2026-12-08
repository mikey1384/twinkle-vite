import React, { useEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

export default function Banner({
  children,
  color,
  innerRef,
  loading,
  onClick,
  spinnerDelay = 1000,
  style = {}
}: {
  children: React.ReactNode;
  color?: string;
  innerRef?: React.RefObject<any>;
  loading?: boolean;
  onClick?: () => void;
  spinnerDelay?: number;
  style?: React.CSSProperties;
}) {
  const warningRole = useRoleColor('warning', { fallback: 'redOrange' });
  const timerRef: React.RefObject<any> = useRef(null);
  const [spinnerShown, setSpinnerShown] = useState(false);
  const hue = color || warningRole.colorKey;

  function solid(key: string) {
    const fn = (Color as any)[key];
    return typeof fn === 'function' ? fn(1) : key;
  }

  function opaqueTint(key: string, percent: number) {
    return `color-mix(in srgb, ${solid(key)} ${percent}%, #ffffff)`;
  }

  useEffect(() => {
    if (loading) {
      timerRef.current = setTimeout(() => {
        setSpinnerShown(true);
      }, spinnerDelay);
    } else {
      setSpinnerShown(false);
    }
    return () => clearTimeout(timerRef.current);
  }, [loading, spinnerDelay]);

  const isInteractive = Boolean(onClick && !loading);

  return (
    <div
      ref={innerRef}
      role={onClick ? 'button' : 'status'}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={css`
        width: 100%;
        box-sizing: border-box;
        margin: 0;
        background: ${opaqueTint(hue, 14)};
        color: #0f172a;
        padding: 0.95rem 1.4rem;
        font-size: 1.4rem;
        font-weight: 600;
        line-height: 1.4;
        border: 1px solid ${opaqueTint(hue, 40)};
        border-radius: ${borderRadius};
        box-shadow: ${isInteractive
          ? '0 1px 2px rgba(15, 23, 42, 0.04)'
          : 'none'};
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.7rem;
        text-align: center;
        transition:
          background-color 0.16s ease,
          border-color 0.16s ease,
          box-shadow 0.16s ease,
          transform 0.14s ease;
        ${isInteractive ? 'cursor: pointer;' : 'cursor: default;'}
        @media (hover: hover) and (pointer: fine) {
          &:hover {
            ${isInteractive
              ? `background: ${opaqueTint(hue, 22)};
                 border-color: ${opaqueTint(hue, 55)};
                 box-shadow: 0 6px 16px rgba(15, 23, 42, 0.07);
                 transform: translateY(-1px);`
              : ''};
          }
          &:active {
            ${isInteractive ? 'transform: translateY(0);' : ''}
          }
        }
        -webkit-tap-highlight-color: transparent;
        touch-action: manipulation;
        @media (max-width: ${mobileMaxWidth}) {
          font-size: 1.35rem;
          padding: 0.85rem 1.1rem;
        }
      `}
      style={style}
      onClick={isInteractive ? onClick : undefined}
    >
      <span
        aria-hidden="true"
        style={{
          width: '0.8rem',
          height: '0.8rem',
          borderRadius: '9999px',
          background: solid(hue),
          flexShrink: 0
        }}
      />
      {children}
      {loading && spinnerShown && (
        <Icon style={{ marginLeft: '0.3rem' }} icon="spinner" pulse />
      )}
    </div>
  );
}
