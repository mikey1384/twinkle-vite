import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GUIDE_PHONE_MENU_EVENT,
  waitForGuideTargetElement
} from '../src/helpers/guidePhoneMenu';

// A page with a side menu that slides in from the left once it is asked for.
function fakePage({ phone, onPage = [] as string[] }: { phone: boolean; onPage?: string[] }) {
  const asked: boolean[] = [];
  let left = -270;
  const element = (id: string, x: () => number) => ({
    id,
    closest: () => null,
    getClientRects: () => [1],
    getBoundingClientRect: () => ({ left: x(), width: 200, height: 40 })
  });
  const g = globalThis as any;
  g.window = {
    matchMedia: () => ({ matches: phone }),
    dispatchEvent(event: any) {
      assert.equal(event.type, GUIDE_PHONE_MENU_EVENT);
      asked.push(event.detail.open);
      left = -270;
    }
  };
  g.document = {
    querySelectorAll(selector: string) {
      const id = /="(.+?)"/.exec(selector)?.[1] || '';
      if (onPage.includes(id)) return [element(id, () => 10)];
      if (asked.at(-1) && id === 'ai-energy-battery') {
        return [element(id, () => (left = Math.min(0, left + 135)))];
      }
      return [];
    }
  };
  return asked;
}

afterEach(() => {
  delete (globalThis as any).window;
  delete (globalThis as any).document;
});

test('on a phone the menu opens for AI Energy, slides in first, and closes for the next stop', async () => {
  const asked = fakePage({ phone: true, onPage: ['settings-donor-license'] });
  const battery: any = await waitForGuideTargetElement('ai-energy-battery', 3000);
  assert.deepEqual(asked, [true]);
  assert.equal(battery.getBoundingClientRect().left, 0);
  assert.ok(await waitForGuideTargetElement('settings-donor-license', 1000));
  assert.deepEqual(asked, [true, false]);
});

test('a computer never opens it, and neither does a spot on the page itself', async () => {
  let asked = fakePage({ phone: false });
  assert.equal(await waitForGuideTargetElement('ai-energy-battery', 500), null);
  assert.deepEqual(asked, []);
  asked = fakePage({ phone: true, onPage: ['arena-entry'] });
  assert.ok(await waitForGuideTargetElement('arena-entry', 500));
  assert.deepEqual(asked, []);
});
