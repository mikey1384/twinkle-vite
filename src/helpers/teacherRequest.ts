// A teacher's or office worker's sign-up request, as the server stores it.
export interface TeacherRequest {
  realName: string;
  branchName: string;
  className: string;
  isStaff: boolean;
}

export function parseTeacherRequest(content: string): TeacherRequest | null {
  try {
    const { realName, branchName, className, role } = JSON.parse(content);
    return {
      realName: realName || '',
      branchName: branchName || '',
      className: className || '',
      isStaff: role === 'staff'
    };
  } catch {
    return null;
  }
}
