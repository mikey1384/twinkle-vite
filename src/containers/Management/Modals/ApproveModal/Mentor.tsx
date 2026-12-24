import React from 'react';
import { parseTeacherRequest } from '~/helpers/teacherRequest';

export default function Mentor({ content }: { content: string }) {
  const request = parseTeacherRequest(content);
  if (!request) return <div>{content}</div>;
  const { realName, isStaff } = request;
  const branchName = request.branchName || '---';
  const className = request.className || '---';

  return (
    <div>
      {isStaff
        ? `${realName} works in the office at ${branchName} and is asking for a staff account.`
        : `Hi, my name is ${realName} and I'm a teacher at ${className}, ${branchName}. I would like to request a teacher account.`}
    </div>
  );
}
