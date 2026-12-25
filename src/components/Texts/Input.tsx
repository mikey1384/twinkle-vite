import React, {
  RefObject,
  useMemo,
  useCallback,
  useEffect,
  useRef
} from 'react';
import EmojiButton from '~/components/Emoji/EmojiButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth, borderRadius } from '~/constants/css';
import { attachEmojiField } from '~/helpers/emojiField';
import { renderText } from '~/helpers/stringHelpers';

const iosKeyboardAttributes = {
  autoCorrect: 'off',
  autoCapitalize: 'off',
  spellCheck: false,
  'data-detectors': 'off',
  'data-keyboard': 'none'
};

export default function Input({
  emojiPicker,
  hasError,
  inputRef,
  onChange,
  errorMessage,
  type = 'text',
  className,
  isHighlighted,
  style,
  autoComplete,
  ...props
}: {
  // Shows the emoji keyboard's smiley (standard emoji only: these are titles).
  emojiPicker?: boolean;
  hasError?: boolean;
  name?: string;
  inputRef?: RefObject<HTMLInputElement>;
  onChange: (value: string) => void;
  type?: 'text' | 'password' | 'email' | 'tel' | 'number';
  className?: string;
  isHighlighted?: boolean;
  errorMessage?: string;
  style?: React.CSSProperties;
  autoComplete?: string;
  [key: string]: any;
}) {
  const internalInputRef = useRef<HTMLInputElement>(null);
  const actualInputRef = inputRef || internalInputRef;

  const autoCompleteValue = useMemo(() => {
    if (autoComplete) return autoComplete;
    if (type === 'password') return 'current-password';
    if (type === 'email') return 'email';
    if (type === 'tel') return 'tel';
    return 'off';
  }, [autoComplete, type]);

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange(renderText(event.target.value));
    },
    [onChange]
  );

  const inputClassName = useMemo(() => {
    const baseClass =
      className ||
      css`
        width: 100%;
      `;
    return `${baseClass} ${css`
      border: 1px solid var(--ui-border);
      font-size: 1.7rem;
      background: #fff;
      border-radius: ${borderRadius};
      transition: border-color 0.18s ease, box-shadow 0.18s ease;
      &:focus {
        outline: none;
        border-color: var(--ui-border-strong);
        box-shadow: none;
        ::placeholder {
          color: ${Color.lighterGray()};
        }
      }
      ::placeholder {
        color: ${Color.gray()};
      }
      ${isHighlighted
        ? `border: 2px solid ${Color.limeGreen(0.8)};`
        : hasError
        ? 'color: red; border: 1px solid red;'
        : ''};
      @media (max-width: ${mobileMaxWidth}) {
        line-height: 1.6;
        font-size: calc(16 * var(--px));
      }
    `}`;
  }, [className, isHighlighted, hasError]);

  useEffect(() => {
    if (actualInputRef.current && type === 'text') attachEmojiField(actualInputRef.current);
  }, [type, actualInputRef]);

  const errorMessageStyle = useMemo(
    () => css`
      color: red;
      font-size: 1.3rem;
      margin-top: 0.5rem;
    `,
    []
  );

  useEffect(() => {
    const inputElement = actualInputRef.current;
    if (inputElement && type === 'number') {
      const preventWheel = (e: WheelEvent) => {
        e.preventDefault();
      };

      inputElement.addEventListener('wheel', preventWheel, { passive: false });

      return () => {
        inputElement.removeEventListener('wheel', preventWheel);
      };
    }
  }, [type, actualInputRef]);

  const rest: Record<string, any> = props;
  const field = (
    <input
      {...props}
      {...iosKeyboardAttributes}
      name={props.name}
      type={type}
      autoComplete={autoCompleteValue}
      style={{
        lineHeight: '2rem',
        padding: '1rem',
        ...style,
        // Room for the smiley, whose wrapper takes the box's outer margins.
        ...(emojiPicker ? { paddingRight: 44, margin: 0, marginTop: 0, marginBottom: 0 } : {})
      }}
      className={inputClassName}
      ref={actualInputRef}
      onChange={handleChange}
    />
  );

  return (
    <ErrorBoundary componentPath="Input">
      {emojiPicker ? (
        <div style={{ position: 'relative', width: '100%', margin: style?.margin, marginTop: style?.marginTop, marginBottom: style?.marginBottom }}>
          {field}
          <EmojiButton fieldRef={actualInputRef} disabled={rest.disabled || rest.readOnly} standardOnly />
        </div>
      ) : field}
      {hasError && errorMessage && (
        <p className={errorMessageStyle}>{errorMessage}</p>
      )}
    </ErrorBoundary>
  );
}
