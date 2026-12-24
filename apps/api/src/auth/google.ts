import { createHash } from 'node:crypto';

export type OAuthAttempt = { state: string; nonce: string; codeVerifier: string };

const processRedirectUri = () => `${process.env.APP_URL}/api/auth/google/callback`;

export const processGoogleLoginUrl = ({ state, nonce, codeVerifier }: OAuthAttempt) => {
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: processRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  })}`;
};

export const processGoogleProfile = async (code: string, { nonce, codeVerifier }: OAuthAttempt) => {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: processRedirectUri(),
      grant_type: 'authorization_code',
      code_verifier: codeVerifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`구글 토큰 요청 실패 (${response.status}): ${await response.text()}`);
  }

  // 구글 서버에서 HTTPS로 직접 받은 토큰이라 서명 검증은 생략하고 내용만 확인한다
  // https://developers.google.com/identity/openid-connect/openid-connect#obtainuserinfo
  const { id_token: idToken } = (await response.json()) as { id_token: string };
  const claims = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString());
  const isValid =
    ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) &&
    claims.aud === process.env.GOOGLE_CLIENT_ID &&
    claims.exp * 1000 > Date.now() &&
    claims.nonce === nonce &&
    typeof claims.sub === 'string';
  if (!isValid) throw new Error('구글 ID 토큰의 내용이 요청과 다릅니다');

  return {
    sub: claims.sub as string,
    name: claims.name as string | undefined,
    verifiedEmail: claims.email_verified === true ? (claims.email as string) : null,
  };
};
