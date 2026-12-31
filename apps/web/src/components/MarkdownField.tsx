import { useId } from 'react';
import { LazyDescriptionField } from '@/tasks/LazyDescriptionField';
import { FieldError } from './FieldError';

type Props = {
  /** 화면 낭독기가 읽을 이름 */
  name: string;
  placeholder: string;
  /** 처음 값만 편집기에 넣는다. 그 뒤로는 편집기가 내용을 갖고 있다 */
  value: string;
  /** 넘으면 알리기만 한다. 저장은 부르는 쪽에서 막는다 */
  maxLength: number;
  /** 꼭 필요한 칸을 비운 채 저장을 눌렀을 때 알릴 말 */
  missingText?: string | false;
  id?: string;
  autoFocus?: boolean;
  onChange: (value: string) => void;
};

/** 길게 쓰는 칸. 목록, 들여쓰기, 굵은 글씨를 쓸 수 있고 마크다운으로 저장한다 */
export const MarkdownField = ({ name, placeholder, value, maxLength, missingText, id, autoFocus, onChange }: Props) => {
  const errorId = useId();
  const error =
    value.length > maxLength ? `${maxLength.toLocaleString()}자까지 쓸 수 있어요. 지금은 ${value.length.toLocaleString()}자예요.` : missingText;
  return (
    <div className="grid min-w-0 gap-1">
      <div className="min-w-0 rounded-md border border-input bg-card pt-2 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 has-aria-invalid:border-b-2 has-aria-invalid:border-b-destructive [&_.markdown]:max-h-[40dvh]">
        <LazyDescriptionField
          name={name}
          placeholder={placeholder}
          description={value}
          id={id}
          autoFocus={autoFocus}
          errorId={error ? errorId : undefined}
          onChange={onChange}
        />
      </div>
      <FieldError id={errorId} text={error || false} />
    </div>
  );
};
