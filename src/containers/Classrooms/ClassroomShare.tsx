import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import Button from '~/components/Button';

export function CopyLinkButton({
  url,
  onCopied,
  onError
}: {
  url: string;
  onCopied?: () => void;
  onError: () => void;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  return (
    <Button
      variant="soft"
      color="logoBlue"
      disabled={!url}
      onClick={handleCopy}
    >
      {copied ? 'Copied' : 'Copy link'}
    </Button>
  );

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onCopied?.();
    } catch {
      onError();
    }
  }
}

export function ClassroomPrint({
  children,
  onDone
}: {
  children: React.ReactNode;
  onDone: () => void;
}) {
  useEffect(() => {
    window.addEventListener('afterprint', onDone);
    return () => window.removeEventListener('afterprint', onDone);
  }, [onDone]);

  useEffect(() => {
    window.print();
  }, []);

  return createPortal(
    <div className={`class-code-print ${printClass}`}>
      <style>{PRINT_ONLY_THIS}</style>
      {children}
    </div>,
    document.body
  );
}

// Never include another invitation or the roster on paper.
const PRINT_ONLY_THIS =
  '@media print { body > *:not(.class-code-print) { display: none !important; } }';
const printClass = css`
  display: none;
  @media print {
    display: flex;
    min-height: 90vh;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1.4rem;
    background: #fff;
    color: #000;
    text-align: center;
    h1 {
      margin: 0;
      font-size: 3.4rem;
    }
    h2 {
      margin: 0;
      font-size: 2.4rem;
      font-weight: 500;
    }
    p {
      margin: 0;
      font-size: 1.8rem;
    }
    .code {
      font-family: 'Roboto Mono', ui-monospace, Menlo, monospace;
      font-size: 6rem;
      font-weight: 700;
      letter-spacing: 0.12em;
    }
    .link {
      font-size: 1.6rem;
    }
  }
`;
