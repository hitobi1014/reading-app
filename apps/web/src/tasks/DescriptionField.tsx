import { type RefObject, useEffect } from 'react';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';

type Props = {
  /** 칸의 이름이자, 비어 있을 때 보이는 글자 */
  name: string;
  /** 처음 보여 줄 마크다운. 그 뒤로는 편집기가 내용을 갖고 있다 */
  description: string;
  editorRef?: RefObject<Editor | null>;
  /** 없으면 읽기만 한다 */
  onChange?: (description: string) => void;
};

export const DescriptionField = ({ name, description, editorRef, onChange }: Props) => {
  const editor = useEditor({
    extensions: [
      // 밑줄은 마크다운에 없는 모양이라 뺀다
      StarterKit.configure({ underline: false }),
      // 줄바꿈 한 번도 줄바꿈으로 보여 준다
      Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
      Placeholder.configure({ placeholder: name }),
    ],
    editable: !!onChange,
    content: description,
    contentType: 'markdown',
    onUpdate: ({ editor }) => onChange?.(editor.isEmpty ? '' : editor.getMarkdown()),
    editorProps: {
      attributes: onChange
        ? { role: 'textbox', 'aria-multiline': 'true', 'aria-label': name, class: 'markdown' }
        : // 읽을 때 role을 비워 두지 않으면 편집기가 입력 칸으로 알린다
          { role: 'document', 'aria-label': name, class: 'markdown max-h-none min-h-0 p-0' },
      // 저장 단축키가 줄바꿈으로도 들어가지 않게 한다
      handleKeyDown: (_, event) => event.key === 'Enter' && (event.metaKey || event.ctrlKey),
    },
  });

  useEffect(() => {
    if (editorRef) editorRef.current = editor;
  }, [editor, editorRef]);

  return <EditorContent editor={editor} />;
};
