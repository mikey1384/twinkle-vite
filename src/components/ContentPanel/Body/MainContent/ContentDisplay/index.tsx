import React from 'react';
import ContentEditor from '../../ContentEditor';
import DailyReflectionPicture from '~/components/DailyReflectionPicture';
import Content from './Content';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext, useContentContext } from '~/contexts';
import { Subject, User, Content as ContentType } from '~/types';

export default function ContentDisplay({
  audioPath,
  contentId,
  contentType,
  contentObj,
  content,
  displayedContent,
  description,
  difficulty,
  imagePath,
  imageStyle,
  isEditing,
  isFavorited,
  isListening,
  filePath,
  hasSecretAnswer,
  hasSecretAttachment,
  navigate,
  secretAnswer,
  secretAttachment,
  title,
  theme,
  onSetIsEditing,
  uploader,
  targetObj,
  rootId,
  story,
  secretHidden,
  isNotification,
  onClickSecretAnswer
}: {
  audioPath?: string;
  contentId: number;
  difficulty?: number;
  contentType: string;
  contentObj: ContentType;
  imagePath?: string;
  imageStyle?: string;
  isEditing: boolean;
  isFavorited?: boolean;
  isListening?: boolean;
  content: string;
  displayedContent: string;
  description: string;
  filePath: string;
  hasSecretAnswer?: boolean;
  hasSecretAttachment?: boolean;
  navigate: (url: string, options?: Record<string, any>) => void;
  secretAnswer: string;
  secretAttachment: any;
  title: string;
  theme?: string;
  onSetIsEditing: (v: {
    contentId: number;
    contentType: string;
    isEditing: boolean;
  }) => void;
  uploader: User;
  targetObj: {
    subject: Subject;
  };
  rootId: number;
  story: string;
  secretHidden: boolean;
  isNotification: boolean;
  onClickSecretAnswer: () => void;
}) {
  const editContent = useAppContext((v) => v.requestHelpers.editContent);
  const editDailyReflection = useAppContext(
    (v) => v.requestHelpers.editDailyReflection
  );
  const onEditContent = useContentContext((v) => v.actions.onEditContent);

  return (
    <ErrorBoundary componentPath="ContentPanel/Body/MainContent/ContentDisplay">
      <div
        style={
          contentType === 'picture' && !isEditing
            ? // picture posts (Wave 2): caption and photo frame sit flush on
              // the heading / divider / action-bar column
              { marginTop: '0.9rem', padding: 0, marginBottom: '0.8rem' }
            : {
                marginTop:
                  contentType === 'subject' && filePath ? '0.5rem' : '1rem',
                padding: '1rem',
                marginBottom:
                  isEditing || contentType === 'bounty'
                    ? 0
                    : contentType !== 'video' && !secretHidden
                      ? '1rem'
                      : 0
              }
        }
      >
        {isEditing ? (
          <>
            {contentType === 'dailyReflection' && contentObj?.picturePath ? (
              // a Picture Day's picture stays in view while its words are edited
              <DailyReflectionPicture
                alt={description}
                picturePath={contentObj.picturePath}
                pictureStyle={contentObj.pictureStyle}
                responseId={contentId}
                ownerId={uploader?.id}
                style={{ marginBottom: '1rem' }}
              />
            ) : null}
            <ContentEditor
            comment={content}
            content={displayedContent}
            contentId={contentId}
            description={description}
            filePath={filePath}
            onDismiss={() =>
              onSetIsEditing({ contentId, contentType, isEditing: false })
            }
            onEditContent={handleEditContent}
            secretAnswer={secretAnswer}
            style={{
              marginTop:
                contentType === 'video' || contentType === 'subject'
                  ? '1rem'
                  : 0
            }}
              title={title}
              topic={
                contentType === 'dailyReflection' && contentObj?.canEditTopic
                  ? contentObj.question || ''
                  : undefined
              }
              contentType={contentType}
            />
          </>
        ) : (
          <Content
            audioPath={audioPath}
            content={content}
            contentId={contentId}
            contentObj={contentObj}
            contentType={contentType}
            difficulty={difficulty}
            description={description}
            imagePath={imagePath}
            imageStyle={imageStyle}
            hasSecretAnswer={hasSecretAnswer}
            hasSecretAttachment={hasSecretAttachment}
            isListening={isListening}
            isFavorited={isFavorited}
            isNotification={isNotification}
            navigate={navigate}
            onClickSecretAnswer={onClickSecretAnswer}
            rootId={rootId}
            secretAnswer={secretAnswer}
            secretAttachment={secretAttachment}
            secretHidden={secretHidden}
            story={story}
            targetObj={targetObj}
            theme={theme}
            title={title}
            uploader={uploader}
          />
        )}
      </div>
    </ErrorBoundary>
  );

  async function handleEditContent(params: {
    editedDescription?: string;
    editedTopic?: string;
    polishOriginal?: string;
  }) {
    if (contentType === 'dailyReflection') {
      // Reflections have their own author-only edit route; the canonical
      // response carries the saved text and its Edited state.
      const { description, editedAt, isEdited, isRefined, question, reflectionKind } =
        await editDailyReflection({
          responseId: contentId,
          text: params.editedDescription || '',
          topic: params.editedTopic,
          polishOriginal: params.polishOriginal
        });
      onEditContent({
        data: {
          description,
          editedAt,
          isEdited,
          isRefined,
          ...(reflectionKind ? { question, reflectionKind } : {})
        },
        contentType,
        contentId
      });
      return;
    }
    const data = await editContent(params);
    onEditContent({ data, contentType, contentId });
  }
}
