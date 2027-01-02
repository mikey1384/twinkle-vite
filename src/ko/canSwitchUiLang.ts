import { isMikeyOperator } from '~/constants/defaultValues';
import { uiLang } from './index';
import { readsKorean } from './useUiLang';

// Who finds the language switch and the guide in their menu: the same people,
// and Mikey, who sees what parents and staff see (2027-01-02) but starts in
// English.
export default function canSwitchUiLang(userId: number, userType?: string | null) {
  return uiLang === 'ko' || readsKorean(userType) || isMikeyOperator(userId);
}
