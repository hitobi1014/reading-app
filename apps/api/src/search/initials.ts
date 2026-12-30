const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
// 자판은 ㄱㅅ을 이어 치면 ㄳ 한 글자로 합친다
const PAIRS: Record<string, string> = {
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
};

export const processHasInitial = (word: string) => /[ㄱ-ㅎ]/.test(word);

/**
 * 초성은 그 초성으로 시작하는 모든 글자와, 나머지는 쓴 그대로 맞는 정규식을 만든다. 띄어쓰기는 무시한다.
 * 화면의 apps/web/src/search/initials.ts와 규칙이 같아야 한다
 */
export const processInitialPattern = (word: string) =>
  [...word.replace(/[ㄱ-ㅎ]/g, (letter) => PAIRS[letter] ?? letter)]
    .map((letter) => {
      const index = INITIALS.indexOf(letter);
      if (index < 0) return letter.replace(/[\\^$.|?*+()[\]{}]/, String.raw`\$&`);
      // 한글은 초성마다 588자씩 이어져 있다
      const first = 0xac00 + index * 588;
      return `[${letter}${String.fromCharCode(first)}-${String.fromCharCode(first + 587)}]`;
    })
    .join(String.raw`\s*`);
