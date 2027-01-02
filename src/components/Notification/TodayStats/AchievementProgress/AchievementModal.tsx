import React, { useEffect } from 'react';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import AchievementItem from '~/components/AchievementItem';
import NextMission from './NextMission';

export default function AchievementModal({
  achievement,
  onHide,
  onShown
}: {
  achievement: any;
  onHide: () => void;
  onShown: () => void;
}) {

  useEffect(() => {
    onShown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal
      modalKey="AchievementModal"
      isOpen
      onClose={onHide}
      closeOnBackdropClick={false}
      hasHeader={false}
      bodyPadding={0}
    >
      <LegacyModalLayout>
        <header>{achievement.title}</header>
        <main
          style={{
            paddingTop: 0,
            minHeight: '15rem',
            justifyContent: 'center'
          }}
        >
          <AchievementItem achievement={achievement} />
          {achievement.type === 'mission' && (
            <NextMission
              style={{ marginTop: '1.5rem', marginBottom: '1.5rem' }}
            />
          )}
        </main>
        <footer>
          <Button onClick={onHide}>
            Ok
          </Button>
        </footer>
      </LegacyModalLayout>
    </Modal>
  );
}
