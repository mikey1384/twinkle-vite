import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import {
  GENERAL_CHAT_ID,
  GENERAL_CHAT_PATH_ID
} from '~/constants/defaultValues';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';

export function useWordleLauncher() {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const signIn = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const loaded = useChatContext((v) => v.state.loaded);
  const select = useChatContext((v) => v.actions.onUpdateSelectedChannelId);
  const show = useChatContext((v) => v.actions.onSetWordleModalShown);
  const [pendingFor, setPendingFor] = useState<number>();
  const pending = !!pendingFor && pendingFor === userId;
  useAgentScreenState('wordleButton', pending ? { opening: true } : null, {
    background: true
  });

  useEffect(() => {
    if (pending && loaded) {
      setPendingFor(undefined);
      select(GENERAL_CHAT_ID);
      show(true);
      navigate('/chat/' + GENERAL_CHAT_PATH_ID);
    } else if (!pending) setPendingFor(undefined);
    // Context actions are recreated by the provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, loaded, navigate, userId]);

  return {
    pending,
    cancel: () => setPendingFor(undefined),
    open: () => (userId ? setPendingFor(userId) : signIn())
  };
}

export default function WordleButton({
  launcher,
  style,
  children = 'Wordle',
  cancellable
}: {
  launcher: ReturnType<typeof useWordleLauncher>;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  cancellable?: boolean;
}) {
  const cancel = launcher.pending && cancellable;
  return (
    <GameCTAButton
      icon="puzzle-piece"
      variant="gold"
      size="md"
      style={style}
      shiny={false}
      data-twinkle-guide="wordle-button"
      onClick={cancel ? launcher.cancel : launcher.open}
    >
      {cancel ? 'Opening Wordle… Cancel' : children}
    </GameCTAButton>
  );
}
