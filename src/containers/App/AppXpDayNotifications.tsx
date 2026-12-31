import { useEffect } from 'react';
import { useToast } from '~/contexts/Toast';
import { useAppContext } from '~/contexts';
import { appXpDayWords, onAppXpDayNotice } from '~/helpers/appXpDay';

// Lumine says it before the next try, not after (Mikey, 2026-12-31).
export default function AppXpDayNotifications() {
  const userId = useAppContext((v) => Number(v.user.state.myState.userId || 0));
  const showToast = useToast();
  useEffect(() => {
    if (!userId) return;
    return onAppXpDayNotice((notice) =>
      showToast({
        kind: 'lumine',
        ownerUserId: userId,
        ...appXpDayWords(notice),
        success: !notice.rule,
        progress: {
          label: 'XP from apps today',
          value: notice.earned,
          max: notice.limit
        },
        actionLabel: 'Got it'
      })
    );
  }, [userId, showToast]);
  return null;
}
