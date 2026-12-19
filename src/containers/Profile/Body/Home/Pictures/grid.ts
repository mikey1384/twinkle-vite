import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

export const DESKTOP_PICTURE_COLUMNS = 4;
export const MOBILE_PICTURE_COLUMNS = 2;
export const PICTURE_GRID_GAP_PX = 10;

export interface PictureGridLayout {
  desktopColumns: number;
  mobileColumns: number;
  centerDesktop: boolean;
  centerMobile: boolean;
  desktopGridTemplateColumns: string;
  mobileGridTemplateColumns: string;
}

function buildColumnTemplate(columns: number, maxColumns: number): string {
  if (columns >= maxColumns) {
    return `repeat(${maxColumns}, minmax(0, 1fr))`;
  }
  const totalGapPx = (maxColumns - 1) * PICTURE_GRID_GAP_PX;
  return `repeat(${columns}, calc((100% - ${totalGapPx}px) / ${maxColumns}))`;
}

export function getPictureGridLayout(itemCount: number): PictureGridLayout {
  const normalizedCount =
    Number.isFinite(itemCount) && itemCount > 0 ? Math.floor(itemCount) : 0;
  const centerDesktop =
    normalizedCount > 0 && normalizedCount < DESKTOP_PICTURE_COLUMNS;
  const centerMobile =
    normalizedCount > 0 && normalizedCount < MOBILE_PICTURE_COLUMNS;
  const desktopColumns = centerDesktop
    ? normalizedCount
    : DESKTOP_PICTURE_COLUMNS;
  const mobileColumns = centerMobile ? normalizedCount : MOBILE_PICTURE_COLUMNS;

  return {
    desktopColumns,
    mobileColumns,
    centerDesktop,
    centerMobile,
    desktopGridTemplateColumns: buildColumnTemplate(
      desktopColumns,
      DESKTOP_PICTURE_COLUMNS
    ),
    mobileGridTemplateColumns: buildColumnTemplate(
      mobileColumns,
      MOBILE_PICTURE_COLUMNS
    )
  };
}

function createPictureGridClass(itemCount: number) {
  const layout = getPictureGridLayout(itemCount);
  return css`
    display: grid;
    width: 100%;
    grid-template-columns: ${layout.desktopGridTemplateColumns};
    justify-content: ${layout.centerDesktop ? 'center' : 'normal'};
    gap: ${PICTURE_GRID_GAP_PX}px;
    @media (max-width: ${mobileMaxWidth}) {
      grid-template-columns: ${layout.mobileGridTemplateColumns};
      justify-content: ${layout.centerMobile ? 'center' : 'normal'};
    }
  `;
}

export const pictureGrid = createPictureGridClass(DESKTOP_PICTURE_COLUMNS);

const pictureGridClassesByCount: Record<number, string> = {
  1: createPictureGridClass(1),
  2: createPictureGridClass(2),
  3: createPictureGridClass(3),
  4: pictureGrid
};

export function getPictureGridClass(itemCount: number): string {
  const layout = getPictureGridLayout(itemCount);
  return pictureGridClassesByCount[layout.desktopColumns] ?? pictureGrid;
}
