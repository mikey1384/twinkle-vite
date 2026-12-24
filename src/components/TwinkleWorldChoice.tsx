import React, { useId } from 'react';
import { css } from '@emotion/css';
import { twinkleWorldCopy } from '~/helpers/twinkleWorldEmail';

export default function TwinkleWorldChoice({
  checked,
  disabled,
  onChange,
  age = false,
  hint,
  lang
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  age?: boolean;
  hint?: string;
  lang?: 'en' | 'ko';
}) {
  const copy = twinkleWorldCopy(lang);
  const description = useId();
  return (
    <div lang={copy.lang} className={choice}>
      <label>
        <input
          type="checkbox"
          autoComplete="off"
          checked={checked}
          disabled={disabled}
          aria-describedby={!age || hint ? description : undefined}
          onChange={(event) => onChange(event.target.checked)}
        />
        {age ? copy.age : copy.title}
      </label>
      {!age && (
        <p id={description}>
          {copy.value} {copy.terms}
        </p>
      )}
      {age && hint && <p id={description}>{hint}</p>}
    </div>
  );
}

const choice = css`
  text-align: left;
  line-height: 1.45;
  word-break: keep-all;
  overflow-wrap: anywhere;
  label {
    display: flex;
    gap: 0.85rem;
    align-items: center;
    min-height: max(4.4rem, 44px);
    font-size: max(1.5rem, 14px);
    color: #172e51;
    font-weight: 700;
    cursor: pointer;
  }
  input {
    flex: none;
    width: max(1.9rem, 18px);
    height: max(1.9rem, 18px);
    margin: 0;
    accent-color: #1566c0;
  }
  p {
    font-size: max(1.3rem, 13px);
    color: #475569;
    margin: 0 0 0.6rem 2.75rem;
  }
`;
