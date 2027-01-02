import React, { useEffect, useState } from 'react';
import BothLanguages from '~/components/BothLanguages';
import Loading from '~/components/Loading';
import PasswordForm from './PasswordForm';
import { useParams } from 'react-router-dom';
import { useAppContext } from '~/contexts';

export default function Content() {
  const { token = '' } = useParams();
  const resetToken = token.replace(/\+/g, '.');
  const verifyEmail = useAppContext((v) => v.requestHelpers.verifyEmail);
  const [loaded, setLoaded] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [username, setUsername] = useState('');
  const [expired, setExpired] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    init();
    async function init() {
      try {
        const { userId, username: name, errorMsg } = await verifyEmail({
          token: resetToken,
          forPasswordReset: true
        });
        setLoaded(true);
        setAuthorized(Boolean(userId && name));
        setUsername(name || '');
        if (errorMsg) {
          setErrorMessage(errorMsg);
        }
      } catch (error: any) {
        setLoaded(true);
        setExpired(error.response?.status === 401);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      style={{
        fontSize: '2.5rem',
        fontWeight: 'bold',
        display: 'flex',
        justifyContent: 'center',
        marginTop: '10rem'
      }}
    >
      {loaded ? (
        <div style={{ textAlign: 'center' }}>
          {authorized ? (
            <PasswordForm resetToken={resetToken} username={username} />
          ) : expired ? (
            <BothLanguages
              en="This link has expired. Please ask for a new one from the log in page."
              ko="링크가 만료되었어요. 로그인 화면에서 다시 요청해 주세요."
            />
          ) : errorMessage ? (
            <BothLanguages
              en="This link doesn’t work any more. Please ask for a new one from the log in page."
              ko="이 링크는 더 이상 쓸 수 없어요. 로그인 화면에서 다시 요청해 주세요."
            />
          ) : (
            <BothLanguages
              en="Something went wrong. Please open the link again."
              ko="문제가 생겼어요. 링크를 다시 열어 주세요."
            />
          )}
        </div>
      ) : (
        <Loading />
      )}
    </div>
  );
}
