import React, { useEffect, useMemo, useState } from 'react';
import Icon from '~/components/Icon';
import {
  ArtifactWorkspaceShell,
  SourceCodeView,
  SourceDiffView,
  type ArtifactWorkspaceTabId
} from '~/components/ArtifactWorkspace';
import type { ActiveLabContext, ConceptLabData } from '~/helpers/conceptLab';
import ArtifactConversation from './ArtifactConversation';
import {
  buildConceptLabWorkspaceTabs,
  formatConceptLabFilename
} from './workspaceHelpers';

export { buildConceptLabWorkspaceTabs, formatConceptLabFilename };

export interface ConceptLabModalProps {
  children: React.ReactNode;
  lab: ConceptLabData;
  html?: string | null;
  previousHtml?: string | null;
  expanded: boolean;
  onToggle: (open: boolean) => void;
  assistant: 'Zero' | 'Ciel';
  channelId: number;
  topicId: number;
  context: ActiveLabContext;
  onAsk: () => void;
  attached: boolean;
  onRemix: () => void;
  remixing: boolean;
  onRefresh: () => void;
  error: string;
  onRevision: (next: ConceptLabData) => void;
  onBack?: () => void;
  onForward?: () => void;
  loadingVersion: boolean;
}

export default function ConceptLabModal({
  children,
  lab,
  html,
  previousHtml,
  expanded,
  onToggle,
  assistant,
  channelId,
  topicId,
  context,
  onAsk,
  attached,
  onRemix,
  remixing,
  onRefresh,
  error,
  onRevision,
  onBack,
  onForward,
  loadingVersion
}: ConceptLabModalProps) {
  const [activeTab, setActiveTab] =
    useState<ArtifactWorkspaceTabId>('preview');

  const tabs = useMemo(
    () => buildConceptLabWorkspaceTabs({ html, previousHtml }),
    [html, previousHtml]
  );

  useEffect(() => {
    if (!expanded) {
      setActiveTab('preview');
      return;
    }
    if (activeTab === 'changes' && !previousHtml) {
      setActiveTab('preview');
    } else if (activeTab === 'code' && !html) {
      setActiveTab('preview');
    }
  }, [expanded, activeTab, html, previousHtml]);

  const filePath = useMemo(
    () => formatConceptLabFilename(lab.title),
    [lab.title]
  );

  const canStepVersions = Boolean(onBack || onForward);
  const effectiveTab: ArtifactWorkspaceTabId = expanded ? activeTab : 'preview';

  function renderRemixButton() {
    return (
      <button
        type="button"
        aria-label="Continue in Lumine"
        disabled={remixing}
        onClick={onRemix}
      >
        <Icon icon="code-branch" />
        <span>{remixing ? 'Opening…' : 'Continue in Lumine'}</span>
      </button>
    );
  }

  return (
    <ArtifactWorkspaceShell
      mode="inline-expandable"
      title={lab.title}
      expanded={expanded}
      onExpandedChange={onToggle}
      versionNav={
        canStepVersions
          ? {
              onPrev: onBack,
              onNext: onForward,
              prevDisabled: !onBack || loadingVersion,
              nextDisabled: !onForward || loadingVersion,
              prevLabel: 'Previous version',
              nextLabel: 'Next version'
            }
          : undefined
      }
      onReload={onRefresh}
      reloadLabel="Reload preview"
      tabs={tabs}
      activeTabId={effectiveTab}
      onTabChange={setActiveTab}
      enableFullscreen
      overflowActions={renderRemixButton()}
      onClose={() => onToggle(false)}
      closeLabel="Close workspace"
      error={error || undefined}
      conversationSlot={
        channelId > 0
          ? ({ narrow, visible, closeSheet }) => (
              <ArtifactConversation
                assistant={assistant}
                channelId={channelId}
                topicId={topicId}
                context={context}
                onRevision={(next) => {
                  onRevision(next);
                  closeSheet();
                }}
                onHide={narrow ? closeSheet : undefined}
                visible={visible}
              />
            )
          : undefined
      }
      mobileChatTriggerLabel={
        attached ? 'Attached' : `Ask ${assistant} about this`
      }
      mobileChatTriggerIcon={attached ? 'check' : 'comment'}
      onMobileChatTriggerClick={
        channelId > 0
          ? undefined
          : () => {
              if (expanded) onToggle(false);
              onAsk();
            }
      }
      inlineFooterSlot={
        <>
          <button type="button" onClick={onAsk}>
            <Icon icon={attached ? 'check' : 'comment'} />
            <span>{attached ? 'Attached' : 'Ask about this'}</span>
          </button>
          {renderRemixButton()}
        </>
      }
      stageSlot={({ expanded: isExpanded }) => (
        <>
          <div
            style={{
              display: effectiveTab === 'preview' ? 'block' : 'none',
              height: isExpanded ? '100%' : undefined
            }}
          >
            {children}
          </div>
          {isExpanded && effectiveTab === 'code' && html ? (
            <SourceCodeView
              code={html}
              filePath={filePath}
              language="markup"
            />
          ) : null}
          {isExpanded &&
          effectiveTab === 'changes' &&
          html &&
          previousHtml ? (
            <SourceDiffView
              previousCode={previousHtml}
              currentCode={html}
              filePath={filePath}
              language="markup"
              previousLabel="Previous version"
              currentLabel="Current version"
            />
          ) : null}
        </>
      )}
    />
  );
}
