import React, { RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import Input from '../Input';
import Icon from '~/components/Icon';
import DropdownList from './DropdownList';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { renderText } from '~/helpers/stringHelpers';

export default function SearchInput({
  addonColor,
  borderColor,
  dropdownFooter,
  onClickOutSide,
  searchResults = [],
  autoFocus,
  className,
  innerRef,
  inputFontSize,
  inputHeight,
  onChange,
  placeholder,
  onClear,
  onFocus,
  onSelect,
  renderItemLabel,
  renderItemUrl,
  style,
  value = ''
}: {
  addonColor?: string;
  borderColor?: string;
  dropdownFooter?: any;
  onClickOutSide?: () => void;
  searchResults?: any[];
  autoFocus?: boolean;
  className?: string;
  innerRef?: RefObject<any>;
  inputFontSize?: string;
  inputHeight?: string;
  onChange: (text: string) => void;
  placeholder?: string;
  onClear?: () => void;
  onFocus?: () => void;
  onSelect?: (item: any) => void;
  renderItemLabel?: (item: any) => any;
  renderItemUrl?: (item: any) => string;
  style?: any;
  value?: string;
}) {
  const [draftValue, setDraftValue] = useState(value);
  const [indexToHighlight, setIndexToHighlight] = useState(0);
  const SearchInputRef = useRef<HTMLDivElement | null>(null);
  const DropdownRef = useRef<HTMLDivElement | null>(null);
  const isComposingRef = useRef(false);
  const previousValueRef = useRef(value);

  useEffect(() => {
    if (!onClickOutSide || searchResults.length === 0) return;
    const eventNames =
      typeof window !== 'undefined' && 'PointerEvent' in window
        ? ['pointerdown']
        : ['mousedown', 'touchstart'];
    let frameId = 0;

    function handleOutsidePress(event: Event) {
      const target = event.target as Node | null;
      if (
        !target ||
        SearchInputRef.current?.contains(target) ||
        DropdownRef.current?.contains(target)
      ) {
        return;
      }
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(onClickOutSide as () => void);
    }

    for (const eventName of eventNames) {
      document.addEventListener(eventName, handleOutsidePress, true);
    }
    return () => {
      cancelAnimationFrame(frameId);
      for (const eventName of eventNames) {
        document.removeEventListener(eventName, handleOutsidePress, true);
      }
    };
  }, [onClickOutSide, searchResults.length]);

  useEffect(() => {
    if (value === previousValueRef.current) return;
    previousValueRef.current = value;
    if (!isComposingRef.current) {
      setDraftValue(value);
    }
  }, [value]);

  const { colorKey: searchColor } = useRoleColor('search', {
    fallback: 'logoBlue'
  });
  const resolvedBorderColor = useMemo(() => {
    if (!borderColor) return undefined;
    const candidate = Color[borderColor as keyof typeof Color];
    if (typeof candidate === 'function') return candidate();
    if (typeof candidate === 'string') return candidate;
    return borderColor;
  }, [borderColor]);

  const appliedAddonColor = useMemo(() => {
    if (!addonColor && !searchColor) return Color.gray();
    const appliedColor = addonColor || searchColor;
    const candidate = Color[appliedColor as keyof typeof Color];
    if (typeof candidate === 'function') return candidate();
    if (typeof candidate === 'string') return candidate;
    return appliedColor;
  }, [addonColor, searchColor]);

  return (
    <div
      className={`${css`
        position: relative;
        z-index: 400;
        width: 100%;
        svg,
        input {
          font-size: ${inputFontSize || '1.45rem'};
        }
        @media (max-width: ${mobileMaxWidth}) {
          input {
            font-size: calc(16 * var(--px));
          }
        }
      `} ${className || ''}`}
      ref={SearchInputRef}
      style={style}
    >
      <div
        className={css`
          position: relative;
          width: 100%;
          height: ${inputHeight || '4.2rem'};
          display: flex;
          align-items: center;
          background: #ffffff;
          border: 1px solid ${resolvedBorderColor || '#cbd5e1'};
          border-radius: 10px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
          transition:
            background-color 0.16s ease,
            border-color 0.16s ease,
            box-shadow 0.16s ease;
          &:hover {
            border-color: ${resolvedBorderColor || '#94a3b8'};
          }
          &:focus-within {
            background: #ffffff;
            border-color: var(--tw-accent, #418ceb);
            box-shadow: 0 0 0 3px
              var(--tw-accent-ring, rgba(65, 140, 235, 0.18));
            > .search-input__icon {
              color: ${addonColor ? appliedAddonColor : 'var(--tw-accent, #418ceb)'};
            }
          }
          input::placeholder {
            color: #64748b;
            opacity: 1;
          }
        `}
      >
        <Icon
          icon="search"
          className={`search-input__icon ${css`
            position: absolute;
            left: 1.25rem;
            font-size: 1.4rem;
            color: ${addonColor ? appliedAddonColor : '#64748b'};
            pointer-events: none;
            transition: color 0.16s ease;
          `}`}
        />
        <Input
          style={{
            height: inputHeight || '100%',
            width: '100%',
            paddingLeft: '3.6rem',
            paddingRight: draftValue ? '3.4rem' : '1.2rem',
            border: 'none',
            background: 'transparent',
            boxShadow: 'none',
            color: '#0f172a'
          }}
          autoFocus={autoFocus}
          inputRef={innerRef}
          onFocus={onFocus && onFocus}
          placeholder={placeholder}
          value={draftValue}
          onChange={handleInputChange}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          onKeyDown={onKeyDown}
        />
        {draftValue ? (
          <button
            type="button"
            aria-label="Clear search"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClearClick}
            className={css`
              position: absolute;
              top: 50%;
              right: 0;
              transform: translateY(-50%);
              width: 3.4rem;
              height: 3.4rem;
              display: flex;
              align-items: center;
              justify-content: center;
              padding: 0;
              border: none;
              background: transparent;
              color: #94a3b8;
              cursor: pointer;
              &:hover {
                color: #334155;
              }
            `}
          >
            {/* inline size: panels that restyle the search svg keep it */}
            <Icon icon="times" style={{ fontSize: '1.3rem' }} />
          </button>
        ) : null}
      </div>
      <DropdownList
        anchorRef={SearchInputRef}
        dropdownRef={DropdownRef}
        dropdownFooter={dropdownFooter}
        indexToHighlight={indexToHighlight}
        renderItemLabel={renderItemLabel}
        renderItemUrl={renderItemUrl}
        searchResults={searchResults}
        onSelect={onSelect}
        onSetIndexToHighlight={setIndexToHighlight}
      />
    </div>
  );

  function handleInputChange(text: string) {
    setDraftValue(text);
    if (!isComposingRef.current) {
      onChange(text);
    }
  }

  function handleClearClick() {
    setDraftValue('');
    onChange('');
    onClear?.();
    const input =
      innerRef?.current || SearchInputRef.current?.querySelector('input');
    input?.focus?.();
  }

  function handleCompositionStart() {
    isComposingRef.current = true;
  }

  function handleCompositionEnd(
    event: React.CompositionEvent<HTMLInputElement>
  ) {
    isComposingRef.current = false;
    const text = renderText(event.currentTarget.value);
    setDraftValue(text);
    onChange(text);
  }

  function onKeyDown(event: any) {
    if (
      isComposingRef.current ||
      event.nativeEvent?.isComposing ||
      event.keyCode === 229
    )
      return;
    if (event.key === 'Escape' && draftValue) {
      event.preventDefault();
      event.stopPropagation();
      handleClearClick();
      return;
    }
    let index = Math.min(
      Math.max(0, indexToHighlight),
      searchResults.length - 1
    );
    if (searchResults.length > 0) {
      if (event.keyCode === 40) {
        event.preventDefault();
        const highlightIndex = Math.min(++index, searchResults.length - 1);
        setIndexToHighlight(highlightIndex);
      }

      if (event.keyCode === 38) {
        event.preventDefault();
        const highlightIndex = Math.max(--index, 0);
        setIndexToHighlight(highlightIndex);
      }

      if (event.keyCode === 13) {
        event.preventDefault();
        const item = searchResults[index];
        onSelect?.(item);
      }

      if (event.keyCode === 9) {
        onClear?.();
      }
    }
  }
}
