import { type KeyboardEvent, useState } from 'react';
import { Check, Hash, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { processTagOptions } from './task';

type Props = {
  allTags: string[];
  tags: string[];
  isFailed: boolean;
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
};

export const TagPicker = ({ allTags, tags, isFailed, onAdd, onRemove }: Props) => {
  const [query, setQuery] = useState('');
  const { matches, newName } = processTagOptions(allTags, tags, query);

  const handleAdd = (name: string) => {
    onAdd(name);
    setQuery('');
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    // 한글을 조합하는 중의 Enter는 글자를 확정하는 키다
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    // 이미 있는 이름을 그대로 썼으면 그것을, 아니면 새 이름을 고른다
    const name = matches.find((item) => item === query) ?? newName;
    if (name) handleAdd(name);
  };

  return (
    <Popover onOpenChange={() => setQuery('')}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="max-w-full px-3" aria-label={['태그', ...tags].join(', ')}>
          <Hash aria-hidden="true" className={tags.length ? 'text-primary' : ''} />
          <span className="truncate">{tags.length ? tags.slice(0, 2).join(', ') : '태그'}</span>
          {tags.length > 2 && <span>+{tags.length - 2}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-72 gap-1">
        <Input
          aria-label="태그 찾기 또는 새로 만들기"
          placeholder="태그 찾기 또는 새로 만들기"
          value={query}
          onChange={(event) => setQuery(event.target.value.replace(/[\s#]/g, ''))}
          onKeyDown={handleKeyDown}
          maxLength={30}
          autoComplete="off"
        />
        {isFailed && <p className="px-3 py-2 text-sm text-muted-foreground">만들어 둔 태그를 불러오지 못했어요. 새 태그는 만들 수 있어요.</p>}
        {!query &&
          tags.map((name) => (
            <Button
              key={name}
              type="button"
              variant="ghost"
              aria-pressed
              className="justify-start px-3"
              onClick={() => onRemove(name)}
            >
              <span className="truncate">#{name}</span>
              <Check aria-hidden="true" className="ml-auto text-primary" />
            </Button>
          ))}
        {matches.map((name) => (
          <Button
            key={name}
            type="button"
            variant="ghost"
            aria-pressed={false}
            className="justify-start px-3"
            onClick={() => handleAdd(name)}
          >
            <span className="truncate">#{name}</span>
          </Button>
        ))}
        {newName && (
          <Button type="button" variant="ghost" className="justify-start px-3" onClick={() => handleAdd(newName)}>
            <Plus aria-hidden="true" />
            <span className="truncate">새 태그 ‘{newName}’ 만들기</span>
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
};
