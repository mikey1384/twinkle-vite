import React, { useEffect, useRef, useState } from 'react';
import Button from '~/components/Button';
import { choose, prepare, type Config } from './branchPicker';

export type Translate = (ko: string, en: string) => string;
export type Run = (op: string, extra?: Record<string, unknown>) => Promise<any>;
interface Preview {
  headers: string[];
  gid: number;
  tabs: number[];
  detailKind: string;
  nameColumn: number;
  detailColumn: number;
  count: number;
  proof: string;
  missing: string;
  sample: { name: string; detail: string }[];
}
export function explain(code: string, t: Translate, address = '') {
  const messages: Record<string, string> = {
    public: t(
      '링크가 공개되어 있습니다. 공유 범위를 제한한 후 다시 확인해 주십시오.',
      'Please restrict link access before we read the list.'
    ),
    link: t('구글 시트 링크를 붙여 넣어 주십시오.', 'Please paste a Google Sheets link.'),
    notShared: t(address + '에 뷰어 권한으로 공유해 주십시오.', 'Please share the list with ' + address + ' as a Viewer.'),
    empty: t('명단이 비어 있습니다. 학생을 추가해 주십시오.', 'The list looks empty. Please add students.'),
    notFound: t(
      '명단을 찾을 수 없습니다. 파일과 탭을 확인해 주십시오.',
      'We can’t find the list. Please check the file and tab.'
    ),
    columns: t('명단의 모양이 조금 바뀐 것 같습니다. 다시 한 번 골라 주시겠습니까?', 'Your list looks a little different now. Could you pick it once more?'),
    drop: t('명단이 많이 짧아졌습니다. 이대로 확인해도 됩니까?', 'The list is much shorter. Should we use it as it is?'),
    minute: t('방금 읽었습니다. 1분 뒤에 다시 읽을 수 있습니다.', 'We just read it. You can read it again in a minute.'),
    convert: t('구글 시트 형식으로 저장해 주십시오.', 'Please save the file as a Google Sheet.'),
    branchOnly: t('트윈클 질문에 답하지 않은 학생은 지점에서만 확인할 수 있습니다.', 'Only the branch can say yes to someone who didn’t answer the Twinkle question.'),
    changed: t('내용이 바뀌었습니다. 다시 확인해 주십시오.', 'Something changed. Please check again.')
  };
  return (
    messages[code] ||
    t('지금은 확인할 수 없습니다. 잠시 후 다시 시도해 주십시오.', 'We couldn’t check just now. Please try again shortly.')
  );
}
export default function BranchSheet({
  t,
  google,
  run,
  count,
  manual
}: {
  t: Translate;
  google: Config;
  run: Run;
  count: number;
  manual: () => void;
}) {
  const [ready, setReady] = useState(false),
    [fallback, setFallback] = useState(false),
    [paste, setPaste] = useState(false);
  const [link, setLink] = useState(''),
    [preview, setPreview] = useState<Preview>(),
    [edit, setEdit] = useState(false);
  const file = useRef<Record<string, string>>({});
  useEffect(() => {
    if (!google?.clientId || !google.apiKey || !google.project) {
      setFallback(true);
      return;
    }
    const timer = setTimeout(() => setFallback(true), 10000);
    prepare().then(
      () => {
        clearTimeout(timer);
        setReady(true);
      },
      () => setFallback(true)
    );
    return () => clearTimeout(timer);
  }, [google?.clientId, google?.apiKey, google?.project]);
  async function inspect(extra = {}) {
    const result = await run('preview', { ...file.current, ...extra });
    if (result?.preview) setPreview(result.preview);
    else if (result?.problem === 'notShared') setFallback(true);
  }
  function pick() {
    try {
      choose(
        google,
        (fileId, refused) => {
          if (!fileId || refused) {
            setFallback(true);
            return;
          }
          file.current = { fileId };
          setPaste(false);
          void inspect();
        },
        t('ko', 'en')
      );
    } catch {
      setFallback(true);
    }
  }
  if (!preview)
    return (
      <>
        <h2 tabIndex={-1}>{t('학생 확인, 이제 저희가 하겠습니다', 'We’ll check the students for you now')}</h2>
        <div className="flow">
          <span>
            <i>📋</i>
            {t('쓰고 계신 명단', 'The list you already use')}
          </span>
          →
          <span>
            <i>✨</i>
            {t('트윈클닷컴이 확인', 'Twinkle checks')}
          </span>
          →
          <span>
            <i>💬</i>
            {t('애매할 때만 여쭙기', 'We ask only when unsure')}
          </span>
        </div>
        {!paste && (ready || !fallback) && (
          <Button disabled={!ready} stretch onClick={pick}>
            {t('구글 시트에서 명단 고르기', 'Pick your list from Google Sheets')}
          </Button>
        )}
        <p className="small">
          {t(
            '고르신 파일 하나만 봅니다. 명단은 절대 바꾸지 않습니다.',
            'We see only the file you pick, and never change it.'
          )}
        </p>
        {fallback && !paste && (
          <Button className="quiet" variant="ghost" onClick={() => setPaste(true)}>
            {t('링크로 연결하기', 'Use a link instead')}
          </Button>
        )}
        {paste && (
          <>
            <input
              aria-label={t('구글 시트 링크', 'Google Sheets link')}
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
            <Button
              stretch
              disabled={!link.trim()}
              onClick={() => {
                file.current = { link };
                void inspect();
              }}
            >
              {t('명단 확인하기', 'Check the list')}
            </Button>
            {ready && (
              <Button className="quiet" variant="ghost" onClick={() => setPaste(false)}>
                {t('돌아가기', 'Back')}
              </Button>
            )}
          </>
        )}
        {!!count && (
          <Button className="quiet" variant="ghost" stretch onClick={manual}>
            {t('이번에는 직접 확인하기 (' + count + '명)', 'Check them myself this time (' + count + ')')}
          </Button>
        )}
      </>
    );
  const { headers, gid, tabs, detailKind, nameColumn, detailColumn, sample, proof, missing } = preview;
  const columns = { gid, nameColumn, detailColumn, detailKind };
  function change(extra: Record<string, unknown>) {
    const next = { ...columns, ...extra };
    void inspect(Object.fromEntries(Object.entries(next).filter(([, v]) => Number(v) >= 0 || typeof v === 'string')));
  }
  const name = t('이름', 'Name'),
    year = t('출생연도', 'Birth year'),
    phone = t('전화번호 끝 네 자리', 'Last four phone digits');
  return (
    <>
      <h2 tabIndex={-1}>{t('이 명단이 맞습니까?', 'Is this the right list?')}</h2>
      {tabs.length > 1 && (
        <select aria-label={t('탭', 'Tab')} value={gid} onChange={(e) => inspect({ gid: Number(e.target.value) })}>
          {tabs.map((v, i) => (
            <option key={v} value={v}>
              {t('탭 ', 'Tab ')}
              {i + 1}
            </option>
          ))}
        </select>
      )}
      {!sample.length && !missing && <p>{explain('empty', t)}</p>}
      {!missing && !!sample.length && (
        <>
          <table>
            <thead>
              <tr>
                <th>{name}</th>
                <th>{detailKind === 'birth' ? year : phone}</th>
              </tr>
            </thead>
            <tbody>
              {sample.map((r, i) => (
                <tr key={i}>
                  <td>{r.name}</td>
                  <td>{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{t('이렇게 ' + preview.count + '명이 보입니다.', 'We see ' + preview.count + ' students like this.')}</p>
          <Button stretch onClick={() => run('connect', { ...file.current, ...columns, proof })}>
            {t('네, 맞습니다', 'Yes, that’s it')}
          </Button>
        </>
      )}
      <Button
        stretch
        className="alt"
        variant="soft"
        onClick={() => {
          setPreview(undefined);
          setEdit(false);
        }}
      >
        {t('다른 명단 고르기', 'Pick another list')}
      </Button>
      <Button stretch className="quiet" variant="ghost" onClick={() => setEdit(!edit)}>
        {t('이름이나 연도가 다르게 보이나요?', 'Do the names or years look wrong?')}
      </Button>
      {(edit || missing) && (
        <>
          <select
            aria-label={t('확인 항목', 'Check by')}
            value={detailKind}
            onChange={(e) => change({ detailKind: e.target.value })}
          >
            <option value="birth">{year}</option>
            <option value="phone">{phone}</option>
          </select>
          {(['nameColumn', 'detailColumn'] as const).map((k) => (
            <label key={k} className="stack">
              {k === 'nameColumn' ? name : detailKind === 'birth' ? year : phone}
              <select value={columns[k]} onChange={(e) => change({ [k]: Number(e.target.value) })}>
                <option disabled value={-1}>
                  {t('열 선택', 'Choose column')}
                </option>
                {headers.map((h, i) => (
                  <option key={i} value={i}>
                    {i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : ''}
                    {String.fromCharCode(65 + (i % 26))} {h}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </>
      )}
    </>
  );
}
