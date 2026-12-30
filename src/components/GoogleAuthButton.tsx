import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import { useAppContext } from '~/contexts';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            cancel_on_tap_outside?: boolean;
            context?: 'signin' | 'signup' | 'use';
            ux_mode?: 'popup' | 'redirect';
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
              logo_alignment?: 'left' | 'center';
              locale?: string;
            }
          ) => void;
        };
      };
    };
  }
}

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let gisLoadPromise: Promise<void> | null = null;
let cachedConfigPromise: Promise<string | null> | null = null;
let activeCredentialCallback: ((credential: string) => void) | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is not available'));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (!gisLoadPromise) {
    gisLoadPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        `script[src="${GIS_SCRIPT_SRC}"]`
      );
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener(
          'error',
          () => {
            gisLoadPromise = null;
            reject(new Error('Failed to load Google sign-in script'));
          },
          { once: true }
        );
        return;
      }
      const script = document.createElement('script');
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisLoadPromise = null;
        reject(new Error('Failed to load Google sign-in script'));
      };
      document.head.appendChild(script);
    });
  }
  return gisLoadPromise;
}

export function useGoogleOAuthClientId(): {
  clientId: string | null;
  checked: boolean;
} {
  const envClientId = String(
    import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID || ''
  ).trim();
  const getGoogleAuthConfig = useAppContext(
    (v) => v.requestHelpers.getGoogleAuthConfig
  );
  const [clientId, setClientId] = useState<string | null>(envClientId || null);
  const [checked, setChecked] = useState<boolean>(Boolean(envClientId));

  useEffect(() => {
    if (envClientId) {
      setClientId(envClientId);
      setChecked(true);
      return;
    }
    let cancelled = false;
    const configPromise: Promise<string | null> =
      cachedConfigPromise ||
      (cachedConfigPromise = getGoogleAuthConfig()
        .then((res: any) =>
          res?.enabled && res?.clientId ? String(res.clientId).trim() : null
        )
        .catch(() => {
          cachedConfigPromise = null;
          return null;
        }));
    configPromise.then((resolved: string | null) => {
      if (cancelled) return;
      setClientId(resolved);
      setChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [envClientId, getGoogleAuthConfig]);

  return { clientId, checked };
}

export default function GoogleAuthButton({
  mode = 'signin',
  caption,
  showDivider = true,
  disabled = false,
  lang,
  onCredential,
  onError
}: {
  mode?: 'signin' | 'verify';
  caption?: string;
  showDivider?: boolean;
  disabled?: boolean;
  // Google's own button follows the browser when this is left out
  lang?: 'en' | 'ko';
  onCredential: (idToken: string) => void | Promise<void>;
  onError?: (message: string) => void;
}) {
  const { clientId, checked } = useGoogleOAuthClientId();
  const buttonHostRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [scriptFailed, setScriptFailed] = useState(false);

  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled) return;
        const gsi = window.google?.accounts?.id;
        const host = buttonHostRef.current;
        if (!gsi || !host) {
          setScriptFailed(true);
          return;
        }
        activeCredentialCallback = (credential: string) => {
          void onCredentialRef.current(credential);
        };
        gsi.initialize({
          client_id: clientId,
          context: mode === 'signin' ? 'signin' : 'use',
          ux_mode: 'popup',
          cancel_on_tap_outside: true,
          callback: (response) => {
            if (response?.credential) {
              activeCredentialCallback?.(response.credential);
            } else {
              onErrorRef.current?.(
                lang === 'ko'
                  ? 'Google 로그인을 마치지 못했습니다. Gmail이나 네이버 같은 개인 이메일을 사용해 주세요.'
                  : 'Google sign-in did not complete. If your school blocks Google sign-in, try a personal email (like Gmail or Naver) instead.'
              );
            }
          }
        });
        host.innerHTML = '';
        gsi.renderButton(host, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: mode === 'signin' ? 'continue_with' : 'signin_with',
          // Google draws 200-400px; a small phone's window is under 280
          width: Math.max(
            200,
            Math.min(280, host.parentElement?.clientWidth || 280)
          ),
          logo_alignment: 'left',
          ...(lang ? { locale: lang } : {})
        });
      })
      .catch(() => {
        if (!cancelled) {
          setScriptFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, lang, mode]);

  if (!checked || !clientId) return null;

  return (
    <div
      className={css`
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        margin-top: 1.4rem;
      `}
    >
      {showDivider && (
        <div
          className={css`
            width: 100%;
            max-width: calc(440 * var(--px));
            display: flex;
            align-items: center;
            gap: 1rem;
            margin-bottom: 1.2rem;
            color: var(--tw-muted, #64748b);
            font-size: calc(13 * var(--px));
            font-weight: 600;
            &::before,
            &::after {
              content: '';
              flex: 1;
              height: 1px;
              background: var(--tw-line, #e2e8f0);
            }
          `}
        >
          <span>{lang === 'ko' ? '또는' : 'or'}</span>
        </div>
      )}
      {caption && (
        <p
          className={css`
            margin: 0 0 0.9rem;
            font-size: 1.35rem;
            color: ${Color.darkerGray()};
            text-align: center;
            max-width: 44rem;
            line-height: 1.4;
          `}
        >
          {caption}
        </p>
      )}
      {scriptFailed ? (
        <p
          className={css`
            margin: 0;
            font-size: 1.3rem;
            color: ${Color.darkGray()};
            text-align: center;
            max-width: 44rem;
            line-height: 1.45;
          `}
        >
          {lang === 'ko'
            ? '이 네트워크에서는 Google 로그인을 불러올 수 없습니다. 이메일로 가입해 주세요.'
            : "Google sign-in couldn't load on this network. If your school blocks Google sign-in, use a personal email (like Gmail or Naver) or a parent's email instead."}
        </p>
      ) : (
        <div
          ref={buttonHostRef}
          style={{
            minHeight: '44px',
            display: 'flex',
            justifyContent: 'center',
            opacity: disabled ? 0.55 : 1,
            pointerEvents: disabled ? 'none' : 'auto'
          }}
        />
      )}
    </div>
  );
}
