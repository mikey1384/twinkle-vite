import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import PartOfSpeechBlock from './PartOfSpeechBlock';
import PartOfSpeechesList from './PartOfSpeechesList';

const reorderLayoutCls = css`
  display: flex;
  align-items: flex-start;
  gap: 1.6rem;
  width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
  }
`;

const definitionsColCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  flex: 1 1 0;
  min-width: 0;
  width: 100%;
`;

const posRailCls = css`
  flex: 0 0 24rem;
  margin-top: 3.5rem;
  @media (max-width: ${mobileMaxWidth}) {
    flex: 1 1 auto;
    width: 100%;
    margin-top: 0;
  }
`;

export default function Reorder({
  deletedDefIds,
  editedDefinitionOrder,
  onSetEditedDefinitionOrder,
  onSetPoses,
  poses,
  posObj
}: {
  deletedDefIds: number[];
  editedDefinitionOrder: { [key: string]: number[] };
  onSetEditedDefinitionOrder: (arg0: { [key: string]: number[] }) => void;
  onSetPoses: (arg0: string[]) => void;
  poses: string[];
  posObj: { [key: string]: { [key: number]: { title: string } } };
}) {
  return (
    <div className={reorderLayoutCls}>
      <div className={definitionsColCls}>
        {poses.map((pos) => (
          <PartOfSpeechBlock
            key={pos}
            type={pos}
            deletedDefIds={deletedDefIds}
            defIds={editedDefinitionOrder?.[pos]}
            posObject={posObj[pos]}
            onListItemMove={(params) =>
              handleDefinitionsMove({
                ...params,
                setIds: onSetEditedDefinitionOrder,
                ids: editedDefinitionOrder?.[pos],
                pos
              })
            }
          />
        ))}
      </div>
      <div className={posRailCls}>
        <PartOfSpeechesList
          partOfSpeeches={poses}
          onListItemMove={handlePosMove}
        />
      </div>
    </div>
  );

  function handleDefinitionsMove({
    sourceId,
    targetId,
    ids,
    pos,
    setIds
  }: {
    sourceId: number;
    targetId: number;
    ids: number[];
    pos: string;
    setIds: (v: any) => any;
  }) {
    const newIds = [...ids];
    const sourceIndex = newIds.indexOf(sourceId);
    const targetIndex = newIds.indexOf(targetId);
    newIds.splice(sourceIndex, 1);
    newIds.splice(targetIndex, 0, sourceId);
    setIds((ids: any[]) => ({
      ...ids,
      [pos]: newIds
    }));
  }

  function handlePosMove({
    sourceId: sourcePos,
    targetId: targetPos
  }: {
    sourceId: string;
    targetId: string;
  }) {
    const newPoses = [...poses];
    const sourceIndex = newPoses.indexOf(sourcePos);
    const targetIndex = newPoses.indexOf(targetPos);
    newPoses.splice(sourceIndex, 1);
    newPoses.splice(targetIndex, 0, sourcePos);
    onSetPoses(newPoses);
  }
}
