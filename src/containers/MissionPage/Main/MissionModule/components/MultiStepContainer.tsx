import React, { Children, useEffect, useMemo, useRef } from 'react';
import usePendingAction from '~/helpers/hooks/usePendingAction';
import Button, { type ButtonProps } from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import { scrollElementToCenter } from '~/helpers';

export interface StepButton
  extends Pick<ButtonProps, 'color' | 'variant' | 'tone' | 'disabled'> {
  label?: React.ReactNode;
  filled?: boolean;
  skeuomorphic?: boolean;
  noArrow?: boolean;
  onClick?: (onNext: () => void) => any;
}

export default function MultiStepContainer({
  children,
  buttons = [],
  taskId,
  taskType
}: {
  children: React.ReactNode;
  buttons?: (StepButton | null | undefined)[];
  taskId: number;
  taskType: string;
}) {
  const { pendingAction, runAction } = usePendingAction();
  const missions = useKeyContext((v) => v.myState.missions);
  const updateMissionStatus = useAppContext(
    (v) => v.requestHelpers.updateMissionStatus
  );
  const onUpdateUserMissionState = useAppContext(
    (v) => v.user.actions.onUpdateUserMissionState
  );
  const selectedIndex = useMemo(
    () => missions[taskType]?.selectedIndex || 0,
    [missions, taskType]
  );
  const SlideRefs: React.RefObject<any> = useRef({});
  const childrenArray = useMemo(() => Children.toArray(children), [children]);
  const DisplayedSlide = useMemo(() => {
    const SlideComponent: any = childrenArray.filter(
      (_, index) => index === selectedIndex
    )[0];
    return React.cloneElement(SlideComponent, {
      innerRef: (ref: React.RefObject<any>) =>
        (SlideRefs.current[selectedIndex] = ref),
      index: selectedIndex
    });
  }, [childrenArray, selectedIndex]);

  const NextButton = useMemo(() => {
    async function handleGoNext() {
      await handleUpdateSelectedIndex(selectedIndex + 1);
    }

    const DefaultButton = (
      <Button
        loading={pendingAction === String(selectedIndex + 1)}
        disabled={pendingAction !== null}
        variant="solid"
        tone="raised"
        color="success"
        onClick={handleGoNext}
      >
        <span>Next</span>
        <Icon style={{ marginLeft: '0.7rem' }} icon="arrow-right" />
      </Button>
    );

    const customButton = buttons
      .filter(
        (buttonObj, index) =>
          index === selectedIndex && index < childrenArray.length - 1
      )
      .map((buttonObj, index) => {
        if (!buttonObj) return null;
        const variant =
          buttonObj.variant ??
          (buttonObj.filled
            ? 'solid'
            : buttonObj.skeuomorphic
            ? 'soft'
            : 'solid');
        const tone =
          buttonObj.tone ?? (buttonObj.skeuomorphic ? 'raised' : undefined);
        return (
          <Button
            loading={pendingAction === String(selectedIndex + 1)}
            key={index}
            color={buttonObj.color}
            variant={variant}
            tone={tone}
            disabled={buttonObj.disabled || pendingAction !== null}
            onClick={() =>
              buttonObj.onClick
                ? buttonObj.onClick(handleGoNext)
                : handleGoNext()
            }
          >
            <span>{buttonObj.disabled ? 'Next' : buttonObj.label}</span>
            {!buttonObj.noArrow && (
              <Icon style={{ marginLeft: '0.7rem' }} icon="arrow-right" />
            )}
          </Button>
        );
      })?.[0];

    if (customButton) {
      return customButton;
    }
    if (selectedIndex < childrenArray.length - 1) {
      return DefaultButton;
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buttons, selectedIndex, childrenArray.length, taskId, pendingAction]);

  useEffect(() => {
    scrollElementToCenter(SlideRefs.current[selectedIndex]);
  }, [selectedIndex]);

  return (
    <ErrorBoundary
      componentPath="MissionModule/components/MultiStepContainer"
      style={{ width: '100%' }}
    >
      <div style={{ width: '100%', minHeight: '7rem' }}>{DisplayedSlide}</div>
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          marginTop: '2rem'
        }}
      >
        {NextButton}
        {selectedIndex > 0 && (
          <Button
            loading={pendingAction === String(Math.max(selectedIndex - 1, 0))}
            disabled={pendingAction !== null}
            variant="soft"
            tone="raised"
            style={{ marginTop: NextButton ? '7rem' : '3rem' }}
            color="neutral"
            onClick={() =>
              handleUpdateSelectedIndex(Math.max(selectedIndex - 1, 0))
            }
          >
            <Icon icon="arrow-left" />
            <span style={{ marginLeft: '0.7rem' }}>Back</span>
          </Button>
        )}
      </div>
    </ErrorBoundary>
  );

  function handleUpdateSelectedIndex(

    ...args: Parameters<typeof handleUpdateSelectedIndexRequest>

  ) {
    return runAction(String(args[0]), () => handleUpdateSelectedIndexRequest(...args));
  }

  async function handleUpdateSelectedIndexRequest(newIndex: number) {
    await updateMissionStatus({
      missionType: taskType,
      newStatus: { selectedIndex: newIndex }
    });
    onUpdateUserMissionState({
      missionType: taskType,
      newState: { selectedIndex: newIndex }
    });
  }
}
