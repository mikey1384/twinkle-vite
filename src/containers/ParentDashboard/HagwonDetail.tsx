import React, { useState } from 'react';

export default function HagwonDetail({
  branches,
  picked,
  knownBirth,
  korean,
  value,
  onChange
}: {
  branches: { branchKey: string; detailKind?: string }[] | null;
  picked: string;
  knownBirth?: boolean;
  korean?: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  const [swap, toggle] = useState(false);
  const ko = swap ? !korean : korean;
  const kind = branches?.find((b) => b.branchKey === picked)?.detailKind;
  if (!kind || (kind === 'birth' && knownBirth)) return null;
  return (
    <div>
      <label>
        {kind === 'phone' ? (ko ? '부모님 전화번호 끝 4자리' : 'Parent’s last 4 phone digits') : ko ? '출생 연도' : 'Birth year'}
        <input
          style={{ display: 'block', minHeight: 44, width: '100%', maxWidth: '16rem', font: 'inherit' }}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          pattern="[0-9]{4}"
          placeholder={kind === 'birth' ? '2014' : '0000'}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        />
      </label>
      <button type="button" style={{ minHeight: 44, minWidth: 44 }} onClick={() => toggle(!swap)}>
        {ko ? 'English' : '한국어'}
      </button>
    </div>
  );
}
