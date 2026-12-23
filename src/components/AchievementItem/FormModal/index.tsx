import React, { useEffect, useRef, useState } from 'react';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import Form from './Form';
import Loading from '~/components/Loading';
import Submitted from './Submitted';
import { ADMIN_MANAGEMENT_LEVEL } from '~/constants/defaultValues';
import { useAppContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import ReasonChoices from '~/containers/Signin/ReasonChoices';
import StepHeading from '~/containers/Signin/StepHeading';
import { pageClass, stepClass } from '~/containers/Signin/SignUpForm/stepStyles';
import {
  asksSignupReason,
  isSignupReasonComplete,
  SIGNUP_REASON_TITLE,
  type SignupReason
} from '~/helpers/signupReason';

export default function FormModal({
  header = 'Submit for Approval',
  type = 'dob',
  onHide
}: {
  header?: string;
  type: string;
  onHide: () => void;
}) {
  const doneColor = useKeyContext((v) => v.theme.done.color);
  const managementLevel = useKeyContext((v) => v.myState.managementLevel);
  const checkDobApprovalSubmission = useAppContext(
    (v) => v.requestHelpers.checkDobApprovalSubmission
  );
  const submitDobForApproval = useAppContext(
    (v) => v.requestHelpers.submitDobForApproval
  );
  const retryDobApproval = useAppContext(
    (v) => v.requestHelpers.retryDobApproval
  );

  const approvalTypeConfigs: {
    [key: string]: {
      label: string;
      inputType: 'date' | 'text' | 'checkbox';
      checkSubmission: () => Promise<{
        isSubmitted: boolean;
        content: string | null;
        status: string | null;
        hasSignupReason?: boolean;
      }>;
      submitForApproval: (value: string, reason?: SignupReason) => Promise<void>;
      retryApproval: (value: string, reason?: SignupReason) => Promise<void>;
    };
  } = {
    dob: {
      label: 'Date of Birth',
      inputType: 'date',
      checkSubmission: checkDobApprovalSubmission,
      submitForApproval: submitDobForApproval,
      retryApproval: retryDobApproval
    }
  };

  const [approvalItem, setApprovalItem] = useState({
    value: '',
    isSubmitted: null as boolean | null,
    submitStatus: null as string | null,
    submittedValue: null as string | null,
    hasSignupReason: false
  });
  const [reason, setReason] = useState<SignupReason | null>(null);
  const [missingTries, setMissingTries] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const toast = useToast();
  const [tryingAgain, setTryingAgain] = useState(false);

  useEffect(() => {
    init();

    async function init() {
      const config = approvalTypeConfigs[type];
      if (config) {
        const { isSubmitted, content, status, hasSignupReason } =
          await config.checkSubmission();
        setApprovalItem({
          value: '',
          isSubmitted,
          submitStatus: status,
          submittedValue: content,
          hasSignupReason: !!hasSignupReason
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const config = approvalTypeConfigs[type];
  // grown-ups who joined before sign-up asked it
  const asksReason =
    type === 'dob' &&
    !approvalItem.hasSignupReason &&
    asksSignupReason(approvalItem.value);

  if (!config) {
    console.error(`Unknown approval type: ${type}`);
    return null;
  }

  return (
    <Modal modalKey="FormModal" isOpen onClose={onHide} hasHeader={false} bodyPadding={0}>
      <LegacyModalLayout>
        <header>{header}</header>
        <main
          style={{
            // centering a list taller than the window would cut off its top
            justifyContent: asksReason ? 'flex-start' : 'center',
            minHeight: '20vh'
          }}
        >
          {managementLevel >= ADMIN_MANAGEMENT_LEVEL ? (
            <div style={{ fontSize: '1.7rem' }}>
              {`You run this website. You don't need verification`}
            </div>
          ) : approvalItem.isSubmitted === null ? (
            <Loading />
          ) : approvalItem.isSubmitted && !tryingAgain ? (
            <Submitted
              status={approvalItem.submitStatus}
              value={approvalItem.submittedValue}
              onTryAgain={handleTryAgain}
            />
          ) : (
            <>
              <Form
                type={config.inputType}
                label={config.label}
                value={approvalItem.value}
                onChange={(value) => {
                  setMissingTries(0);
                  setApprovalItem((prev) => ({ ...prev, value }));
                }}
              />
              {asksReason && (
                <div
                  className={pageClass}
                  style={{ marginTop: 'calc(20 * var(--px))' }}
                >
                  <div className={stepClass}>
                    <StepHeading title={SIGNUP_REASON_TITLE} />
                    <ReasonChoices
                      value={reason}
                      missingTries={missingTries}
                      onChange={(next) => {
                        setMissingTries(0);
                        setReason(next);
                      }}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </main>
        <footer>
          <Button
            variant="ghost"
            style={{ marginRight: '0.7rem' }}
            onClick={onHide}
          >
            Close
          </Button>
          <Button
            loading={isSubmitting}
            disabled={
              !(approvalItem.value && !approvalItem.isSubmitted) ||
              (asksReason && !reason)
            }
            color={doneColor}
            onClick={handleSubmit}
          >
            Submit
          </Button>
        </footer>
      </LegacyModalLayout>
    </Modal>
  );

  function handleTryAgain() {
    setTryingAgain(true);
    setApprovalItem((prev) => ({
      ...prev,
      isSubmitted: false,
      submitStatus: null
    }));
  }

  async function handleSubmit() {
    if (submittingRef.current) return;
    if (asksReason && !isSignupReasonComplete(reason)) {
      setMissingTries((tries) => tries + 1);
      return;
    }
    const answer = (asksReason && reason) || undefined;
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      if (approvalItem.value && !approvalItem.isSubmitted) {
        if (tryingAgain) {
          await config.retryApproval(approvalItem.value, answer);
        } else {
          await config.submitForApproval(approvalItem.value, answer);
        }
        setApprovalItem((prev) => ({
          ...prev,
          isSubmitted: true,
          submitStatus: 'pending',
          value: ''
        }));
      }
      setTryingAgain(false);
    } catch (error) {
      console.error(`Error submitting ${type} approval:`, error);
      toast({ message: 'Couldn’t send this. Please try again.' });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }
}
