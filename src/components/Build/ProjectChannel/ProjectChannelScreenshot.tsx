import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';

export default function ProjectChannelScreenshot({
  buildId,
  messageId,
  artifactVersionId
}: {
  buildId: number;
  messageId: number;
  artifactVersionId: number;
}) {
  const load = useAppContext((v) => v.requestHelpers.loadProjectChannelScreenshot);
  const [url, setUrl] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = '';
    load({ buildId, messageId, artifactVersionId, signal: controller.signal })
      .then((blob: Blob | null) => {
        if (blob && !controller.signal.aborted) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
        }
      })
      // An expired or superseded image never blocks the playable preview.
      .catch(() => {});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [load, buildId, messageId, artifactVersionId]);
  return url ? (
    <img
      src={url}
      alt="Screenshot of the saved draft"
      onError={() => setUrl('')}
      style={{ width: '100%', maxWidth: '56rem', borderRadius: '1rem' }}
    />
  ) : null;
}
