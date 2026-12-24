import React from 'react';
import Input from '~/components/Texts/Input';
import { fieldClass } from '../stepStyles';
import { useSignupVoice } from '../../signupVoice';

// Parents and office staff: one field, in whichever alphabet they write it.
export default function FullName({
  name,
  hasError,
  onSetName
}: {
  name: string;
  hasError: boolean;
  onSetName: (name: string) => void;
}) {
  const { say } = useSignupVoice();
  return (
    <div className={fieldClass}>
      <label htmlFor="signup-full-name">{say('Your name', '성함')}</label>
      <Input
        id="signup-full-name"
        autoComplete="name"
        maxLength={30}
        hasError={hasError}
        value={name}
        placeholder={say('First and last name', '성과 이름')}
        onChange={onSetName}
      />
    </div>
  );
}

export function BranchName({
  branchName,
  onSetBranchName
}: {
  branchName: string;
  onSetBranchName: (branchName: string) => void;
}) {
  const { say } = useSignupVoice();
  return (
    <div className={fieldClass}>
      <label htmlFor="signup-branch-name">{say('Branch name', '지점')}</label>
      <Input
        id="signup-branch-name"
        maxLength={50}
        placeholder={say('Which academy do you work at?', '일하시는 학원 지점')}
        onChange={onSetBranchName}
        value={branchName}
      />
    </div>
  );
}
