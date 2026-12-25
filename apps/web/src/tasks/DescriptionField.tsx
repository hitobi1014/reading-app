import type { RefObject } from 'react';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';

type Props = {
  /** 처음 보여 줄 마크다운. 그 뒤로는 편집기가 내용을 갖고 있다 */
  description: string;
  editorRef: RefObject<Editor | null>;
  onChange: (description: string) => void;
};

export const DescriptionField = ({ description, editorRef, onChange }: Props) => {
  const editor = useEditor({
    extensions: [
      // 밑줄은 마크다운에 없는 모양이라 뺀다
      StarterKit.configure({ underline: false }),
      // 줄바꿈 한 번도 줄바꿈으로 보여 준다
      Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
      Placeholder.configure({ placeholder: '설명' }),
    ],
    content: description,
    contentType: 'markdown',
    onCreate: ({ editor }) => {
      editorRef.current = editor;
    },
    onDestroy: () => {
      editorRef.current = null;
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getMarkdown()),
    editorProps: {
      attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': '설명', class: 'markdown' },
      // 저장 단축키가 줄바꿈으로도 들어가지 않게 한다
      handleKeyDown: (_, event) => event.key === 'Enter' && (event.metaKey || event.ctrlKey),
    },
  });

  return <EditorContent editor={editor} />;
};
