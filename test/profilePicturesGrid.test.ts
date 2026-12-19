import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cache } from '@emotion/css';
import {
  DESKTOP_PICTURE_COLUMNS,
  MOBILE_PICTURE_COLUMNS,
  PICTURE_GRID_GAP_PX,
  getPictureGridClass,
  getPictureGridLayout,
  pictureGrid
} from '../src/containers/Profile/Body/Home/Pictures/grid';

function readSrc(relativePath: string) {
  return readFileSync(
    new URL(`../src/${relativePath}`, import.meta.url),
    'utf8'
  );
}

test('getPictureGridLayout centers incomplete rows while preserving full-row tile widths', () => {
  assert.equal(DESKTOP_PICTURE_COLUMNS, 4);
  assert.equal(MOBILE_PICTURE_COLUMNS, 2);
  assert.equal(PICTURE_GRID_GAP_PX, 10);

  assert.deepEqual(getPictureGridLayout(1), {
    desktopColumns: 1,
    mobileColumns: 1,
    centerDesktop: true,
    centerMobile: true,
    desktopGridTemplateColumns: 'repeat(1, calc((100% - 30px) / 4))',
    mobileGridTemplateColumns: 'repeat(1, calc((100% - 10px) / 2))'
  });

  assert.deepEqual(getPictureGridLayout(2), {
    desktopColumns: 2,
    mobileColumns: 2,
    centerDesktop: true,
    centerMobile: false,
    desktopGridTemplateColumns: 'repeat(2, calc((100% - 30px) / 4))',
    mobileGridTemplateColumns: 'repeat(2, minmax(0, 1fr))'
  });

  assert.deepEqual(getPictureGridLayout(3), {
    desktopColumns: 3,
    mobileColumns: 2,
    centerDesktop: true,
    centerMobile: false,
    desktopGridTemplateColumns: 'repeat(3, calc((100% - 30px) / 4))',
    mobileGridTemplateColumns: 'repeat(2, minmax(0, 1fr))'
  });

  for (const fullCount of [4, 5, 6, 8, 12]) {
    assert.deepEqual(getPictureGridLayout(fullCount), {
      desktopColumns: 4,
      mobileColumns: 2,
      centerDesktop: false,
      centerMobile: false,
      desktopGridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
      mobileGridTemplateColumns: 'repeat(2, minmax(0, 1fr))'
    });
  }

  for (const invalidCount of [0, -1, Number.NaN]) {
    assert.deepEqual(getPictureGridLayout(invalidCount), {
      desktopColumns: 4,
      mobileColumns: 2,
      centerDesktop: false,
      centerMobile: false,
      desktopGridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
      mobileGridTemplateColumns: 'repeat(2, minmax(0, 1fr))'
    });
  }
});

test('getPictureGridClass returns cached centered classes for 1-3 tiles and full grid for 4+ tiles', () => {
  const oneClass = getPictureGridClass(1);
  const twoClass = getPictureGridClass(2);
  const threeClass = getPictureGridClass(3);
  const fourClass = getPictureGridClass(4);

  assert.equal(new Set([oneClass, twoClass, threeClass, fourClass]).size, 4);
  assert.equal(fourClass, pictureGrid);
  assert.equal(getPictureGridClass(5), pictureGrid);
  assert.equal(getPictureGridClass(8), pictureGrid);
  assert.equal(getPictureGridClass(0), pictureGrid);

  const oneRules = cache.registered[oneClass] || '';
  assert.match(oneRules, /grid-template-columns:\s*repeat\(1,\s*calc\(\(100% - 30px\) \/ 4\)\)/);
  assert.match(oneRules, /justify-content:\s*center/);
  assert.match(oneRules, /grid-template-columns:\s*repeat\(1,\s*calc\(\(100% - 10px\) \/ 2\)\)/);

  const twoRules = cache.registered[twoClass] || '';
  assert.match(twoRules, /grid-template-columns:\s*repeat\(2,\s*calc\(\(100% - 30px\) \/ 4\)\)/);
  assert.match(twoRules, /justify-content:\s*center/);
  assert.match(twoRules, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(twoRules, /justify-content:\s*normal/);

  const threeRules = cache.registered[threeClass] || '';
  assert.match(threeRules, /grid-template-columns:\s*repeat\(3,\s*calc\(\(100% - 30px\) \/ 4\)\)/);
  assert.match(threeRules, /justify-content:\s*center/);
  assert.match(threeRules, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);

  const fullRules = cache.registered[fourClass] || '';
  assert.match(fullRules, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.doesNotMatch(fullRules, /justify-content:\s*center/);
});

test('Pictures view, ReorderInterface, and DeleteInterface wire displayed counts into getPictureGridClass', () => {
  const picturesIndex = readSrc(
    'containers/Profile/Body/Home/Pictures/index.tsx'
  );
  assert.match(
    picturesIndex,
    /const displayedPictures = expanded \? pictures : pictures\.slice\(0, 8\);/
  );
  assert.match(
    picturesIndex,
    /className=\{getPictureGridClass\(displayedPictures\.length\)\}/
  );

  const reorderIndex = readSrc(
    'containers/Profile/Body/Home/Pictures/ReorderInterface/index.tsx'
  );
  assert.match(
    reorderIndex,
    /className=\{getPictureGridClass\(orderedPictures\.length\)\}/
  );

  const deleteIndex = readSrc(
    'containers/Profile/Body/Home/Pictures/DeleteInterface/index.tsx'
  );
  assert.match(
    deleteIndex,
    /className=\{getPictureGridClass\(remainingPictures\.length\)\}/
  );
  assert.ok(
    deleteIndex.indexOf('remainingPictures.length === 0') <
      deleteIndex.indexOf('getPictureGridClass(remainingPictures.length)')
  );
});
