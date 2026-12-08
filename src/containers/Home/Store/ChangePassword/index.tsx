import React, { useState } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ChangePasswordModal from './Modal';

const changeMyPasswordLabel = 'Change password';

export default function ChangePassword({
  style
}: {
  style?: React.CSSProperties;
}) {
  const [changePasswordModalShown, setChangePasswordModalShown] =
    useState(false);
  return (
    <div style={style}>
      <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-start' }}>
        <Button
          onClick={() => setChangePasswordModalShown(true)}
          color="neutral"
          variant="outline"
          tone="raised"
          shape="rounded"
          size="md"
        >
          <Icon icon="key" />
          <span>{changeMyPasswordLabel}</span>
        </Button>
      </div>
      {changePasswordModalShown && (
        <ChangePasswordModal
          onHide={() => setChangePasswordModalShown(false)}
        />
      )}
    </div>
  );
}
