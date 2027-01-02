import React, { type ComponentProps } from 'react';
import { css } from '@emotion/css';
import PartnerMarks from './PartnerMarks';
import ChannelHeader from './ChannelHeader';
import DisplayedMessages from './DisplayedMessages';
import MessageInput from './MessageInput';
import { chatComposerClass } from '../../containers';
import { useChatPins } from '../../Pins/context';
import BlockedChatNotice from '~/components/ChatSafety/BlockedChatNotice';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';

export default function Content({
  catchUpStatusShown,
  catchUpTerminalError,
  subchannel,
  channelHeaderProps,
  displayedMessagesProps,
  messageInputKey,
  messageInputProps,
  onCall,
  onRetryCatchUp
}: {
  catchUpStatusShown: boolean;
  catchUpTerminalError: boolean;
  subchannel: any;
  channelHeaderProps: ComponentProps<typeof ChannelHeader>;
  displayedMessagesProps: ComponentProps<typeof DisplayedMessages>;
  messageInputKey: number;
  messageInputProps: ComponentProps<typeof MessageInput>;
  onCall: boolean;
  onRetryCatchUp: () => void;
}) {
  const blockList = useBlockedUsers();

  const partner = channelHeaderProps.partner;
  const blockedPartner =
    channelHeaderProps.currentChannel.twoPeople &&
    partner?.id &&
    partner.username &&
    blockList.blockedIds.has(Number(partner.id))
      ? { id: Number(partner.id), username: partner.username }
      : null;

  // P1 #10 & Mikey 2026-12-17: Preserve 100% of native /chat capabilities
  // (DisplayedMessages, pagination, uploads, replies, reactions, trades, games,
  // pins, MessageInput) while consolidating ChannelHeader + ProjectStrip into
  // ONE single header row (with Topics hidden on linked Lumine project groups).
  const headerAndMessages = (
    <>
      {!subchannel?.isRestricted && <ChannelHeader {...channelHeaderProps} />}
      {channelHeaderProps.currentChannel.twoPeople && partner?.id && (
        <PartnerMarks key={partner.id} userId={Number(partner.id)} />
      )}
      <DisplayedMessages {...displayedMessagesProps} />
    </>
  );
  return (
    <>
      <div
        className={css`
          display: flex;
          flex-direction: column;
          width: 100%;
          /* What the composer and a call screen leave of the panel. */
          flex: 1 1 0;
          min-height: 0;
          position: relative;
        `}
      >
        {headerAndMessages}
      </div>
      <div
        data-chat-composer
        data-on-call={onCall || undefined}
        className={chatComposerClass}
      >
        {catchUpStatusShown && (
          <div
            role="status"
            aria-live="polite"
            className={css`
              display: flex;
              align-items: center;
              justify-content: center;
              width: fit-content;
              max-width: 100%;
              height: 3rem;
              margin: 0 auto 1rem;
              padding: 0 1rem;
              border: 1px solid var(--ui-border);
              border-radius: 999px;
              background: var(--chat-title-bg);
              box-shadow: 0 0.2rem 0.8rem rgba(0, 0, 0, 0.12);
              color: var(--chat-text);
              font-size: 1.3rem;
              font-weight: 600;
              white-space: nowrap;
            `}
          >
            Catching up&hellip;
          </div>
        )}
        {catchUpTerminalError && (
          <div
            role="alert"
            className={css`
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 0.8rem;
              width: fit-content;
              max-width: 100%;
              min-height: 3rem;
              margin: 0 auto 1rem;
              padding: 0.5rem 0.8rem 0.5rem 1rem;
              border: 1px solid var(--ui-border);
              border-radius: 0.5rem;
              background: var(--chat-title-bg);
              color: var(--chat-text);
              font-size: 1.1rem;
            `}
          >
            <span>
              Couldn&rsquo;t refresh. You&rsquo;re seeing the last confirmed
              messages.
            </span>
            <button
              type="button"
              onClick={onRetryCatchUp}
              className={css`
                flex: 0 0 auto;
                min-height: 2.4rem;
                padding: 0.3rem 0.8rem;
                border: 1px solid var(--ui-border);
                border-radius: 0.5rem;
                background: var(--chat-bg);
                color: var(--chat-text);
                font-size: 1rem;
                font-weight: 650;
                cursor: pointer;
              `}
            >
              Retry
            </button>
          </div>
        )}
        {blockedPartner ? (
          <BlockedChatNotice user={blockedPartner} />
        ) : (
          <PinAwareMessageInput key={messageInputKey} {...messageInputProps} />
        )}
      </div>
    </>
  );
}

function PinAwareMessageInput(props: ComponentProps<typeof MessageInput>) {
  const pins = useChatPins();
  return (
    <MessageInput
      {...props}
      onMessageSubmit={(input) => {
        pins?.leaveHistory();
        return props.onMessageSubmit(input);
      }}
    />
  );
}
