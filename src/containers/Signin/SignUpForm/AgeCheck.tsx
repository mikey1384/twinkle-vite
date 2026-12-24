import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import StepHeading from '../StepHeading';
import { useSignupVoice } from '../signupVoice';
import {
  errorClass,
  fieldClass,
  noteClass,
  selectClass,
  stepClass
} from './stepStyles';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

export interface BirthAnswer {
  birthYear: number;
  birthMonth: number;
  // YYYY-MM-DD (missing only when a request sent before 2026-12-22 resumes)
  birthDate?: string;
}

// The first step of joining: when were you born? Under 14 joins as a Twinkle
// student or with a parent's or guardian's approval; 13 and older also apply for
// the age achievements (Mikey, 2026-12-22). The server checks it again.
export default function AgeCheck({
  initial,
  onContinue
}: {
  initial?: BirthAnswer | null;
  onContinue: (birth: BirthAnswer) => void;
}) {
  const { audience, lang, say } = useSignupVoice();
  const [year, setYear] = useState(initial ? String(initial.birthYear) : '');
  const [month, setMonth] = useState(initial ? String(initial.birthMonth) : '');
  const [day, setDay] = useState(
    initial?.birthDate ? String(Number(initial.birthDate.slice(8))) : ''
  );
  const years = useMemo(() => {
    const thisYear = new Date().getUTCFullYear();
    return Array.from({ length: 100 }, (_, index) => thisYear - index);
  }, []);
  const daysInMonth = month
    ? new Date(Date.UTC(Number(year) || 2000, Number(month), 0)).getUTCDate()
    : 31;
  const dayExists = !day || Number(day) <= daysInMonth;
  const birthDate =
    year && month && day && dayExists
      ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
      : '';
  const isFuture = !!birthDate && birthDate > localToday();
  const ready = !!birthDate && !isFuture;
  const monthField = {
    id: 'month',
    label: say('Month', '월'),
    value: month,
    onChange: setMonth,
    options: MONTHS.map((name, index) => [
      index + 1,
      say(name, `${index + 1}월`)
    ])
  };
  const dayField = {
    id: 'day',
    label: say('Day', '일'),
    value: day,
    onChange: setDay,
    options: Array.from({ length: 31 }, (_, index) => [
      index + 1,
      say(String(index + 1), `${index + 1}일`)
    ])
  };
  const yearField = {
    id: 'year',
    label: say('Year', '년'),
    value: year,
    onChange: setYear,
    options: years.map((value) => [value, say(String(value), `${value}년`)])
  };
  // in the order each language writes a date
  const fields =
    lang === 'ko'
      ? [yearField, monthField, dayField]
      : [monthField, dayField, yearField];

  return (
    <div className={stepClass}>
      <StepHeading
        title={say('When were you born?', '생년월일을 선택해 주세요')}
      />
      <div className={birthRowClass}>
        {fields.map((field) => (
          <div key={field.id} className={fieldClass} data-field={field.id}>
            <label htmlFor={`signup-birth-${field.id}`}>{field.label}</label>
            <select
              id={`signup-birth-${field.id}`}
              autoFocus={field === fields[0]}
              value={field.value}
              onChange={(event) => field.onChange(event.target.value)}
              className={selectClass}
            >
              <option value="">{field.label}</option>
              {field.options.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      {(isFuture || !dayExists) && (
        <p role="alert" className={errorClass}>
          {isFuture
            ? say(
                "That day hasn't happened yet. Please check the year.",
                '아직 오지 않은 날짜입니다. 연도를 확인해 주세요.'
              )
            : say(
                "That month doesn't have that many days. Please check the day.",
                '그 달에 없는 날짜입니다. 일을 확인해 주세요.'
              )}
        </p>
      )}
      <Button size="lg" stretch disabled={!ready} onClick={handleContinue}>
        {say('Continue', '계속')}
      </Button>
      <p className={noteClass}>
        {audience === 'parent'
          ? say(
              "Your birthday isn't shown to anyone else. Parent accounts are for people 18 and older.",
              '생년월일은 다른 회원에게 보이지 않습니다. 학부모 계정은 만 18세부터 만드실 수 있습니다.'
            )
          : "Your birthday isn't shown on your profile. If you're 13 or older, we'll also send it for approval so you can earn an age achievement."}
      </p>
    </div>
  );

  function handleContinue() {
    if (!ready) return;
    onContinue({
      birthYear: Number(year),
      birthMonth: Number(month),
      birthDate
    });
  }
}

function localToday() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');
}

const birthRowClass = css`
  display: flex;
  gap: calc(10 * var(--px));
  > div {
    flex: 1;
  }
  > div[data-field='month']:first-child {
    flex: 1.5;
  }
  /* the smallest phones: the month gets its own line */
  @media (max-width: 350px) {
    flex-wrap: wrap;
    > div:first-child {
      flex: 1 0 100%;
    }
  }
`;
