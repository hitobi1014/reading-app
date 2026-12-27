import { useSyncExternalStore } from 'react';

/** 인터넷이 없을 때 남긴 기록. 연결되면 남긴 순서대로 서버에 보낸다 */
export type PendingItem = {
  /** 새로 만드는 기록이면 서버에도 같은 번호로 저장된다 */
  id: string;
  userId: string | null;
  method: string;
  url: string;
  body?: Record<string, unknown>;
  /** 못 올렸을 때 무엇인지 알려 줄 이름 */
  label: string;
  /** 보내기 전에 화면에만 보여 줄 값 */
  preview?: object;
  createdAt: string;
  /** 서버가 받지 않은 기록이면 응답 코드 */
  error?: number;
};

const KEY = 'pending';

/** 기기에 저장한 뒤 알림에 덧붙이는 말 */
export const PENDING_TEXT = '연결되면 올릴게요.';

const processRead = (): PendingItem[] => JSON.parse(localStorage.getItem(KEY) ?? '[]');

const processWrite = (items: PendingItem[]) => {
  localStorage.setItem(KEY, JSON.stringify(items));
  // storage 이벤트는 다른 탭에만 오므로 이 탭에는 직접 알린다
  dispatchEvent(new Event('storage'));
};

/** 지금 로그인한 사람의 기록만 본다. 로그아웃해도 지우지 않고 다시 로그인하면 보낸다 */
export const processPending = () => {
  const userId = localStorage.getItem('userId');
  return processRead().filter((item) => item.userId === userId);
};

/** 계정을 삭제한 사람의 못 보낸 기록을 기기에서 지운다 */
export const processClearPending = () => {
  const userId = localStorage.getItem('userId');
  processWrite(processRead().filter((item) => item.userId !== userId));
};

const processSubscribe = (onChange: () => void) => {
  addEventListener('storage', onChange);
  return () => removeEventListener('storage', onChange);
};

export const usePending = () => {
  useSyncExternalStore(processSubscribe, () => localStorage.getItem(KEY));
  return processPending();
};

const processFetch = (method: string, url: string, body?: object) =>
  fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);

let flushing: Promise<void> | null = null;

const processSendAll = async () => {
  for (let item = processPending().find(({ error }) => !error); item; item = processPending().find(({ error }) => !error)) {
    const { id, method, url, body } = item;
    const response = await processFetch(method, url, body);
    // 연결이나 로그인, 서버의 문제면 기록은 그대로 두고 다음에 다시 보낸다
    if (!response || response.status >= 500 || [401, 403, 408, 429].includes(response.status)) return;
    const isSent = response.ok || (method === 'DELETE' && response.status === 404);
    processWrite(
      processRead().flatMap((saved) => (saved.id !== id ? saved : isSent ? [] : { ...saved, error: response.status })),
    );
  }
};

/** 못 보낸 기록을 보낸다. 이미 보내는 중이면 그것이 끝나기를 기다린다 */
export const processFlush = () => (flushing ??= processSendAll().finally(() => (flushing = null)));

/** 서버가 받지 않았던 기록까지 모두 다시 보낸다. 연결이 안 돼 남은 것이 있으면 false */
export const processRetry = async () => {
  const ids = processPending().map(({ id }) => id);
  processWrite(processRead().map((item) => (ids.includes(item.id) ? { ...item, error: undefined } : item)));
  await processFlush();
  return processPending().every(({ error }) => error);
};

/** 서버에 요청한다. 못 보낸 기록이 있으면 순서가 바뀌지 않게 먼저 보낸다. 연결이 안 되면 null */
export const processRequest = async (method: string, url: string, body?: object) => {
  await processFlush();
  return processFetch(method, url, body);
};

// crypto.randomUUID는 휴대폰에서 http://192.168…로 열면 쓸 수 없다
const processNewId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
};

/** 기록을 보내고, 연결이 안 되면 기기에 저장한 뒤 202로 답한다. 기기에도 저장하지 못하면 null */
export const processSend = async (
  method: string,
  url: string,
  { body, label, preview }: Pick<PendingItem, 'body' | 'label' | 'preview'>,
) => {
  const id = processNewId();
  const createdAt = new Date().toISOString();
  // 저장됐는데 응답만 못 받았을 때 다시 보내도 하나만 남도록 처음부터 번호를 붙인다
  const sent = method === 'POST' ? { ...body, id } : body;
  await processFlush();
  if (!processPending().some(({ error }) => !error)) {
    const response = await processFetch(method, url, sent);
    if (response) return response;
  }

  const items = processRead();
  // 같은 날의 습관을 여러 번 눌렀으면 마지막 것만 보낸다. 지웠다가 다시 쓴 것은 둘 다 보내야 전에 쓴 메모가 남지 않는다
  const isReplaced = (item: PendingItem) =>
    item.url === url && item.method !== 'POST' && (item.method === method || method === 'DELETE');
  const before = items.findLast(isReplaced)?.body;
  const item: PendingItem = {
    id,
    userId: localStorage.getItem('userId'),
    method,
    url,
    // 값이 undefined인 칸은 앞에 쓴 값을 그대로 둔다
    body: sent && { ...before, ...JSON.parse(JSON.stringify(sent)) },
    label,
    preview,
    createdAt,
  };
  try {
    processWrite([...items.filter((saved) => !isReplaced(saved)), item]);
  } catch {
    return null;
  }
  return new Response(JSON.stringify({ ...sent, id }), { status: 202 });
};

/** 아직 보내지 않은 기록을 지운다. 이미 보냈거나 없으면 false */
export const processCancel = (id: string) => {
  const items = processRead();
  if (!items.some((item) => item.id === id)) return false;
  // 오프라인에서 추가한 할 일을 체크까지 했으면 체크도 함께 지운다
  processWrite(items.filter((item) => item.id !== id && !item.url.includes(id)));
  return true;
};
