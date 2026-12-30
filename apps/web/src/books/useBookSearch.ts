import { type FormEvent, useRef, useState } from 'react';
import { processFocusMissing } from '@/components/FieldError';
import { processBookRequest, type SearchItem } from './book';

/** YES24에서 책을 찾는다. 서재와 공부의 추가 화면이 함께 쓴다 */
export const useBookSearch = () => {
  const [query, setQuery] = useState('');
  /** 필수 칸을 비운 채 검색을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [message, setMessage] = useState('');
  const lastRequest = useRef(0);

  const processSearch = async (type: string) => {
    if (!query.trim()) return;
    // 종류를 빠르게 바꿔도 마지막 검색의 결과만 보여 준다
    const request = ++lastRequest.current;
    setIsSearching(true);
    setMessage('');
    const response = await processBookRequest('GET', `/search?${new URLSearchParams({ q: query.trim(), type })}`);
    const found: SearchItem[] | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
    setItems(found);
    setIsSearching(false);
    if (found) return;
    setMessage(
      response?.status === 503
        ? '아직 책 검색을 쓸 수 없어요. 직접 입력으로 추가해 주세요.'
        : '책을 검색하지 못했어요. 잠시 뒤 다시 검색하거나 직접 입력해 주세요.',
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>, type: string) => {
    event.preventDefault();
    if (!query.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    // 폰의 키보드가 결과를 가리지 않게 닫는다
    (document.activeElement as HTMLElement | null)?.blur();
    void processSearch(type);
  };

  const isQueryMissing = isTried && !query.trim();
  return { query, setQuery, isQueryMissing, isSearching, items, message, processSearch, handleSubmit };
};
