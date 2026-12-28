import React from 'react';

export default function VideoDetails({
  title,
  uploaderName
}: {
  title: string;
  uploaderName: React.ReactNode;
}) {
  return (
    <div className="title">
      <p>{title}</p>
      <small className="video-author">
        Uploaded by {uploaderName}
      </small>
    </div>
  );
}
