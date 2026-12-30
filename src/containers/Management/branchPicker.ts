import { loadGoogleIdentityScript } from '~/components/GoogleAuthButton';

export interface Config {
  address: string;
  email?: string;
  clientId?: string;
  apiKey?: string;
  project?: string;
  template?: string;
}
const google = () => (window as any).google;
let scripts: Promise<void> | undefined;
export function prepare() {
  return (scripts ??= Promise.all([
    loadGoogleIdentityScript(),
    new Promise<void>((resolve, reject) => {
      const load = () => (window as any).gapi.load('picker', { callback: resolve, onerror: reject });
      if (google()?.picker) return resolve();
      if ((window as any).gapi) return load();
      const tag = document.createElement('script');
      tag.src = 'https://apis.google.com/js/api.js';
      tag.onload = load;
      tag.onerror = reject;
      document.head.appendChild(tag);
    })
  ]).then(() => {
    if (!google()?.accounts?.oauth2 || !google()?.picker) throw Error();
  }));
}

export function choose(config: Config, finish: (id?: string, fallback?: boolean) => void) {
  const oauth = google().accounts.oauth2;
  oauth
    .initTokenClient({
      client_id: config.clientId,
      scope: 'https://www.googleapis.com/auth/drive.file',
      include_granted_scopes: false,
      login_hint: config.email || undefined,
      error_callback: () => finish(),
      callback: (result: any) => {
        const token = result.access_token;
        if (!token) return finish();
        let ended = false;
        function end(id?: string, fallback?: boolean) {
          // the token is only here and ends by itself within the hour. Revoking it
          // would also undo their Google sign-in to Twinkle
          finish(id, fallback);
        }
        try {
          const p = google().picker;
          const view = new p.DocsView(p.ViewId.SPREADSHEETS)
            .setMimeTypes('application/vnd.google-apps.spreadsheet')
            .setIncludeFolders(false);
          const picker = new p.PickerBuilder()
            .setAppId(config.project)
            .setDeveloperKey(config.apiKey)
            .setOAuthToken(token)
            .setLocale(navigator.language.startsWith('ko') ? 'ko' : 'en')
            .enableFeature(p.Feature.SUPPORT_DRIVES)
            .addView(view)
            .setCallback(async (event: any) => {
              if (ended || ![p.Action.CANCEL, p.Action.PICKED].includes(event.action)) return;
              ended = true;
              if (event.action === p.Action.CANCEL) return end();
              const id = event.docs?.[0]?.id;
              if (!/^[\w-]{1,128}$/.test(id || '')) return end();
              try {
                const r = await fetch(
                  'https://www.googleapis.com/drive/v3/files/' +
                    id +
                    '/permissions?sendNotificationEmail=false&supportsAllDrives=true',
                  {
                    method: 'POST',
                    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ role: 'reader', type: 'user', emailAddress: config.address }),
                    signal: AbortSignal.timeout(15000)
                  }
                );
                end(id, !r.ok);
              } catch {
                end(id, true);
              }
            })
            .build();
          picker.setVisible(true);
        } catch {
          end(undefined, true);
        }
      }
    })
    .requestAccessToken();
}
