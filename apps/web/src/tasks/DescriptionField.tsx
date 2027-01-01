import { type RefObject, useEffect, useRef } from 'react';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { processEditorText, processSavedMarkdown } from '@/components/markdown';

type Props = {
  name: string;
  /** 비어 있을 때 보이는 글자. 없으면 이름을 보여 준다 */
  placeholder?: string;
  /** 처음 보여 줄 마크다운. 그 뒤로는 편집기가 내용을 갖고 있다 */
  description: string;
  editorRef?: RefObject<Editor | null>;
  id?: string;
  autoFocus?: boolean;
  /** 고쳐야 할 것을 알리는 글의 id. 있으면 잘못 쓴 칸으로 표시한다 */
  errorId?: string;
  /** 없으면 읽기만 한다 */
  onChange?: (description: string) => void;
};

export const DescriptionField = ({ name, placeholder = name, description, editorRef, id, autoFocus, errorId, onChange }: Props) => {
  // 편집기는 처음 받은 함수만 쓰므로, 바뀐 글자는 ref로 읽는다
  const placeholderRef = useRef(placeholder);
  placeholderRef.current = placeholder;
  const editor = useEditor({
    extensions: [
      // 밑줄은 마크다운에 없는 모양이라 뺀다
      // 목록 아래의 빈 줄은 이어서 쓸 때만 필요하다
      StarterKit.configure({ underline: false, trailingNode: onChange ? {} : false }),
      // 줄바꿈 한 번도 줄바꿈으로 보여 준다
      Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
      Placeholder.configure({ placeholder: () => placeholderRef.current }),
    ],
    editable: !!onChange,
    // undefined를 넘기면 편집기가 초점을 가져가므로 꼭 false로 끈다
    autofocus: autoFocus ? 'end' : false,
    content: processEditorText(description),
    contentType: 'markdown',
    onUpdate: ({ editor }) => onChange?.(editor.isEmpty ? '' : processSavedMarkdown(editor.getMarkdown())),
    editorProps: {
      attributes: onChange
        ? {
            role: 'textbox',
            'aria-multiline': 'true',
            'aria-label': name,
            class: 'markdown',
            ...(id && { id }),
            ...(errorId && { 'aria-invalid': 'true', 'aria-describedby': errorId }),
          }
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
