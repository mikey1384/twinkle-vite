import assert from 'node:assert/strict';
import test from 'node:test';
import { getPracticalPermissionItems, POSTING_PERMISSION } from '../src/containers/CliDeviceAuth/permissions';

test('only explicit posting requests disclose writing as the member', () => {
  const scopes = ['build:read', 'build:write', 'build:check', 'build:publish', 'build:sdk'];
  const ordinary = getPracticalPermissionItems(scopes);
  assert.equal(ordinary.length, 4);
  assert.deepEqual(getPracticalPermissionItems([...scopes, 'member:post']), [
    POSTING_PERMISSION,
    ...ordinary
  ]);
  assert.deepEqual(getPracticalPermissionItems(null), []);
});
