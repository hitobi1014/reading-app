import { useState } from 'react';
import type { SearchItem } from '@/books/book';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { Study } from './study';
import { StudyForm } from './StudyForm';
import { StudyTypePicker } from './StudyTypePicker';

type Props = {
  /** 고칠 공부. 없으면 교재를 새로 추가한다 */
  study?: Study;
  item?: SearchItem;
  defaultTitle?: string;
  isPlanned?: boolean;
  onClose: () => void;
  onSaved: (id: string) => void;
};

export const StudyDialog = ({ study, item, defaultTitle, isPlanned, onClose, onSaved }: Props) => {
  const [type, setType] = useState<Study['type']>(study?.type ?? 'TEXTBOOK');

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          // 폰의 키보드가 바로 올라오지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{study ? '공부 수정' : '교재 추가'}</DialogTitle>
        {study && <StudyTypePicker type={type} onChange={setType} />}
        <StudyForm
          type={type}
          study={study}
          item={item}
          defaultTitle={defaultTitle}
          isPlanned={isPlanned}
          onCancel={onClose}
          onSaved={onSaved}
        />
      </DialogContent>
    </Dialog>
  );
};
