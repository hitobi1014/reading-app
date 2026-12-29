import { useEffect, useState } from 'react';
import { processRequest } from '@/offline';

export type Collection = { id: string; name: string; bookIds: string[] };

export const MAX_NAME_LENGTH = 40;

export const processCollectionRequest = (method: string, path = '', body?: object) =>
  processRequest(method, `/api/collections${path}`, body);

/** 새 컬렉션을 만든다. 만들지 못하면 이유를 준다 */
export const processCreateCollection = async (name: string): Promise<{ id: string } | { error: string }> => {
  const response = await processCollectionRequest('POST', '', { name });
  return response?.ok ? response.json() : { error: processNameMessage(response) };
};

/** 이름을 저장하지 못한 이유 */
export const processNameMessage = (response: Response | null) =>
  response?.status === 409
    ? '같은 이름의 컬렉션이 있어요. 다른 이름으로 써 주세요.'
    : '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.';

export const useCollections = () => {
  const [collections, setCollections] = useState<Collection[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await processCollectionRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setCollections(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, []);

  return { collections, isFailed, processLoad };
};
