import { useState } from 'react';
import { Check, ChevronDown, Hash } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { LoadState } from './LoadState';
import { TagDialog } from './TagDialog';

type Props = {
  /** 고른 태그. 없으면 모두 보여 준다 */
  tag: string | null;
  onChange: (tag: string | null) => void;
  onSaved: (text: string) => void;
};

/** 모아 볼 태그를 고르고, 태그 이름을 바꾸거나 삭제하는 창을 연다 */
export const TagFilter = ({ tag, onChange, onSaved }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isManaging, setIsManaging] = useState(false);
  const [tags, setTags] = useState<string[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await fetch('/api/tags').catch(() => null);
    setIsFailed(!response?.ok);
    if (response?.ok) setTags(await response.json());
  };

  const handleOpen = (next: boolean) => {
    setIsOpen(next);
    if (next) void processLoad();
  };

  const handlePick = (name: string | null) => {
    setIsOpen(false);
    onChange(name);
  };

  return (
    <div>
      <Popover open={isOpen} onOpenChange={handleOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" className="max-w-full px-3">
            <Hash aria-hidden="true" className={tag ? 'text-primary' : ''} />
            <span className="truncate">{tag ?? '태그로 모아 보기'}</span>
            <ChevronDown aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="grid max-h-[60dvh] w-72 gap-1 overflow-y-auto">
          <LoadState name="태그를" isLoaded={!!tags} isFailed={isFailed} onRetry={processLoad} />
          {tags?.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">할 일 제목에 #을 쓰면 태그를 붙일 수 있어요.</p>
          )}
          {tags &&
            tags.length > 0 &&
            [null, ...tags].map((name) => (
              <Button
                key={name ?? ''}
                type="button"
                variant="ghost"
                aria-pressed={name === tag}
                className="justify-start px-3 has-[>svg]:px-3"
                onClick={() => handlePick(name)}
              >
                <span className="truncate">{name ? `#${name}` : '모든 할 일'}</span>
                {name === tag && <Check aria-hidden="true" className="ml-auto text-primary" />}
              </Button>
            ))}
          {!!tags?.length && (
            <Button
              type="button"
              variant="ghost"
              className="justify-start rounded-none border-t px-3 text-muted-foreground"
              onClick={() => {
                setIsOpen(false);
                setIsManaging(true);
              }}
            >
              태그 이름 변경, 삭제
            </Button>
          )}
        </PopoverContent>
      </Popover>
      {isManaging && tags && (
        <TagDialog
          tags={tags}
          onClose={() => setIsManaging(false)}
          onSaved={(name, newName, text) => {
            setIsManaging(false);
            // 보고 있던 태그가 바뀌면 새 이름으로 이어서 보여 준다
            if (name === tag) onChange(newName);
            onSaved(text);
          }}
        />
      )}
    </div>
  );
};
