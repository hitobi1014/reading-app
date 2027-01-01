import { useState } from 'react';
import type { Book } from './book';

const COLORS = ['#115e59', '#1f3f6e', '#7a2e3a', '#4b3a73', '#3d5c3a', '#6b4226', '#3f4a57'];
const HEIGHTS = ['h-full', 'h-[94%]', 'h-[88%]'];
/** 기록 단위 하나가 몇 쪽인지. 전자책의 전체 분량은 쪽수다 */
const PAGE_RATES = { PAGE: 1, PERCENT: 1, MINUTE: 1 / 2, EPISODE: 10 };

/** 책등. YES24의 책등 이미지를 쓰고, 없으면 제목마다 정해진 색으로 그린다. 두께는 쪽수에 비례한다 */
export const BookSpine = ({ title, coverUrl, total, progressUnit }: Book) => {
  const [isReal, setIsReal] = useState(false);
  // 책등 이미지의 주소는 표지와 상품 번호가 같다
  const goodsId = coverUrl?.match(/^https:\/\/image\.yes24\.com\/goods\/(\d+)\//i)?.[1];
  const hash = [...title].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);
  // 영어 제목은 눕혀야 읽기 쉽고, 한글에 섞인 숫자와 영어는 한글처럼 세운다
  const isEnglish = /[a-z]/i.test(title) && !/[가-힣]/.test(title);
  const pages = total ? total * PAGE_RATES[progressUnit] : 300;

  return (
    <span data-cover className="relative flex h-full items-end">
      {goodsId && (
        <img
          src={`https://image.yes24.com/goods/${goodsId}/SIDE/L`}
          alt=""
          // 책등이 등록되지 않은 책은 대체 이미지가 온다. 책등처럼 좁고 긴 이미지만 쓴다
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => setIsReal(naturalWidth < naturalHeight * 0.4)}
          className={
            isReal
              ? 'h-full w-auto max-w-none rounded-[2px] outline -outline-offset-1 outline-foreground/15'
              : 'absolute size-px opacity-0'
          }
        />
      )}
      {!isReal && (
        <span
          className={`flex items-center justify-center rounded-[2px] border border-white/20 py-2 text-white ${HEIGHTS[hash % HEIGHTS.length]}`}
          style={{ width: Math.min(64, Math.max(28, pages / 10)), backgroundColor: COLORS[hash % COLORS.length] }}
        >
          <span
            className={`max-h-full truncate text-sm font-semibold [writing-mode:vertical-rl] ${isEnglish ? '' : '[text-orientation:upright] [word-spacing:-0.6em]'}`}
          >
            {title}
          </span>
        </span>
      )}
    </span>
  );
};
