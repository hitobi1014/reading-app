import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { processAddDays, processToday } from '@/tasks/task';
import { processCareerRequest, processDefaultWorkId } from './career';
import { useCareers } from './useCareers';

/** 주간 돌아보기에서 그 주에 회사에서 한 일을 보고 한 줄로 남긴다. 그 주에 다니던 곳이 없으면 보이지 않는다 */
export const CareerReview = ({ startOn }: { startOn: string }) => {
  const { data, processLoad } = useCareers();
  const [pickedId, setPickedId] = useState('');
  const [title, setTitle] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const lastOn = processAddDays(startOn, 6);
  const careers = data?.careers.filter((career) => career.startOn <= lastOn && (!career.endOn || career.endOn >= startOn)) ?? [];
  const career = careers.find(({ id }) => id === pickedId) ?? careers[0];
  if (!career) return null;
  const logs = careers.flatMap((item) => item.logs).filter(({ date }) => date >= startOn && date <= lastOn);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setMessage('한 일을 먼저 써 주세요.');
    setIsSending(true);
    const today = processToday();
    const response = await processCareerRequest('POST', '/logs', {
      careerId: career.id,
      workId: processDefaultWorkId(career),
      title,
      date: today < lastOn ? today : lastOn,
    });
    setMessage(response?.ok ? '' : '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    if (response?.ok) {
      setTitle('');
      await processLoad();
    }
    setIsSending(false);
  };

  return (
    <form onSubmit={handleSubmit} className="grid min-w-0 gap-2 border-t pt-4">
      <h3 className="font-semibold">회사에서 한 일 (선택)</h3>
      {logs.length > 0 && (
        <ul className="list-disc pl-5">
          {logs.map((log) => (
            <li key={log.id} className="wrap-anywhere">
              {log.title}
            </li>
          ))}
        </ul>
      )}
      {careers.length > 1 && (
        <select
          aria-label="회사"
          value={career.id}
          onChange={(event) => setPickedId(event.target.value)}
          className="h-12 w-full min-w-0 cursor-pointer rounded-md border border-input bg-card px-3 outline-ring focus-visible:outline-3"
        >
          {careers.map(({ id, company }) => (
            <option key={id} value={id}>
              {company}
            </option>
          ))}
        </select>
      )}
      <div className="flex gap-2">
        <Input
          aria-label="회사에서 한 일"
          placeholder="예: 목록 조회 속도 개선"
          maxLength={200}
          autoComplete="off"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={isSending}>
          남기기
        </Button>
      </div>
      <p role="alert" className="text-destructive empty:hidden">
        {message}
      </p>
      <p className="text-sm text-muted-foreground">상황과 결과는 나중에 경력 화면에서 채울 수 있어요.</p>
    </form>
  );
};
