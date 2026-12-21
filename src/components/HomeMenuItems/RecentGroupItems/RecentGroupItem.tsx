import React, { useMemo } from 'react';
import { css } from '@emotion/css';
import PublicGroupAvatar from '~/components/PublicGroupAvatar';
import { useNavigate } from 'react-router-dom';
import { Color, getThemeStyles } from '~/constants/css';
import { useHomeContext } from '~/contexts/hooks';
import { useKeyContext } from '~/contexts';

export default function RecentGroupItem({
  groupName,
  projectUrl,
  thumbPath
}: {
  groupName: string;
  thumbPath: string | null;
  projectUrl?: string | null;
}) {
  const navigate = useNavigate();
  const onResetGroups = useHomeContext((v) => v.actions.onResetGroups);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const themeName = (profileTheme || 'logoBlue') as string;
  const hoverBg = useMemo(
    () => getThemeStyles(themeName, 0.08).bg,
    [themeName]
  );
  const isVanta = themeName === 'vantaBlack';
  const homeMenuItemActive = useKeyContext(
    (v) => v.theme.homeMenuItemActive.color
  );
  const activeColorFn = useMemo(() => {
    const candidate = Color[homeMenuItemActive as keyof typeof Color];
    return typeof candidate === 'function'
      ? (candidate as (opacity?: number) => string)
      : null;
  }, [homeMenuItemActive]);
  const hoverAccentColor = useMemo(
    () => (activeColorFn ? activeColorFn() : Color.logoBlue()),
    [activeColorFn]
  );
  const selectedBorderColor = useMemo(
    () =>
      isVanta
        ? 'rgba(0,0,0,0.9)'
        : activeColorFn
        ? activeColorFn(0.4)
        : 'var(--ui-border)',
    [activeColorFn, isVanta]
  );

  return (
    <div
      className={css`
        display: flex;
        align-items: center;
        padding: 0.4rem 1rem 0.4rem 2.2rem;
        margin: 0.2rem 1rem;
        border-radius: 0.8rem;
        background: transparent;
        border: 1px solid transparent;
        box-shadow: none;
        cursor: pointer;
        touch-action: manipulation;
        transition: background 0.2s ease, border-color 0.2s ease,
          transform 0.15s ease;
        &:hover {
          background: ${hoverBg};
          border-color: ${selectedBorderColor};
          box-shadow: none;
          transform: translateX(3px);
          > span {
            color: ${hoverAccentColor};
          }
          > div {
            border-color: ${selectedBorderColor};
          }
        }
      `}
      onClick={() => {
        onResetGroups();
        navigate('/groups');
      }}
    >
      <PublicGroupAvatar
        compact
        name={groupName}
        projectUrl={projectUrl}
        thumbPath={thumbPath}
      />
      <span
        className={css`
          font-size: 1.1rem;
          color: ${Color.darkerGray()};
          flex-grow: 1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        `}
        title={groupName}
      >
        {groupName}
      </span>
    </div>
  );
}
