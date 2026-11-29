import React, { useEffect, useRef, useState } from 'react';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';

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
const rowTextClass = css`
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
`;
const rowDetailClass = css`
  font-size: 0.85em;
  opacity: 0.6;
  max-width: 16rem;
  overflow: hidden;
  text-overflow: ellipsis;
`;

function MenuRow({ icon, label, detail }: { icon: string; label: string; detail?: string }) {
  return (
    <span className={rowClass}>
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
 * An app with its own website (`siteAddress`: its bought domain when live, else
 * the free lumine.app address) offers that link first, since it is the app's
 * real address; the Twinkle page link (comments, embed card) comes second.
 */
export default function ShareButton({
  linkPath,
  siteAddress,
  variant = 'full',
  buttonVariant = 'soft',
  buttonTone,
  icon = 'share',
  color = 'darkerGray',
  iconSize,
  stretch,
  uppercase,
  style,
  buttonStyle,
  className
}: {
  linkPath: string;
  siteAddress?: { kind: 'domain' | 'free'; host: string; url: string } | null;
  variant?: 'full' | 'compact';
  buttonVariant?: 'solid' | 'soft' | 'outline' | 'ghost';
  buttonTone?: 'flat' | 'raised';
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

  const normalizedPath = linkPath.startsWith('/') ? linkPath : `/${linkPath}`;
  const shareUrl = `${window.location.origin}${normalizedPath}`;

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
      stretch={stretch}
      uppercase={uppercase}
      color={copied ? 'green' : color}
      menuProps={[
        ...(siteAddress?.url
          ? [
              {
                label: <MenuRow icon="globe" label="Copy website link" detail={siteAddress.host} />,
                onClick: () => handleCopy(siteAddress.url)
              }
            ]
          : []),
        {
          label: (
            <MenuRow
              icon="link"
              label={siteAddress?.url ? 'Copy Twinkle link' : 'Copy link'}
              detail={siteAddress?.url ? shareUrl.replace(/^https?:\/\/(www\.)?/, '') : undefined}
            />
          ),
          onClick: () => handleCopy(shareUrl)
        },
        {
          label: <MenuRow icon="code" label="Copy embed" />,
          onClick: () => handleCopy(`![](${shareUrl})`)
        }
      ]}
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
