import { useRef, useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { type Careers, processCopy, processMonthsText } from './career';
import { processResume } from './resume';

type Props = {
  data: Careers;
  /** 이 경력만 고른 채로 연다 */
  careerId?: string;
  onClose: () => void;
  onCopied: () => void;
};

export const CareerCopyDialog = ({ data, careerId = '', onClose, onCopied }: Props) => {
  const [pickedId, setPickedId] = useState(careerId);
  const [message, setMessage] = useState('');
  const textRef = useRef<HTMLTextAreaElement>(null);
  const careers = data.careers
    .filter(({ id }) => !pickedId || id === pickedId)
    .map((career) => ({ ...career, logs: career.logs.filter(({ isInResume }) => isInResume) }));
  const text = [...(pickedId ? [] : [`## 경력 (총 ${processMonthsText(data.months)})`]), processResume(careers)].join('\n\n');

  const handleCopy = async () => {
    if (await processCopy(text)) return onCopied();
    textRef.current?.focus();
    textRef.current?.select();
    setMessage('복사하지 못했어요. 미리 보기의 글을 골라 두었으니 직접 복사해 주세요.');
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>이력서용으로 복사</DialogTitle>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">넣을 경력</span>
          <select
            value={pickedId}
            onChange={(event) => setPickedId(event.target.value)}
            className="h-12 w-full min-w-0 cursor-pointer rounded-md border border-input bg-card px-3 outline-ring focus-visible:outline-3"
          >
            <option value="">전체</option>
            {data.careers.map(({ id, company }) => (
              <option key={id} value={id}>
                {company}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">미리 보기</span>
          <Textarea ref={textRef} readOnly value={text} className="h-[45dvh] text-sm" />
        </label>
        <p className="text-sm text-muted-foreground">
          한 일은 ‘이력서에 넣기’를 켠 것만 들어가요. 노션에 붙여 넣으면 제목과 목록이 그대로 살아나요.
        </p>
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
        <Button type="button" onClick={handleCopy}>
          <Copy aria-hidden="true" />
          복사하기
        </Button>
      </DialogContent>
    </Dialog>
  );
};
