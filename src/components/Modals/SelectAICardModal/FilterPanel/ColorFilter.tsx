import React, { useMemo } from 'react';
import DropdownButton from '~/components/Buttons/DropdownButton';
import { Color, mobileMaxWidth } from '~/constants/css';
import { capitalize } from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import { aiCardFilterInk } from '~/helpers/aiCardFilterInk';

export default function ColorFilter({
  selectedColor = 'any',
  onSelectColor,
  onDropdownShown
}: {
  selectedColor?: string;
  onSelectColor: (v: string) => void;
  onDropdownShown: (isShown?: boolean) => void;
}) {
  const menuProps = useMemo(() => {
    const colors = [
      'any',
      'blue',
      'pink',
      'orange',
      'magenta',
      'gold',
      'black'
    ];
    const rearrangedColors = colors.filter((color) => color !== selectedColor);
    return rearrangedColors.map((color) => ({
      label: (
        <b
          style={{
            color:
              Color[
                color === 'any'
                  ? 'darkerGray'
                  : color === 'blue'
                  ? 'logoBlue'
                  : color
              ]()
          }}
        >
          {capitalize(color)}
        </b>
      ),
      onClick: () => onSelectColor(color)
    }));
  }, [onSelectColor, selectedColor]);

  return (
    <div className={containerClass}>
      <div className="label">Color</div>
      <div className={controlClass}>
        <DropdownButton
          variant="outline"
          tone="raised"
          text={<span style={{ color: aiCardFilterInk(selectedColor) }}>{capitalize(selectedColor)}</span>}
          onDropdownShown={onDropdownShown}
          menuProps={menuProps}
          icon="caret-down"
          stretch
        />
      </div>
    </div>
  );
}

const containerClass = css`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.6rem;
  width: 100%;
  text-align: left;
  text-align: center;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.5rem;
  }
`;

const controlClass = css`
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
`;
