import React, { useRef, useEffect } from 'react';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import Input from '~/components/Texts/Input';
import Textarea from '~/components/Texts/Textarea';
import Button from '~/components/Button';
import Icon from '~/components/Icon';

const cardClass = css`
  width: 100%;
  & + & {
    margin-top: 2.4rem;
  }
`;

const labelClass = css`
  font-size: 1.8rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
`;

const sectionHeaderClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
`;

interface EditorProps {
  title: string;
  prompt: string;
  improving: boolean;
  generating: boolean;
  hasPrompt: boolean;
  promptEverGenerated: boolean;
  saving?: boolean;
  error?: string;
  onTitleChange: (text: string) => void;
  onPromptChange: (text: string) => void;
  onImprovePrompt: () => void;
  onGeneratePrompt: () => void;
  style?: React.CSSProperties;
}

export default function Editor({
  title,
  prompt,
  improving,
  generating,
  hasPrompt,
  promptEverGenerated,
  saving = false,
  error,
  onTitleChange,
  onPromptChange,
  onImprovePrompt,
  onGeneratePrompt,
  style
}: EditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const trimmedTitle = title.trim();
  const canGenerate = trimmedTitle.length > 0 && !generating;
  const showPromptSection = hasPrompt || promptEverGenerated;

  const showTitleGenerateButton =
    !showPromptSection || (generating && !hasPrompt);

  useEffect(() => {
    if ((generating || improving) && textareaRef.current) {
      textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
    }
  }, [generating, improving, prompt]);

  const errorLine = error ? (
    <p role="alert" style={{ margin: 0, color: Color.red(), fontSize: '1.6rem' }}>
      {error}
    </p>
  ) : null;

  return (
    <>
      <section
        className={`${cardClass} ${css`
          display: flex;
          flex-direction: column;
          gap: 0.8rem;
        `}`}
        style={style}
      >
        <div className={sectionHeaderClass}>
          <div className={labelClass}>System Prompt Title</div>
          {saving && (
            <small style={{ color: Color.gray(), fontWeight: 'bold' }}>
              Saving...
            </small>
          )}
        </div>
        <Input
          value={title}
          placeholder="e.g., Ciel the encouraging grammar buddy"
          maxLength={200}
          onChange={onTitleChange}
        />
        <small
          style={{
            marginTop: '0.5rem',
            fontSize: '1.5rem',
            color: Color.darkerGray(),
            display: 'block'
          }}
        >
          Give your custom agent a memorable name or theme so you can share it
          later.
        </small>
        {showTitleGenerateButton && (
          <Button
            onClick={onGeneratePrompt}
            disabled={!canGenerate}
            loading={generating}
            color="logoBlue"
            variant="solid"
            size="lg"
            tone="raised"
            style={{
              marginTop: '1.5rem',
              alignSelf: 'flex-start'
            }}
          >
            <Icon
              style={{ marginRight: '0.5rem' }}
              icon="wand-magic-sparkles"
            />
            Generate System Prompt
          </Button>
        )}
        {!showPromptSection && errorLine}
      </section>
      {showPromptSection && (
        <section
          className={`${cardClass} ${css`
            display: flex;
            flex-direction: column;
            gap: 0.8rem;
          `}`}
        >
          <div className={sectionHeaderClass}>
            <div className={labelClass}>System Prompt</div>
            {hasPrompt ? (
              <Button
                loading={improving}
                onClick={onImprovePrompt}
                disabled={improving || generating}
                color="logoBlue"
                variant="soft"
                tone="raised"
                style={{ padding: '0.7rem 1.3rem', fontSize: '1.5rem' }}
              >
                {improving ? (
                  <>

                    Improving...
                  </>
                ) : (
                  <>
                    <Icon
                      style={{ marginRight: '0.5rem' }}
                      icon="wand-magic-sparkles"
                    />
                    Improve Prompt
                  </>
                )}
              </Button>
            ) : (
              <Button
                loading={generating}
                onClick={onGeneratePrompt}
                disabled={!canGenerate}
                color="logoBlue"
                variant="solid"
                tone="raised"
                style={{ padding: '0.7rem 1.3rem', fontSize: '1.5rem' }}
              >
                {generating ? (
                  <>

                    Generating...
                  </>
                ) : (
                  <>
                    <Icon
                      style={{ marginRight: '0.5rem' }}
                      icon="wand-magic-sparkles"
                    />
                    Generate System Prompt
                  </>
                )}
              </Button>
            )}
          </div>
          {errorLine}
          <Textarea
            innerRef={textareaRef}
            style={{
              width: '100%',
              minHeight: '5rem'
            }}
            placeholder="e.g., You are Ciel, a helpful grammar coach. Correct the user's mistakes gently and provide examples. Keep your tone encouraging."
            minRows={5}
            maxRows={10}
            disabled={improving || generating}
            disableAutoResize={generating || improving}
            value={prompt}
            onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
              onPromptChange(event.target.value)
            }
          />
        </section>
      )}
    </>
  );
}
