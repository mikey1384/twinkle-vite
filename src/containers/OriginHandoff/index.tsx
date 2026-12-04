import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { validateHandoffNextPath } from '~/helpers/originHandoff';

// Fallback route for client-side navigations to /auth/handoff. Normal full-page
// handoff arrivals are already redeemed and rewritten to `next` pre-mount in
// src/main.tsx (runOriginHandoffBootstrap) before React renders.
export default function OriginHandoff() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const safeNext = validateHandoffNextPath(params.get('next'));
  return <Navigate to={safeNext} replace />;
}
