import React, { Suspense, useState } from 'react';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import { takeConnectParentNext } from '~/helpers/parentInvite';

const ConnectParentModal = lazyWithRetry(
  () => import('~/components/Modals/ConnectParentModal')
);

// Someone who ticked "Connect a parent next" while signing up is a member now.
export default function ConnectParentNext() {
  const [open, setOpen] = useState(takeConnectParentNext);
  return open ? (
    <Suspense fallback={null}>
      <ConnectParentModal onHide={() => setOpen(false)} />
    </Suspense>
  ) : null;
}
