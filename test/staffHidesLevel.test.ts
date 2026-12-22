import assert from 'node:assert/strict';
import test from 'node:test';
import { holdsStaffRole } from '../src/helpers/contentPermissions';

test('admins and supermods hold a role instead of a level; everyone else keeps theirs', () => {
  assert.equal(holdsStaffRole({ id: 5, userType: 'webmaster' }), true);
  assert.equal(holdsStaffRole({ id: 5 }), true);
  assert.equal(holdsStaffRole({ id: 900, userType: 'supermod' }), true);
  // AP alone reaches a high level; teachers and members still show it
  assert.equal(holdsStaffRole({ id: 901, managementLevel: 3, level: 9 }), false);
  assert.equal(holdsStaffRole({ id: 902, userType: 'headteacher' }), false);
  assert.equal(holdsStaffRole(null), false);
});
