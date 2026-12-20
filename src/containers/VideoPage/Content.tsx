import { MIKEY_USER_ID } from '~/constants/defaultValues';
import { useLocation } from 'react-router-dom';
import React, { useEffect, useMemo, useState } from 'react';
import Carousel from '~/components/Carousel';
import Button from '~/components/Button';
import XPVideoPlayer from '~/components/XPVideoPlayer';
import PageTab from './PageTab';
import ChoiceList from '~/components/ChoiceList';
import QuestionsBuilder from './QuestionsBuilder';
import ResultModal from './Modals/ResultModal';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import { css } from '@emotion/css';
import { borderRadius, tabletMaxWidth, Color } from '~/constants/css';

const addEditQuestionsLabel = 'Add/Edit Questions';
const addQuestionsLabel = 'Add Questions';
const thereAreNoQuestionsLabel = 'There are no questions, yet';

export default function Content({
  byUser,
  content,
  isContinuing,
  onCinemaModeChange,
  onVideoEnd,
  onVideoPause,
  onVideoPlay,
  playlistId,
  questions,
  rewardLevel,
  title,
  watchTabActive,
  uploader,
  videoId
}: {
  byUser?: boolean;
  content: string;
  isContinuing?: boolean;
  onCinemaModeChange?: (active: boolean) => void;
  onVideoEnd?: () => void;
  onVideoPause?: (info: {
    currentTime: number;
    duration: number;
    reachedMaxWatchDuration: boolean;
    hasPlayed: boolean;
    isStillPaused: () => boolean;
  }) => void;
  onVideoPlay?: () => void;
  playlistId?: number;
  questions: any[];
  rewardLevel?: number;
  title: string;
  watchTabActive?: boolean;
  uploader: { id: number; level: number };
  videoId: number;
}) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, any>>({});
  const [resultModalShown, setResultModalShown] = useState(false);
  const [questionsBuilderShown, setQuestionsBuilderShown] = useState(false);
  const uploadQuestions = useAppContext(
    (v) => v.requestHelpers.uploadQuestions
  );
  const onSetVideoQuestions = useContentContext(
    (v) => v.actions.onSetVideoQuestions
  );
  const level = useKeyContext((v) => v.myState.level);
  const { state } = useLocation();
  const userId = useKeyContext((v) => v.myState.userId);
  useEffect(() => {
    setCurrentSlide(0);
  }, [videoId]);
  const { maxRecommenderLevel, recommendations } = useContentState({
    contentType: 'video',
    contentId: videoId
  });
  // questions are part of the video: a higher-level recommender locks them
  const protectedByRecommender = useRecommenderProtection({
    contentType: 'video',
    maxRecommenderLevel,
    recommendations,
    ownerId: uploader?.id
  });
  const userIsUploader = uploader?.id === userId;
  const userCanEditThis = useMemo(() => {
    if (protectedByRecommender) return false;
    return userIsUploader || level > uploader?.level;
  }, [level, protectedByRecommender, uploader?.level, userIsUploader]);

  return (
    <ErrorBoundary componentPath="VideoPage/Content">
      <div
        className={css`
          width: 100%;
          min-width: 0;
          margin-bottom: 1rem;
          padding: 0;
        `}
      >
        <PageTab
          watchTabActive={watchTabActive}
          isContinuing={isContinuing}
          playlistId={playlistId}
          questions={questions}
        />
        <div
          className={css`
            width: 100%;
          `}
        >
          {!questionsBuilderShown && (
            <XPVideoPlayer
              onPlay={() => onVideoPlay?.()}
              onPause={(info) => onVideoPause?.(info)}
              onCinemaModeChange={onCinemaModeChange}
              rewardLevel={rewardLevel}
              byUser={!!byUser}
              startFromBeginning={
                userId === MIKEY_USER_ID &&
                state?.restartTeacherVideoId === videoId
              }
              key={videoId}
              videoId={videoId}
              videoCode={content}
              uploader={uploader}
              minimized={!watchTabActive}
              rememberTheaterMode
              onVideoEnd={onVideoEnd}
            />
          )}
          {userCanEditThis && !watchTabActive && (
            <div
              className={css`
                margin-top: ${rewardLevel ? '1rem' : 0};
                padding: 0 1rem;
              `}
            >
              <a
                style={{
                  cursor: 'pointer',
                  fontSize: '1.5rem'
                }}
                onClick={() => setQuestionsBuilderShown(true)}
              >
                {addEditQuestionsLabel}
              </a>
            </div>
          )}
          {!watchTabActive && questions.length > 0 && (
            <div
              className={css`
                background: #fff;
                border-radius: ${borderRadius};
                padding: 1.25rem;
                margin-top: 1rem;
                @media (max-width: ${tabletMaxWidth}) {
                  padding: 1rem;
                  border-radius: 0;
                }
              `}
            >
              <Carousel
                allowDrag={false}
                progressBar
                slidesToShow={1}
                slidesToScroll={1}
                slideIndex={currentSlide}
                afterSlide={setCurrentSlide}
                onFinish={() => setResultModalShown(true)}
              >
                {handleRenderSlides()}
              </Carousel>
            </div>
          )}
          {!watchTabActive && questions.length === 0 && (
            <div
              className={css`
                margin-top: 1rem;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                font-size: 2rem;
                height: 15rem;
                background: #fff;
                border-radius: ${borderRadius};
                @media (max-width: ${tabletMaxWidth}) {
                  border-radius: 0;
                }
              `}
            >
              <p>{thereAreNoQuestionsLabel}.</p>
              {userCanEditThis && (
                <Button
                  style={{ marginTop: '2rem', fontSize: '2rem' }}
                  variant="solid"
                  tone="raised"
                  color="darkerGray"
                  onClick={() => setQuestionsBuilderShown(true)}
                >
                  {addQuestionsLabel}
                </Button>
              )}
            </div>
          )}
        </div>
        {resultModalShown && (
          <ResultModal
            onHide={() => setResultModalShown(false)}
            numberCorrect={numberCorrect}
            totalQuestions={questions.length}
          />
        )}
        {questionsBuilderShown && (
          <div
            className={
              !watchTabActive
                ? css`
                    background: #fff;
                    border-radius: ${borderRadius};
                    padding: 1.25rem;
                    margin-top: 1rem;
                    @media (max-width: ${tabletMaxWidth}) {
                      padding: 1rem;
                    }
                  `
                : ''
            }
          >
            <QuestionsBuilder
              questions={questions}
              title={title}
              videoCode={content}
              onSubmit={handleUploadQuestions}
              onHide={() => setQuestionsBuilderShown(false)}
            />
          </div>
        )}
      </div>
    </ErrorBoundary>
  );

  function numberCorrect() {
    const correctAnswers = questions.map((question) => question.correctChoice);
    let number = 0;
    for (let i = 0; i < correctAnswers.length; i++) {
      if (userAnswers[i] + 1 === correctAnswers[i]) number++;
    }
    return number;
  }

  function handleRenderSlides() {
    return questions.map((question, questionIndex) => {
      const filteredChoices = question.choices.filter(
        (choice: any) => !!choice
      );
      const isCurrentSlide = currentSlide === questionIndex;
      const listItems = filteredChoices.map(
        (choice: any, choiceIndex: number) => ({
          label: choice,
          checked: isCurrentSlide && userAnswers[currentSlide] === choiceIndex
        })
      );

      return (
        <div
          key={questionIndex}
          className={css`
            padding: 0.5rem;
            width: 100%;
            box-sizing: border-box;
          `}
        >
          <div
            className={css`
              font-size: 1.6rem;
              font-weight: 600;
              color: ${Color.darkerGray()};
              margin-bottom: 1rem;
              line-height: 1.4;
              word-wrap: break-word;
              overflow-wrap: break-word;
            `}
          >
            {question.title}
          </div>
          <ChoiceList
            answerIndex={question.correctChoice - 1}
            conditionPassStatus=""
            listItems={listItems}
            onSelect={handleSelectChoice}
          />
        </div>
      );
    });
  }

  function handleSelectChoice(newAnswer: number) {
    setUserAnswers((userAnswers) => ({
      ...userAnswers,
      [currentSlide]: newAnswer
    }));
  }

  async function handleUploadQuestions(questions: any[]) {
    const data = await uploadQuestions({ questions, videoId });
    onSetVideoQuestions({
      contentType: 'video',
      contentId: videoId,
      questions: data
    });
    setCurrentSlide(0);
    setUserAnswers({});
  }
}
