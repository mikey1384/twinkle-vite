import React, { useState } from 'react';
import { css } from '@emotion/css';
import AiFrame from '~/components/Avatar/AiFrame';
import ErrorBoundary from '~/components/ErrorBoundary';
import Button from '~/components/Button';
import zero from '~/assets/zero-small.png';
import zeroBuilder from '~/assets/zero-builder.png';
import Icon from '~/components/Icon';
import { ZERO_TWINKLE_ID, ZERO_PFP_URL } from '~/constants/defaultValues';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useNavigate } from 'react-router-dom';
import { Color } from '~/constants/css';
import useWorkshopEngineerMode, {
  workshopEngineerGlowClass
} from '~/helpers/hooks/useWorkshopEngineerMode';

const faceClass = css`
  height: 82%;
  aspect-ratio: 1;
`;

export default function ZeroButton({ style }: { style?: React.CSSProperties }) {
  const navigate = useNavigate();
  const engineerMode = useWorkshopEngineerMode();
  const username = useKeyContext((v) => v.myState.username);
  const userId = useKeyContext((v) => v.myState.userId);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const loadDMChannel = useAppContext((v) => v.requestHelpers.loadDMChannel);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const onOpenNewChatTab = useChatContext((v) => v.actions.onOpenNewChatTab);
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const [chatLoading, setChatLoading] = useState(false);
  function openSigninDeferred() {
    setTimeout(() => onOpenSigninModal(), 0);
  }

  return (
    <ErrorBoundary componentPath="TopMenu/InputPanel/ZeroButton">
      <div
        style={{
          position: 'relative',
          cursor: 'pointer',
          marginLeft: '0.5rem'
        }}
      >
        <Button
          disabled={chatLoading}
          aria-busy={chatLoading}
          aria-label="Chat with Zero"
          style={{
            opacity: chatLoading ? 0.5 : 1,
            ...(chatLoading
              ? { boxShadow: 'none', border: `1px solid ${Color.black()}` }
              : {}),
            ...style
          }}
          variant="soft"
          tone="raised"
          onClick={handleClick}
        >
          &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
        </Button>
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            pointerEvents: 'none'
          }}
        >
          <AiFrame ai="Zero" className={faceClass}>
            <img
              src={engineerMode ? zeroBuilder : zero}
              alt=""
              aria-hidden="true"
              className={engineerMode ? workshopEngineerGlowClass : undefined}
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                objectFit: 'cover',
                userSelect: 'none'
              }}
            />
          </AiFrame>
        </div>
        {chatLoading && (
          <div
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              top: 0,
              left: 0,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center'
            }}
          >
            <Icon style={{ color: Color.darkGray() }} icon="spinner" pulse />
          </div>
        )}
      </div>
    </ErrorBoundary>
  );

  async function handleClick() {
    if (!userId) {
      openSigninDeferred();
      return;
    }
    setChatLoading(true);
    const { channelId, pathId } = await loadDMChannel({
      recipient: { id: ZERO_TWINKLE_ID }
    });
    if (!pathId) {
      onOpenNewChatTab({
        user: {
          username,
          id: userId,
          profilePicUrl
        },
        recipient: {
          username: 'Zero',
          id: ZERO_TWINKLE_ID,
          profilePicUrl: ZERO_PFP_URL
        }
      });
    }
    onUpdateSelectedChannelId(channelId);
    setTimeout(() => navigate(pathId ? `/chat/${pathId}` : `/chat/new`), 0);
    setChatLoading(false);
  }
}
