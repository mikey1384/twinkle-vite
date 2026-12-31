import React, { useEffect, useMemo, useRef, useState, Fragment } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { unified } from 'unified';
import { Link } from 'react-router-dom';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import rehypeKatex from 'rehype-katex';
import parse from 'html-react-parser';
import parseStyle from 'style-to-object';
import EmbeddedComponent from './EmbeddedComponent';
import AICardGroupComponent from './EmbeddedComponent/InternalComponent/AICardComponent/AICardGroupComponent';
import ErrorBoundary from '~/components/ErrorBoundary';
import {
  AI_CARD_GROUP_ATTR,
  parseAICardGroupIds
} from '~/helpers/aiCardEmbedHelpers';
import rehypeGroupAICards from './helpers/rehypeGroupAICards';
import rehypeLandLinks from './helpers/rehypeLandLinks';
import rehypeTwinkleEmoji, { MOVING_EMOJI_ATTR, STANDARD_EMOJI_ATTR, TWINKLE_EMOJI_ATTR } from './helpers/rehypeTwinkleEmoji';
import { supportsTwinkleEmoji } from '~/helpers/twinkleEmoji';
import StandardEmojiImage from '~/components/Emoji/StandardEmojiImage';
import TwinkleEmojiImage from '~/components/Emoji/TwinkleEmojiImage';
import PdfAttachmentLink from '~/components/PdfAttachment/Link';
import { getPdfAttachmentName } from '~/helpers/pdfAttachment';
import { measureOwnerLayout } from '~/helpers/ownerTrace';
import { css } from '@emotion/css';
import {
  applyTextEffects,
  applyTextSize,
  processInternalLink
} from '~/helpers/stringHelpers';
import LazyCodeBlockWrapper from './LazyCodeBlockWrapper';
import MarkdownTable from './Table';
import {
  protectCurrencyLiteralsOutsideMath,
  restoreCurrencyPlaceholders
} from './helpers/currencyPlaceholders';
import {
  containsDescendantTagNames,
  getParentTagName,
  handleMentions,
  hasMeaningfulContent,
  isSectionLabelParagraph,
  keyToCamelCase,
  prepareMarkdownText,
  removeNbsp,
  splitLabelAndContent,
  splitNodesByDoubleBreaks,
  stripLeadingBreakNodes,
  unescapeEqualSignAndDash,
  unescapeHtml
} from './helpers';
import type {
  RichTextEmbedPreviewMode,
  RichTextSubjectPreviewVariant
} from '../embedPreviewMode';

const SECTION_LABEL_CLASS = 'rich-text-section-label';
const aiCardGroupEmbedWrapperClass = css`
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  padding: 0.65rem 0;
`;

// An @name keeps its link; the member is looked up only when it is hovered.
function withMemberCard(
  className: string | undefined,
  path: string,
  link: React.ReactElement
) {
  const username =
    className === 'mention' ? path.match(/^\/users\/(\w+)$/)?.[1] : '';
  return username ? (
    <UsernameText user={{ id: 0, username }}>{link}</UsernameText>
  ) : (
    link
  );
}

