import React from 'react';
import { Route, Routes } from 'react-router-dom';
import Router from './Router';

export default function Chat({
  chatOff,
  onFileUpload
}: {
  chatOff?: boolean;
  onFileUpload: (v: any) => void;
}) {
  return (
    <Routes>
      <Route
        path="/:currentPathId/*"
        element={<Router chatOff={chatOff} onFileUpload={onFileUpload} />}
      />
      <Route path="/*" element={<Router chatOff={chatOff} onFileUpload={onFileUpload} />} />
    </Routes>
  );
}
