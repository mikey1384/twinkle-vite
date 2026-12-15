import React from 'react';
import { User } from '~/types';

export default function VideoDetails({
  title,
  uploader
}: {
  title: string;
  uploader: User;
}) {
  return (
    <div className="title">
      <p>{title}</p>
      <small className="video-author">
        Uploaded by {uploader.username}
      </small>
    </div>
  );
}
