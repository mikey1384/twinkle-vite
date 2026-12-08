import React, { useState } from 'react';
import { css } from '@emotion/css';
import SwitchButton from '~/components/Buttons/SwitchButton';
import { useAppContext, useKeyContext } from '~/contexts';
import ItemPanel from './ItemPanel';
import { mobileMaxWidth } from '~/constants/css';

export default function WalkupsItem({ loading }: { loading: boolean }) {
  const userId = useKeyContext((v) => v.myState.userId);
  const allowed = useKeyContext(
    (v) => v.myState.settings?.social?.walkups !== false
  );
  const updateSocialSettings = useAppContext(
    (v) => v.requestHelpers.updateSocialSettings
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div data-scroll-anchor-id="home-settings:walk-ups">
      <ItemPanel
        itemKey="walkups"
        itemName="Meet people in apps"
        loading={loading}
      >
        <div className={switchRowClass}>
          <div className={switchLabelWrapClass}>
            <span className={switchLabelClass}>
              Let people walk up while I play
            </span>
            <span className={switchSubClass}>
              Allow nearby players to say hello inside multiplayer Lumine apps.
            </span>
          </div>
          <SwitchButton
            ariaLabel="Let people walk up while I play"
            checked={allowed}
            disabled={loading || saving}
            onChange={handleToggle}
          />
        </div>
        {failed && (
          <span role="alert" style={{ color: '#b91c1c', fontSize: '1.35rem' }}>
            Couldn’t save. Try again.
          </span>
        )}
      </ItemPanel>
    </div>
  );

  async function handleToggle() {
    if (saving || !userId) return;
    setSaving(true);
    setFailed(false);
    try {
      const result = await updateSocialSettings({ walkups: !allowed });
      if (!result?.settings) {
        setFailed(true);
        return;
      }
      onSetUserState({ userId, newState: { settings: result.settings } });
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
}

const switchRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 1.05rem 1.25rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.95rem 1.05rem;
  }
`;

const switchLabelWrapClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
`;

const switchLabelClass = css`
  font-size: 1.45rem;
  font-weight: 600;
  color: var(--tw-ink, #0f172a);
`;

const switchSubClass = css`
  font-size: 1.3rem;
  font-weight: 400;
  line-height: 1.45;
  color: #64748b;
`;
