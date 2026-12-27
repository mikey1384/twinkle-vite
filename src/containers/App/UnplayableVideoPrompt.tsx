import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { SITE_NAME } from '~/constants/siteBrand';
import { useKeyContext } from '~/contexts';
import { getFileInfoFromFileName, truncateText } from '~/helpers/stringHelpers';
import { setUnplayableVideoPrompt } from '~/helpers/unplayableVideo';

interface Question {
  id: number;
  fileName: string;
  resolve: (share: boolean) => void;
}

let lastId = 0;

// Mounted once in App, for every upload door (helpers/unplayableVideo.ts).
// Files that arrive together, as in a paste, are asked about one by one.
export default function UnplayableVideoPrompt() {
  const { pathname } = useLocation();
  const userId = useKeyContext((v) => v.myState.userId);
  const questionsRef = useRef<Question[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);

  useEffect(() => {
    setUnplayableVideoPrompt(
      (file, signal) =>
        new Promise((resolve) => {
          if (signal.aborted) return resolve(false);
          const next = { id: ++lastId, fileName: file.name, resolve };
          signal.addEventListener('abort', () => settle(next, false), {
            once: true
          });
          questionsRef.current.push(next);
          setQuestion(questionsRef.current[0]);
        })
    );
    return () => setUnplayableVideoPrompt(null);
  }, []);

  // Leaving the page or the account means "never mind".
  useEffect(() => {
    return () => {
      for (const waiting of [...questionsRef.current]) settle(waiting, false);
    };
  }, [pathname, userId]);

  if (!question) return null;
  const { extension } = getFileInfoFromFileName(question.fileName);
  return (
    <ConfirmModal
      key={question.id}
      title={`This video won't play on ${SITE_NAME}`}
      description={`${shorten(question.fileName, extension)} is a kind of video browsers can't play. To let people watch it, save it as an MP4 first, then upload that. You can still share it as it is, but people can only download it.`}
      confirmButtonLabel="Share as a download"
      onHide={() => settle(question, false)}
      onConfirm={() => settle(question, true)}
    />
  );

  function settle(answered: Question, share: boolean) {
    if (!questionsRef.current.includes(answered)) return;
    questionsRef.current = questionsRef.current.filter(
      (waiting) => waiting !== answered
    );
    answered.resolve(share);
    setQuestion(questionsRef.current[0] || null);
  }
}

function shorten(fileName: string, extension: string) {
  return fileName.length > 40
    ? `${truncateText({ text: fileName, limit: 30 })}${extension}`
    : fileName;
}
