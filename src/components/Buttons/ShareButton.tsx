import React, { useEffect, useRef, useState } from 'react';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { useKeyContext } from '~/contexts';
import { usePublicAppAddress } from '~/helpers/hooks/usePublicAppAddress';
import {
  getShareOptions,
  type PublicAppAddress
} from '~/helpers/publicAppAddress';

// a menu row: icon, label, and (when given) what exactly gets copied
const rowClass = css`
  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
  text-align: left;
  white-space: nowrap;
`;
// one width for every icon so the labels line up
const rowIconClass = css`
  flex: 0 0 1.4em;
  display: inline-flex;
  justify-content: center;
`;
// An app's address can be long (small-ghosts-adventure.lumine.app): the
// text wraps inside a phone-safe width instead of being cut off, so the
// member always sees exactly which address they are copying.
const rowTextClass = css`
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: min(17rem, calc(100vw - 9rem));
  line-height: 1.25;
  white-space: normal;
  overflow-wrap: anywhere;
`;
const rowDetailClass = css`
  font-size: 0.85em;
  opacity: 0.6;
`;

function MenuRow({ icon, label, detail }: { icon: string; label: string; detail?: string }) {
  return (
    <span className={rowClass} title={detail ? `${label}: ${detail}` : label}>
      <span className={rowIconClass}>
        <Icon icon={icon} />
      </span>
      <span className={rowTextClass}>
        <span>{label}</span>
        {detail ? <span className={rowDetailClass}>{detail}</span> : null}
      </span>
    </span>
  );
}

/**
 * Reusable share control for any embeddable Twinkle surface.
 *
 * Offers "Copy link" (plain canonical URL) and "Copy embed" (`![](url)` markdown
 * that renders as a rich embed card in any richtext input) so users don't have
 * to hand-type the embed syntax. Pass a relative `linkPath` (e.g.
 * `/achievements/teenager` or `subjects/123`); the current origin is prepended so
 * the link works in every environment (localhost in dev, the real domain in prod).
 *
 * A Lumine app (`appBuildId`, or a known `siteAddress`) gets the same menu on
 * every surface (helpers/publicAppAddress.ts getShareOptions): when the app
 * has its own address live (its custom domain, else <slug>.lumine.app), that
 * address is offered first ("Copy skydash.app"), then the Twinkle page link,
 * then an embed of each. A surface that already has the address from its
 * payload passes `siteAddress`; any other app surface passes `appBuildId` and
 * the address is looked up (batched, cached; hooks/usePublicAppAddress).
 */
export default function ShareButton({
  linkPath,
  siteAddress,
  appBuildId,
  variant = 'full',
  buttonVariant = 'soft',
  buttonTone = 'flat',
  size = 'md',
  shape = 'rounded',
  icon = 'share',
  color,
  iconSize,
  stretch,
  uppercase = false,
  style,
  buttonStyle,
  className
}: {
  linkPath: string;
  // the app's own address when the surface already has it (null: it has none)
  siteAddress?: PublicAppAddress | null;
  // the app being shared, when the surface doesn't have its address yet
  appBuildId?: number;
  variant?: 'full' | 'compact';
  buttonVariant?: 'solid' | 'soft' | 'outline' | 'ghost' | 'danger';
  buttonTone?: 'flat' | 'raised';
  size?: 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'pill';
  icon?: string;
  color?: string;
  iconSize?: string;
  stretch?: boolean;
  uppercase?: boolean;
  style?: React.CSSProperties;
  buttonStyle?: React.CSSProperties;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copiedTimerRef: React.RefObject<any> = useRef(null);

  useEffect(() => {
    return () => {
      clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const username = useKeyContext((v) => v.myState.username);
  // a surface that passed siteAddress (even null) already knows; look up only otherwise
  const lookedUpAddress = usePublicAppAddress(
    siteAddress === undefined ? appBuildId : 0
  );
  const normalizedPath = linkPath.startsWith('/') ? linkPath : `/${linkPath}`;
  const shareUrl = `${window.location.origin}${normalizedPath}`;
  const options = getShareOptions({
    shareUrl,
    siteAddress: siteAddress === undefined ? lookedUpAddress : siteAddress,
    ambassadorHandle: username || undefined
  });

  const resolvedColor =
    copied
      ? 'success'
      : color ||
        (buttonVariant === 'ghost' || buttonVariant === 'outline'
          ? 'neutral'
          : 'neutral');

  return (
    <DropdownButton
      className={className}
      style={style}
      buttonStyle={buttonStyle}
      icon={copied ? 'check' : icon}
      iconSize={iconSize}
      text={variant === 'compact' ? '' : copied ? 'Copied!' : 'Share'}
      variant={buttonVariant}
      tone={buttonTone}
      size={size}
      shape={shape}
      stretch={stretch}
      uppercase={uppercase}
      color={resolvedColor}
      menuProps={options.map((option) => ({
        label: (
          <MenuRow icon={option.icon} label={option.label} detail={option.detail} />
        ),
        onClick: () => handleCopy(option.text)
      }))}
    />
  );

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  }
}
