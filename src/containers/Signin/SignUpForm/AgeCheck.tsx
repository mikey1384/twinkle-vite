import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import StepHeading from '../StepHeading';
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

  return (
    <div className={stepClass}>
      <StepHeading title="When were you born?" />
      <div className={birthRowClass}>
        <div className={fieldClass}>
          <label htmlFor="signup-birth-month">Month</label>
          <select
            id="signup-birth-month"
            autoFocus
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className={selectClass}
          >
            <option value="">Month</option>
            {MONTHS.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className={fieldClass}>
          <label htmlFor="signup-birth-day">Day</label>
          <select
            id="signup-birth-day"
            value={day}
            onChange={(event) => setDay(event.target.value)}
            className={selectClass}
          >
            <option value="">Day</option>
            {Array.from({ length: 31 }, (_, index) => (
              <option key={index} value={index + 1}>
                {index + 1}
              </option>
            ))}
          </select>
        </div>
        <div className={fieldClass}>
          <label htmlFor="signup-birth-year">Year</label>
          <select
            id="signup-birth-year"
            value={year}
            onChange={(event) => setYear(event.target.value)}
            className={selectClass}
          >
            <option value="">Year</option>
            {years.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
      </div>
      {(isFuture || !dayExists) && (
        <p role="alert" className={errorClass}>
          {isFuture
            ? "That day hasn't happened yet. Please check the year."
            : "That month doesn't have that many days. Please check the day."}
        </p>
      )}
      <Button size="lg" stretch disabled={!ready} onClick={handleContinue}>
        Continue
      </Button>
      <p className={noteClass}>
        Your birthday isn't shown on your profile. If you're 13 or older, we'll
        also send it for approval so you can earn an age achievement.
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
  > div:first-child {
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