function Markdown({
  contentId,
  contentType,
  children,
  embedPreviewMode,
  isInvisible,
  isPreview,
  isProfileComponent,
  showProfileApps,
  isAIMessage,
  onlyTwinkleImages,
  disableImageModal,
  linkColor,
  markerColor,
  subjectPreviewVariant,
  theme,
  onSetIsParsed
}: {
  contentId?: number | string;
  contentType?: string;
  embedPreviewMode?: RichTextEmbedPreviewMode;
  isInvisible?: boolean;
  isPreview?: boolean;
  isProfileComponent?: boolean;
  showProfileApps?: boolean;
  isAIMessage?: boolean;
  // Show images only from Twinkle's own hosts (Zero and Ciel's messages
  // always; the Team Forum, whose bodies include unvalidated news text).
  onlyTwinkleImages?: boolean;
  disableImageModal?: boolean;
  children: string;
  linkColor: string;
  markerColor: string;
  subjectPreviewVariant?: RichTextSubjectPreviewVariant;
  theme?: string;
  onSetIsParsed: (parsed: boolean) => void;
}) {
  const key = useMemo(
    () => `${contentId}-${contentType}`,
    [contentId, contentType]
  );
  const componentPath = useMemo(
    () =>
      `components/Texts/RichText/Markdown/Rendered/Content${
        isInvisible ? '/Invisible' : '/Visible'
      }`,
    [isInvisible]
  );

  const [isProcessed, setIsProcessed] = useState(false);
  const onSetIsParsedRef = useRef(onSetIsParsed);
  onSetIsParsedRef.current = onSetIsParsed;

  const processedContent = useMemo(() => {
    const hasExcessivelyLongWord = (text: string) => {
      const words = text.split(/\s+/);
      return words.some((word) => {
        const isMarkdownImage = /^!\[.*\]\(.*\)$/.test(word);
        return !isMarkdownImage && word.length > 800;
      });
    };

    if (hasExcessivelyLongWord(children)) {
      return {
        content: <Fragment key={key}>{children}</Fragment>,
        hasLongWord: true,
        processed: true
      };
    }

    try {
      const preprocessedText = prepareMarkdownText(children, { isAIMessage });

      let textForMarkdown = preprocessedText;
      if (isAIMessage) {
        textForMarkdown = protectCurrencyLiteralsOutsideMath(preprocessedText);
      }

      const shouldGroupAICards = !isProfileComponent && contentType !== 'user';
      const markupString = measureOwnerLayout('markdown-parse', () => {
        if (isAIMessage) {
          const processor = unified()
            .use(remarkParse)
            .use(remarkGfm)
            .use(remarkMath)
            .use(remarkRehype);
          if (shouldGroupAICards) {
            processor.use(rehypeGroupAICards);
          }
          processor.use(rehypeTwinkleEmoji, { earned: supportsTwinkleEmoji(contentType) });
          return processor
            .use(rehypeKatex)
            .use(rehypeStringify)
            .processSync(textForMarkdown)
            .toString();
        }
        const processor = unified()
          .use(remarkParse)
          .use(remarkGfm)
          .use(remarkRehype);
        // a profile or a clipped preview has no room for a land's card in the
        // middle of its words: the link stays a link there
        if (!isProfileComponent && !isPreview) processor.use(rehypeLandLinks);
        if (shouldGroupAICards) {
          processor.use(rehypeGroupAICards);
        }
        processor.use(rehypeTwinkleEmoji, { earned: supportsTwinkleEmoji(contentType) });
        return processor
          .use(rehypeStringify)
          .processSync(preprocessedText)
          .toString();
      });

      const finalString = isAIMessage
        ? restoreCurrencyPlaceholders(markupString)
        : markupString;

      const result = measureOwnerLayout('markdown-elements', () => convertStringToJSX({
        string: removeNbsp(
          handleMentions(
            applyTextSize(
              applyTextEffects({
                string: finalString
              })
            )
          ),
          { isAIMessage }
        )
      }));

      return {
        content: <Fragment key={key}>{result}</Fragment>,
        hasLongWord: false,
        processed: true
      };
    } catch (error) {
      console.error('Error processing markdown:', error);
      return {
        content: <Fragment key={key}>{children}</Fragment>,
        hasLongWord: false,
        processed: true
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    children,
    componentPath,
    disableImageModal,
    embedPreviewMode,
    isAIMessage,
    isInvisible,
    onlyTwinkleImages,
    isPreview,
    isProfileComponent,
    showProfileApps,
    key,
    linkColor,
    markerColor,
    subjectPreviewVariant,
    theme
  ]);

  useEffect(() => {
    if (
      (processedContent.processed || processedContent.hasLongWord) &&
      !isProcessed
    ) {
      setIsProcessed(true);
      onSetIsParsedRef.current(true);
    }
  }, [processedContent.hasLongWord, processedContent.processed, isProcessed]);

  return (
    <ErrorBoundary componentPath={componentPath}>
      {processedContent?.content}
    </ErrorBoundary>
  );

  function convertStringToJSX({
    string
  }: {
    string?: string;
  }): React.ReactNode {
    let paragraphKeyCounter = -1;
    return (
      <ErrorBoundary componentPath={`${componentPath}/convertStringToJSX`}>
        {parse(string || '', {
          replace: (domNode) => {
            if (domNode.type === 'tag') {
              if (domNode.attribs?.[TWINKLE_EMOJI_ATTR] || domNode.attribs?.[STANDARD_EMOJI_ATTR]) return renderTwinkleEmoji(domNode.attribs);
              if (domNode?.attribs?.class) {
                domNode.attribs.className = domNode.attribs.class;
                delete domNode.attribs.class;
              }
              switch (domNode.name) {
                case 'a': {
                  const node = domNode.children?.[0];
                  let href = unescapeEqualSignAndDash(
                    domNode.attribs?.href || ''
                  );
                  const { isInternalLink, replacedLink } =
                    processInternalLink(href);
                  if (
                    !isInternalLink &&
                    href &&
                    !href.toLowerCase().startsWith('http://') &&
                    !href.toLowerCase().startsWith('https://')
                  ) {
                    href = 'http://' + href;
                  }
                  if (
                    isInternalLink ||
                    domNode.attribs?.class === 'mention' ||
                    domNode.attribs?.className === 'mention'
                  ) {
                    let cleanLink = decodeURIComponent(replacedLink);
                    cleanLink = unescapeEqualSignAndDash(cleanLink);
                    cleanLink = cleanLink.replace(/]t|]s|]h|]b/g, '');
                    return withMemberCard(
                      domNode.attribs?.className,
                      cleanLink,
                      <Link style={{ color: linkColor }} to={cleanLink}>
                        {(node as any)?.data}
                      </Link>
                    );
                  } else {
                    let cleanHref = getPdfAttachmentName(href) ? href : decodeURIComponent(href);
                    cleanHref = cleanHref.replace(/]t|]s|]h|]b/g, '');
                    return (
                      <PdfAttachmentLink
                        style={{
                          ...parseStyle(domNode.attribs?.style || ''),
                          color: linkColor
                        }}
                        href={cleanHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {unescapeEqualSignAndDash(
                          (node as any)?.data || 'Link'
                        )}
                      </PdfAttachmentLink>
                    );
                  }
                }
                case 'code': {
                  return (
                    <code {...domNode.attribs}>
                      {domNode.children &&
                        domNode.children.map((node: any) => {
                          if ((node as any).name === 'br') {
                            return '\n';
                          }
                          const unescapedChildren = node
                            ? unescapeEqualSignAndDash(
                                unescapeHtml((node as any).data || '')
                              )
                            : '';
                          return removeNbsp(unescapedChildren, {
                            isAIMessage
                          });
                        })}
                    </code>
                  );
                }
                case 'em': {
                  return (
                    <span
                      style={{
                        fontStyle: isAIMessage ? 'italic' : 'normal',
                        fontWeight: isAIMessage ? 'normal' : 700
                      }}
                    >
                      {convertToJSX(domNode.children || [])}
                    </span>
                  );
                }
                case 'div': {
                  const cardGroupAttr = domNode.attribs?.[AI_CARD_GROUP_ATTR];
                  if (cardGroupAttr) {
                    if (isInvisible) return <Fragment />;
                    const cardIds = parseAICardGroupIds(cardGroupAttr);
                    if (cardIds.length < 2) return <Fragment />;
                    return (
                      <div
                        className={`rich-text-embedded-component${
                          isPreview
                            ? ' rich-text-embedded-component--preview'
                            : ''
                        } rich-text-embedded-component--fluid ${aiCardGroupEmbedWrapperClass}`}
                      >
                        <AICardGroupComponent
                          cardIds={cardIds}
                          isPreview={isPreview}
                        />
                      </div>
                    );
                  }
                  break;
                }
                case 'img': {
                  // Measure the prose only. A second card here would mount
                  // interactive content twice and count its height as text.
                  // The HTML parser needs an element to replace the image.
                  if (isInvisible) return <Fragment />;
                  return (
                    <EmbeddedComponent
                      contentId={contentId}
                      contentType={contentType}
                      embedPreviewMode={embedPreviewMode}
                      subjectPreviewVariant={subjectPreviewVariant}
                      isPreview={isPreview}
                      isProfileComponent={isProfileComponent}
                      showProfileApps={showProfileApps}
                      disableImageModal={disableImageModal}
                      src={unescapeEqualSignAndDash(domNode.attribs?.src || '')}
                      alt={unescapeEqualSignAndDash(domNode.attribs?.alt || '')}
                      theme={theme}
                      onlyTwinkleImages={isAIMessage || onlyTwinkleImages}
                    />
                  );
                }
                case 'li': {
                  return (
                    <li
                      className={css`
                        ::marker {
                          color: ${markerColor} !important;
                        }
                      `}
                    >
                      {convertToJSX(domNode.children ? domNode.children : [])}
                    </li>
                  );
                }
                case 'p': {
                  const paragraphIndex = ++paragraphKeyCounter;
                  const paragraphKey = `${key}-paragraph-${paragraphIndex}`;
                  const parentTagName = getParentTagName(domNode);
                  const isWithinList = parentTagName === 'li';
                  const paragraphStyle = {
                    width: '100%',
                    marginInlineStart: '0px',
                    marginInlineEnd: '0px'
                  };
                  const baseChildNodes = domNode.children || [];
                  const childNodes = isWithinList
                    ? stripLeadingBreakNodes(baseChildNodes)
                    : baseChildNodes;
                  const breakIndex =
                    parentTagName === 'li'
                      ? childNodes.findIndex(
                          (child: any) =>
                            child?.type === 'tag' && child.name === 'br'
                        )
                      : -1;
                  const shouldSplit =
                    isWithinList &&
                    breakIndex > -1 &&
                    hasMeaningfulContent(childNodes.slice(0, breakIndex)) &&
                    hasMeaningfulContent(childNodes.slice(breakIndex + 1));
                  const labelSplit = !isWithinList
                    ? splitLabelAndContent(childNodes)
                    : null;

                  const renderSegment = (
                    nodes: any[],
                    keySuffix: string | number
                  ) => {
                    const normalizedNodes =
                      (isWithinList ? stripLeadingBreakNodes(nodes) : nodes) ||
                      [];
                    if (!normalizedNodes.length) {
                      return null;
                    }
                    const hasMediaOrBlockChild = containsDescendantTagNames(
                      { children: normalizedNodes },
                      ['img', 'table', 'pre', 'div', 'iframe']
                    );
                    const isLabelParagraph =
                      !isWithinList && isSectionLabelParagraph(normalizedNodes);
                    const paragraphClassName = isLabelParagraph
                      ? SECTION_LABEL_CLASS
                      : undefined;
                    if (!hasMediaOrBlockChild) {
                      return (
                        <p
                          key={`${paragraphKey}-segment-${keySuffix}`}
                          className={paragraphClassName}
                          style={{
                            ...paragraphStyle
                          }}
                        >
                          {convertToJSX(normalizedNodes)}
                        </p>
                      );
                    }
                    return (
                      <div
                        key={`${paragraphKey}-segment-${keySuffix}`}
                        style={{
                          width: '100%',
                          marginInlineStart: '0px',
                          marginInlineEnd: '0px',
                          display: 'block'
                        }}
                      >
                        {convertToJSX(normalizedNodes)}
                      </div>
                    );
                  };

                  const renderWithLabelSplit = (
                    nodes: any[],
                    keySuffix: string | number
                  ) => {
                    if (!nodes?.length) {
                      return null;
                    }
                    if (!isWithinList) {
                      const splitResult = splitLabelAndContent(nodes);
                      if (splitResult) {
                        return (
                          <Fragment
                            key={`${paragraphKey}-segment-${keySuffix}`}
                          >
                            {renderSegment(
                              splitResult.labelNodes,
                              `${keySuffix}-label`
                            )}
                            {renderSegment(
                              splitResult.contentNodes,
                              `${keySuffix}-body`
                            )}
                          </Fragment>
                        );
                      }
                    }
                    return renderSegment(nodes, keySuffix);
                  };

                  if (!isWithinList) {
                    const segments = splitNodesByDoubleBreaks(childNodes);
                    if (segments.length > 1) {
                      return (
                        <Fragment key={`${paragraphKey}-segments`}>
                          {segments.map((segmentNodes, segmentIndex) =>
                            renderWithLabelSplit(
                              segmentNodes,
                              `segment-${segmentIndex}`
                            )
                          )}
                        </Fragment>
                      );
                    }
                  }

                  if (shouldSplit) {
                    const leadingChildren = childNodes.slice(0, breakIndex);
                    const trailingChildren = childNodes.slice(breakIndex + 1);
                    return (
                      <Fragment key={`${paragraphKey}-split`}>
                        {renderSegment(leadingChildren, 'lead')}
                        {renderSegment(trailingChildren, 'body')}
                      </Fragment>
                    );
                  }

                  if (labelSplit) {
                    return (
                      <Fragment key={`${paragraphKey}-label-split`}>
                        {renderSegment(labelSplit.labelNodes, 'label')}
                        {renderSegment(labelSplit.contentNodes, 'body')}
                      </Fragment>
                    );
                  }

                  return renderWithLabelSplit(childNodes, 'single');
                }
                case 'strong': {
                  return (
                    <span
                      style={{
                        fontWeight: isAIMessage ? 700 : 'normal',
                        fontStyle: isAIMessage ? 'normal' : 'italic'
                      }}
                    >
                      {convertToJSX(domNode.children || [])}
                    </span>
                  );
                }
                case 'hr': {
                  return (
                    <hr
                      className={css`
                        margin-top: 1.25em;
                        margin-bottom: 1.25em;
                      `}
                    />
                  );
                }
                case 'table':
                  return (
                    <MarkdownTable>
                      {convertToJSX(domNode.children || [])}
                    </MarkdownTable>
                  );
                case 'pre': {
                  const codeNode = domNode.children?.find(
                    (child: any) => child.name === 'code'
                  );
                  if (codeNode) {
                    const className = (codeNode as any).attribs?.class || '';
                    const language = className.replace('language-', '');

                    const codeContent =
                      (codeNode as any).children
                        ?.map((child: any) => child.data || '')
                        .join('')
                        .trimEnd() || '';

                    const code = unescapeHtml(codeContent);

                    return (
                      <div data-codeblock>
                        {language ? (
                          <LazyCodeBlockWrapper
                            language={language}
                            value={code}
                            stickyTopGap={contentType === 'chat' ? '6rem' : 0}
                          />
                        ) : (
                          <pre>
                            <code className={className || undefined}>
                              {code}
                            </code>
                          </pre>
                        )}
                      </div>
                    );
                  }
                  return null;
                }

                default:
                  break;
              }
            }
          }
        })}
      </ErrorBoundary>
    );
  }

  function renderTwinkleEmoji(attribs: Record<string, string>, key?: string) {
    // A preview has room for lines of text only.
    const big = !!attribs['data-big'] && !isPreview;
    if (attribs[STANDARD_EMOJI_ATTR]) {
      return <StandardEmojiImage key={key} emoji={attribs[STANDARD_EMOJI_ATTR]} size={big ? '3.4em' : undefined} />;
    }
    const largeMotion = !!attribs[MOVING_EMOJI_ATTR] && !isPreview;
    return (
      <TwinkleEmojiImage
        key={key}
        token={`:${attribs[TWINKLE_EMOJI_ATTR]}:`}
        size={largeMotion ? '6em' : big ? '4em' : undefined}
        prominent={largeMotion}
        still={isInvisible}
        interactive={!isPreview && !isInvisible}
        named
      />
    );
  }

  function convertToJSX(
    nodes: {
      children?: any[];
      data?: any;
      name?: string;
      type: string;
      attribs?: { [key: string]: any };
    }[]
  ): React.ReactNode {
    return nodes.map((node: any, index) => {
      const parentTagName = getParentTagName(node);
      if (node.type === 'text') {
        if (
          node.data.includes('\n') &&
          parentTagName !== 'tr' &&
          parentTagName !== 'th' &&
          parentTagName !== 'table' &&
          parentTagName !== 'thead' &&
          parentTagName !== 'tbody' &&
          parentTagName !== 'li'
        ) {
          if (isAIMessage) return node.data;
          const parts = node.data.split('\n');
          return parts.map((segment: string, i: number) => (
            <Fragment key={`textline-${index}-${i}`}>
              {i > 0 ? <br /> : null}
              {segment}
            </Fragment>
          ));
        }
        return node.data.trim() !== '' || /^ +$/.test(node.data)
          ? node.data
          : null;
      } else if (node.type === 'tag' && (node.attribs?.[TWINKLE_EMOJI_ATTR] || node.attribs?.[STANDARD_EMOJI_ATTR])) {
        return renderTwinkleEmoji(node.attribs, `emoji-${index}`);
      } else if (node.type === 'tag') {
        const TagName = node.name;
        const children: any = node.children
          ? convertToJSX(node.children)
          : null;
        const attribs = { ...node.attribs };
        if (attribs.style) {
          attribs.style = keyToCamelCase(parseStyle(attribs.style));
        }
        if (attribs.class) {
          attribs.className = attribs.class;
          delete attribs.class;
        }
        const commonProps: { [key: string]: any } = attribs;
        const key = `${TagName || node.type}-${index}`;
        if (TagName === 'div' && attribs?.[AI_CARD_GROUP_ATTR]) {
          if (isInvisible) return null;
          const cardIds = parseAICardGroupIds(attribs[AI_CARD_GROUP_ATTR]);
          if (cardIds.length < 2) return null;
          return (
            <ErrorBoundary
              componentPath={`${componentPath}/convertToJSX/aiCardGroup`}
              key={key}
            >
              <div
                className={`rich-text-embedded-component${
                  isPreview ? ' rich-text-embedded-component--preview' : ''
                } rich-text-embedded-component--fluid ${aiCardGroupEmbedWrapperClass}`}
              >
                <AICardGroupComponent cardIds={cardIds} isPreview={isPreview} />
              </div>
            </ErrorBoundary>
          );
        }
        switch (TagName) {
          case 'a': {
            let href = unescapeEqualSignAndDash(attribs?.href || '');
            const { isInternalLink, replacedLink } = processInternalLink(href);
            if (
              !isInternalLink &&
              href &&
              !href.toLowerCase().startsWith('http://') &&
              !href.toLowerCase().startsWith('https://')
            ) {
              href = 'http://' + href;
            }
            commonProps.href = href;
            if (isInternalLink || attribs?.className === 'mention') {
              let cleanLink = decodeURIComponent(replacedLink);
              cleanLink = cleanLink.replace(/]t|]s|]h|]b/g, '');
              return (
                <ErrorBoundary
                  componentPath={`${componentPath}/convertToJSX/Link`}
                  key={key}
                >
                  {withMemberCard(
                    attribs?.className,
                    cleanLink,
                    <Link
                      {...commonProps}
                      style={{
                        ...attribs.style,
                        color: linkColor
                      }}
                      to={cleanLink}
                      key={key}
                    >
                      {children?.length
                        ? children.map((child: any) => {
                            return unescapeEqualSignAndDash(child);
                          })
                        : 'Link'}
                    </Link>
                  )}
                </ErrorBoundary>
              );
            } else {
              let cleanHref = getPdfAttachmentName(href) ? href : decodeURIComponent(href);
              cleanHref = cleanHref.replace(/]t|]s|]h|]b/g, '');
              return (
                <ErrorBoundary
                  componentPath={`${componentPath}/convertToJSX/a`}
                  key={key}
                >
                  <PdfAttachmentLink
                    {...commonProps}
                    href={cleanHref}
                    style={{
                      ...attribs.style,
                      color: linkColor
                    }}
                    target="_blank"
                    rel="noopener noreferrer"
                    key={key}
                  >
                    {children?.length
                      ? children.map((child: any) =>
                          unescapeEqualSignAndDash(child)
                        )
                      : 'Link'}
                  </PdfAttachmentLink>
                </ErrorBoundary>
              );
            }
          }
          case 'code': {
            const className = node.attribs?.class || '';
            const language = className.replace('language-', '');

            const codeContent =
              node.children
                ?.map((child: { data: any }) => child.data || '')
                .join('')
                .trimEnd() || '';

            const code = unescapeHtml(codeContent);

            const isInlineCode = node.parent && node.parent.name !== 'pre';

            if (isInlineCode) {
              return (
                <code {...commonProps} key={key}>
                  {code}
                </code>
              );
            } else {
              return language ? (
                <LazyCodeBlockWrapper
                  language={language}
                  value={code}
                  key={key}
                  stickyTopGap={contentType === 'chat' ? '6rem' : 0}
                />
              ) : (
                <code {...commonProps} key={key}>
                  {code}
                </code>
              );
            }
          }

          case 'em': {
            return (
              <ErrorBoundary
                componentPath={`${componentPath}/convertToJSX/em`}
                key={key}
              >
                {isAIMessage ? (
                  <em {...commonProps} key={key}>
                    {children}
                  </em>
                ) : (
                  <strong {...commonProps} key={key}>
                    {children}
                  </strong>
                )}
              </ErrorBoundary>
            );
          }
          case 'img': {
            if (isInvisible) return null;
            return (
              <ErrorBoundary
                componentPath={`${componentPath}/convertToJSX/img`}
                key={key}
              >
                <EmbeddedComponent
                  {...commonProps}
                  isProfileComponent={isProfileComponent}
                  showProfileApps={showProfileApps}
                  isPreview={isPreview}
                  disableImageModal={disableImageModal}
                  contentId={contentId}
                  contentType={contentType}
                  embedPreviewMode={embedPreviewMode}
                  subjectPreviewVariant={subjectPreviewVariant}
                  onlyTwinkleImages={isAIMessage || onlyTwinkleImages}
                  src={unescapeEqualSignAndDash(commonProps?.src || '')}
                  alt={unescapeEqualSignAndDash(commonProps?.alt || '')}
                  theme={theme}
                  key={key}
                />
              </ErrorBoundary>
            );
          }
          case 'input':
            if (attribs.type === 'checkbox') {
              return (
                <ErrorBoundary
                  componentPath={`${componentPath}/convertToJSX/input`}
                  key={key}
                >
                  <input
                    {...attribs}
                    checked={Object.keys(attribs).includes('checked')}
                    key={key}
                    onChange={() => null}
                    disabled={false}
                  />
                </ErrorBoundary>
              );
            }
            break;
          case 'li': {
            return (
              <ErrorBoundary
                componentPath={`${componentPath}/convertToJSX/li`}
                key={key}
              >
                <li
                  {...commonProps}
                  className={css`
                    ::marker {
                      color: ${markerColor} !important;
                    }
                  `}
                  key={key}
                >
                  {children}
                </li>
              </ErrorBoundary>
            );
          }
          case 'p': {
            const { style, ...restProps } = commonProps;
            const parentTagName = getParentTagName(node);
            const isWithinList = parentTagName === 'li';
            const sharedStyle = {
              width: '100%',
              marginInlineStart: '0px',
              marginInlineEnd: '0px'
            };
            const baseChildNodes = node.children || [];
            const childNodes = isWithinList
              ? stripLeadingBreakNodes(baseChildNodes)
              : baseChildNodes;
            const breakIndex =
              parentTagName === 'li'
                ? childNodes.findIndex(
                    (child: any) => child?.type === 'tag' && child.name === 'br'
                  )
                : -1;
            const shouldSplit =
              isWithinList &&
              breakIndex > -1 &&
              hasMeaningfulContent(childNodes.slice(0, breakIndex)) &&
              hasMeaningfulContent(childNodes.slice(breakIndex + 1));
            const labelSplit = !isWithinList
              ? splitLabelAndContent(childNodes)
              : null;

            const renderSegment = (
              nodes: any[],
              keySuffix: string,
              pathSuffix: string
            ) => {
              const normalizedNodes =
                (isWithinList ? stripLeadingBreakNodes(nodes) : nodes) || [];
              if (!normalizedNodes.length) {
                return null;
              }
              const hasMediaOrBlockChild = containsDescendantTagNames(
                { children: normalizedNodes },
                ['img', 'table', 'pre', 'div', 'iframe']
              );
              const isLabelParagraph =
                !isWithinList && isSectionLabelParagraph(normalizedNodes);
              const paragraphClassName = isLabelParagraph
                ? SECTION_LABEL_CLASS
                : undefined;
              const existingClassName =
                typeof restProps.className === 'string'
                  ? restProps.className
                  : undefined;
              const combinedClassName = paragraphClassName
                ? [existingClassName, paragraphClassName]
                    .filter(Boolean)
                    .join(' ')
                : existingClassName;
              if (!hasMediaOrBlockChild) {
                return (
                  <ErrorBoundary
                    componentPath={`${componentPath}/convertToJSX/p${pathSuffix}`}
                    key={`${key}-${keySuffix}`}
                  >
                    <p
                      {...restProps}
                      style={{
                        ...sharedStyle,
                        ...style
                      }}
                      className={combinedClassName}
                      key={`${key}-${keySuffix}`}
                    >
                      {convertToJSX(normalizedNodes)}
                    </p>
                  </ErrorBoundary>
                );
              }
              return (
                <ErrorBoundary
                  componentPath={`${componentPath}/convertToJSX/p/Block${pathSuffix}`}
                  key={`${key}-${keySuffix}`}
                >
                  <div
                    {...restProps}
                    style={{
                      ...sharedStyle,
                      display: 'block',
                      ...style
                    }}
                    key={`${key}-${keySuffix}`}
                  >
                    {convertToJSX(normalizedNodes)}
                  </div>
                </ErrorBoundary>
              );
            };

            const renderWithLabelSplit = (
              nodes: any[],
              keySuffix: string,
              pathSuffix: string
            ) => {
              if (!nodes?.length) {
                return null;
              }
              if (!isWithinList) {
                const splitResult = splitLabelAndContent(nodes);
                if (splitResult) {
                  return (
                    <Fragment key={`${key}-segment-${keySuffix}`}>
                      {renderSegment(
                        splitResult.labelNodes,
                        `${keySuffix}-label`,
                        `${pathSuffix}/Label`
                      )}
                      {renderSegment(
                        splitResult.contentNodes,
                        `${keySuffix}-body`,
                        `${pathSuffix}/Body`
                      )}
                    </Fragment>
                  );
                }
              }
              return renderSegment(nodes, keySuffix, pathSuffix);
            };

            if (!isWithinList) {
              const segments = splitNodesByDoubleBreaks(childNodes);
              if (segments.length > 1) {
                return (
                  <Fragment key={`${key}-segments`}>
                    {segments.map((segmentNodes, segmentIndex) =>
                      renderWithLabelSplit(
                        segmentNodes,
                        `segment-${segmentIndex}`,
                        `/Segment`
                      )
                    )}
                  </Fragment>
                );
              }
            }

            if (shouldSplit) {
              const leadingChildren = childNodes.slice(0, breakIndex);
              const trailingChildren = childNodes.slice(breakIndex + 1);
              return (
                <Fragment key={`${key}-split`}>
                  {renderSegment(leadingChildren, 'lead', '/Lead')}
                  {renderSegment(trailingChildren, 'body', '/Body')}
                </Fragment>
              );
            }

            if (labelSplit) {
              return (
                <Fragment key={`${key}-label-split`}>
                  {renderSegment(labelSplit.labelNodes, 'label', '/Label')}
                  {renderSegment(labelSplit.contentNodes, 'body', '/Body')}
                </Fragment>
              );
            }

            return renderWithLabelSplit(childNodes, 'single', '');
          }
          case 'strong': {
            return (
              <ErrorBoundary
                componentPath={`${componentPath}/convertToJSX/strong`}
                key={key}
              >
                {isAIMessage ? (
                  <strong {...commonProps} key={key}>
                    {children}
                  </strong>
                ) : (
                  <em {...commonProps} key={key}>
                    {children}
                  </em>
                )}
              </ErrorBoundary>
            );
          }
          case 'hr': {
            return (
              <ErrorBoundary
                componentPath={`${componentPath}/convertToJSX/hr`}
                key={key}
              >
                <hr
                  {...commonProps}
                  className={css`
                    margin-top: 1.25em;
                    margin-bottom: 1.25em;
                  `}
                />
              </ErrorBoundary>
            );
          }
          case 'table':
            return (
              <ErrorBoundary
                componentPath={`${componentPath}/convertToJSX/table`}
                key={key}
              >
                <MarkdownTable>{children}</MarkdownTable>
              </ErrorBoundary>
            );
          default: {
            const params = [TagName, { ...commonProps, key }];
            if (Array.isArray(children) && children.length > 0) {
              params.push(children);
            }
            return React.createElement(...(params as [string, object, any[]]));
          }
        }
      }
    });
  }
}

export default React.memo(Markdown);
