/** 코드는 그대로 두어야 해서 함께 찾는다 */
const CODE = '```[\\s\\S]*?(?:```|$)|`[^`\\n]+`';

/** 편집기가 읽기 전에, 마크다운을 모르고 쓴 글에서 사라지거나 다르게 보일 글자를 바꾼다. 1~2장 3~4장은 취소선이, List<String>은 태그가 된다 */
export const processEditorText = (text: string) =>
  text.replace(new RegExp(`${CODE}|\\\\[\\s\\S]|~~|~|<(?=[a-z/!?])`, 'gi'), (found) => {
    if (found === '~') return '\\~';
    return found === '<' ? '&lt;' : found;
  });

/** 편집기가 바꿔 둔 글자 가운데 되돌려도 괜찮은 것을 되돌린다. 그대로 저장하면 snake_case를 검색에서 찾지 못한다 */
export const processSavedMarkdown = (markdown: string) =>
  markdown.replace(
    new RegExp(`${CODE}|\\\\([\\s\\S])|&(lt|gt|amp);`, 'g'),
    (found: string, escaped: string | undefined, entity: string | undefined, index: number) => {
      const before = markdown.slice(0, index);
      const after = markdown.slice(index + found.length);
      if (escaped === '~') return before.endsWith('~') || /^\\?~/.test(after) ? found : '~';
      if (escaped === '_') return /[\p{L}\p{N}]$/u.test(before) && /^[\p{L}\p{N}]/u.test(after) ? '_' : found;
      if (entity === 'lt') return '<';
      // 줄의 맨 앞에서는 인용이 된다
      if (entity === 'gt') return /(^|\n)[\s>*+\d.-]*$/.test(before) ? found : '>';
      if (entity === 'amp') return /^#?\w+;/.test(after) ? found : '&';
      return found;
    },
  );

const HIDDEN = 0xe000;

/** 글자 그대로라는 뜻의 \*를 *로 되돌린다. 그 사이에 process로 바꾸는 모양에는 걸리지 않는다 */
const processUnescaped = (markdown: string, process: (text: string) => string) =>
  process(markdown.replace(/\\([!-/:-@[-`{-~])/g, (_, letter: string) => String.fromCharCode(HIDDEN + letter.charCodeAt(0))))
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
    .replace(/[\ue000-\ue07f]/g, (letter) => String.fromCharCode(letter.charCodeAt(0) - HIDDEN));

/** 목록과 굵은 글씨는 마크다운으로 두고, 노션이나 AI에 붙여 넣을 때 거슬리는 \만 뺀다 */
export const processCopyMarkdown = (markdown: string) => processUnescaped(markdown, (text) => text.replace(/ +$/gm, ''));

/** 서식을 보여 줄 수 없는 목록에서 쓸 글자. 줄과 들여쓰기는 남기고 마크다운 기호는 뺀다 */
export const processPlainText = (markdown: string) =>
  processUnescaped(markdown, (text) =>
    text
      .replace(/^```.*\n?/gm, '')
      .replace(/^(#{1,6}|>) +/gm, '')
      .replace(/^(\s*)[-*+] +/gm, '$1• ')
      .replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, '$1')
      .replace(/(\*{1,3}|~~|`)(\S|\S.*?\S)\1/g, '$2')
      .replace(/ +$/gm, ''),
  ).trim();
