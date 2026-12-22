import React from 'react';
import Button from '~/components/Button';
import { SITE_NAME } from '~/constants/siteBrand';
import focusOnMount from '../focusOnMount';
import StepHeading from '../StepHeading';
import {
  bodyClass,
  linkButtonClass,
  noteClass,
  stepClass
} from './stepStyles';

// Shown first when this browser holds an invite pass (signupPasses.ts): who
// invited you, and that the email still has to be verified.
export default function InvitePass({
  inviterName,
  source,
  minecraftName,
  onContinue,
  onSkipInvite,
  onLogIn
}: {
  inviterName: string;
  source: 'guest' | 'minecraft';
  minecraftName?: string;
  onContinue: () => void;
  onSkipInvite: () => void;
  // already on Twinkle: log in, then link the Minecraft player instead
  onLogIn?: () => void;
}) {
  const fromMinecraft = source === 'minecraft';
  return (
    <div className={stepClass}>
      <StepHeading
        icon="party-horn"
        title={
          fromMinecraft
            ? `${inviterName || 'A moderator'} vouched for you`
            : `${inviterName} invited you`
        }
      >
        {fromMinecraft
          ? `You were vouched for as a builder on our Minecraft server${
              minecraftName ? ` (as ${minecraftName})` : ''
            }. Your new ${SITE_NAME} account links to that Minecraft account by itself.`
          : `You played with ${inviterName} in a private room. Make a ${SITE_NAME} account and keep playing together.`}
      </StepHeading>
      <p className={noteClass}>
        You'll still verify your email with a code we send you. This invite
        makes one account.
      </p>
      <Button
        size="lg"
        stretch
        buttonRef={focusOnMount}
        onClick={onContinue}
      >
        Continue
      </Button>
      {fromMinecraft && onLogIn && (
        <p className={bodyClass}>
          <b>Already on {SITE_NAME}?</b> Don't make a second account.{' '}
          <button type="button" onClick={onLogIn} className={linkButtonClass}>
            Log in instead
          </button>{' '}
          and link {minecraftName || 'your Minecraft account'} to it.
        </p>
      )}
      <button type="button" onClick={onSkipInvite} className={linkButtonClass}>
        Join without this invite
      </button>
    </div>
  );
}
