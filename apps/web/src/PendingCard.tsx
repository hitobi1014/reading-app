import { useRef, useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { Link } from 'react-router';
import { Fold } from './components/Fold';
import { LIST_CLASS } from './components/list';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { type PendingItem, processCancel, processRetry, usePending } from './offline';

const processErrorText = ({ error, url }: PendingItem) => {
  if (error === 404) return '다른 기기에서 삭제한 항목이에요.';
  if (error === 409 && url.startsWith('/api/books/') && url.endsWith('/logs')) return '다른 기록과 읽은 곳이 겹쳐요. 책에서 겹친 기록을 고치고 다시 보내 주세요.';
  return '서버가 받지 못했어요. 지우고 다시 남겨 주세요.';
};

/** 인터넷이 없을 때 남기고 아직 올리지 못한 기록. 없으면 보이지 않는다 */
export const PendingCard = () => {
  const pending = usePending();
  // 모두 올린 뒤 접히는 동안에는 마지막 모습을 보여 준다
  const last = useRef(pending);
  if (pending.length) last.current = pending;
  const items = last.current;
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const failed = items.filter(({ error }) => error);

  const handleRetry = async () => {
    setIsSending(true);
    setMessage('');
    const isFinished = await processRetry();
    setIsSending(false);
    if (!isFinished) setMessage('아직 보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
  };

  return (
    <Fold isOpen={pending.length > 0}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CloudUpload aria-hidden="true" className="size-5 shrink-0 text-primary" />
            못 올린 기록 {items.length}개
          </CardTitle>
          <Button type="button" variant="outline" disabled={isSending} onClick={handleRetry}>
            {isSending ? '보내는 중' : '다시 보내기'}
          </Button>
        </CardHeader>
        <CardContent>
          {items.length > failed.length && <p className="text-muted-foreground">기기에 저장했어요. 연결되면 저절로 올려요.</p>}
          {failed.length > 0 && (
            <ul className={LIST_CLASS}>
              {failed.map((item) => {
                const [, type, id] = item.url.match(/^\/api\/(books|studies)\/([^/]+)/) ?? [];
                return (
                  <li key={item.id} className="grid gap-1 px-4 pt-3">
                    <span className="font-semibold wrap-anywhere">{item.label}</span>
                    <span className="text-sm text-destructive">{processErrorText(item)}</span>
                    <span className="flex justify-end gap-2">
                      {id && item.error !== 404 && (
                        <Button asChild variant="ghost">
                          <Link
                            to={type === 'books' ? `/library/${id}` : `/studies/${id}`}
                            state={{ back: { to: '/', label: '홈' } }}
                            onClick={() => scrollTo(0, 0)}
                          >
                            {type === 'books' ? '책 보기' : '공부 보기'}
                          </Link>
                        </Button>
                      )}
                      <Button type="button" variant="ghost" className="text-destructive" onClick={() => processCancel(item.id)}>
                        지우기
                      </Button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
        </CardContent>
      </Card>
    </Fold>
  );
};
