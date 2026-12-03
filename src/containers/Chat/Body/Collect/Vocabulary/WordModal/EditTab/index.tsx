import React, { useEffect, useMemo, useState } from 'react';
import Button from '~/components/Button';
import ModalFooter from '~/components/Modal/Footer';
import FilterBar from '~/components/FilterBar';
import Reorder from './Reorder';
import Remove from './Remove';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { isEqual } from 'lodash';
import { useAppContext, useKeyContext } from '~/contexts';

const editBodyCls = css`
  width: 100%;
  min-width: 0;
  padding: 1.8rem 2rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.2rem 1.5rem;
  }
`;

const editHintCls = css`
  font-size: 1.4rem;
  color: ${Color.darkGray()};
  margin: 0 0 1.4rem;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.3rem;
  }
`;

export default function EditTab({
  deletedDefIds: originalDeletedIds = [],
  editedDefinitionOrder,
  onEditWord,
  onHide,
  originalPosOrder,
  originalDefinitionOrder,
  posObj,
  onSetEditedDefinitionOrder,
  word
}: {
  deletedDefIds: number[];
  editedDefinitionOrder: { [key: string]: number[] };
  onEditWord: (v: any) => any;
  onHide: () => void;
  originalDefinitionOrder: { [key: string]: number[] };
  originalPosOrder: string[];
  posObj: { [key: string]: { [key: number]: { title: string } } };
  onSetEditedDefinitionOrder: (arg0: { [key: string]: number[] }) => void;
  word: string;
}) {
  const editWord = useAppContext((v) => v.requestHelpers.editWord);
  const canDelete = useKeyContext((v) => v.myState.canDelete);
  const level = useKeyContext((v) => v.myState.level);
  const doneColor = useKeyContext((v) => v.theme.done.color);
  const [selectedTab, setSelectedTab] = useState('reorder');
  const [posting, setPosting] = useState(false);
  const [poses, setPoses] = useState<string[]>([]);
  const [deletedDefIds, setDeletedDefIds] = useState(originalDeletedIds);

  const disabled = useMemo(() => {
    let deletedDefIdsAreTheSame = false;
    let deletedDefIdsAreIncludedInTheOriginal = true;
    for (const deletedId of deletedDefIds) {
      if (!originalDeletedIds.includes(deletedId)) {
        deletedDefIdsAreIncludedInTheOriginal = false;
        break;
      }
    }
    deletedDefIdsAreTheSame =
      deletedDefIdsAreIncludedInTheOriginal &&
      deletedDefIds.length === originalDeletedIds.length;

    return (
      isEqual(originalPosOrder, poses) &&
      isEqual(originalDefinitionOrder, editedDefinitionOrder) &&
      deletedDefIdsAreTheSame
    );
  }, [
    deletedDefIds,
    editedDefinitionOrder,
    originalDefinitionOrder,
    originalDeletedIds,
    originalPosOrder,
    poses
  ]);

  useEffect(() => {
    setPoses(originalPosOrder);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className={editBodyCls}>
        {canDelete && level > 3 && (
          <FilterBar
            style={{
              marginBottom: '1.6rem',
              borderBottom: '1px solid var(--ui-border)'
            }}
          >
            <nav
              className={selectedTab === 'reorder' ? 'active' : ''}
              onClick={() => setSelectedTab('reorder')}
            >
              Reorder
            </nav>
            <nav
              className={selectedTab === 'remove' ? 'active' : ''}
              onClick={() => setSelectedTab('remove')}
            >
              Remove
            </nav>
          </FilterBar>
        )}
        <p className={editHintCls}>
          {selectedTab === 'reorder'
            ? 'Drag definitions or parts of speech to change their order.'
            : 'Click definitions to mark or unmark them for removal.'}
        </p>
        {selectedTab === 'reorder' && (
          <Reorder
            deletedDefIds={originalDeletedIds}
            editedDefinitionOrder={editedDefinitionOrder}
            onSetEditedDefinitionOrder={onSetEditedDefinitionOrder}
            onSetPoses={setPoses}
            poses={poses}
            posObj={posObj}
          />
        )}
        {selectedTab === 'remove' && (
          <Remove
            editedDefinitionOrder={editedDefinitionOrder}
            onListItemClick={handleRemoveListItemClick}
            poses={poses}
            posObj={posObj}
            deletedDefIds={deletedDefIds}
          />
        )}
      </div>
      <ModalFooter>
        <Button variant="ghost" onClick={onHide}>
          Close
        </Button>
        <Button
          loading={posting}
          color={doneColor}
          disabled={disabled || posting}
          onClick={() => handleEditDone({ poses, editedDefinitionOrder })}
        >
          Apply
        </Button>
      </ModalFooter>
    </>
  );

  async function handleEditDone({
    poses,
    editedDefinitionOrder
  }: {
    poses: string[];
    editedDefinitionOrder: { [key: string]: number[] };
  }) {
    setPosting(true);
    try {
      await editWord({
        editedDefinitionOrder,
        deletedDefIds,
        partOfSpeeches: poses,
        word
      });
      onEditWord({
        deletedDefIds,
        partOfSpeeches: poses,
        editedDefinitionOrder,
        word
      });
    } finally {
      setPosting(false);
    }
  }

  function handleRemoveListItemClick(defId: number) {
    setDeletedDefIds((defIds) => {
      if (defIds.includes(defId)) {
        return defIds.filter((id) => id !== defId);
      } else {
        return [...defIds, defId];
      }
    });
  }
}
