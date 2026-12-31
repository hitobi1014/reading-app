const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
// 자판은 ㄱㅅ을 이어 치면 ㄳ 한 글자로 합친다
const PAIRS: Record<string, string> = {
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
};

/**
 * 찾는 말에 맞는 정규식의 내용. 초성은 그 초성으로 시작하는 모든 글자와 맞고, 띄어쓰기와 대소문자는 무시한다.
 * 서버의 apps/api/src/search/initials.ts와 규칙이 같아야 한다
 */
export const processPattern = (query: string) =>
  [...query.replace(/\s/g, '').replace(/[ㄱ-ㅎ]/g, (letter) => PAIRS[letter] ?? letter)]
    .map((letter) => {
      const index = INITIALS.indexOf(letter);
      if (index < 0) return letter.replace(/[\\^$.|?*+()[\]{}]/, String.raw`\$&`);
      // 한글은 초성마다 588자씩 이어져 있다
      const first = 0xac00 + index * 588;
      return `[${letter}${String.fromCharCode(first)}-${String.fromCharCode(first + 587)}]`;
    })
    .join(String.raw`\s*`);

/** 찾는 말이 들어 있는지 본다 */
export const processMatch = (text: string, query: string) => new RegExp(processPattern(query), 'i').test(text);
