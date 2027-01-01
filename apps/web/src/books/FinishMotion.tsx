import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EASE_IN_OUT, EASE_OUT, processExit } from '@/components/motion';
import { processVibrate } from '@/vibration';
import { type Book, type BookListItem, processBookRequest } from './book';
import { BookCover } from './BookCover';
import { BookSpine } from './BookSpine';

type Props = {
  book: Book;
  /** 표지가 있던 자리 */
  from: DOMRect;
  /** 올해의 책장을 펼쳐 꽂는다. 아니면 서재 탭으로 들어간다 */
  hasShelf: boolean;
  /** 꽂히고 나거나 건너뛰면 한 번 부른다 */
  onEnd: () => void;
};

/** 폰과 PC의 선반 한 줄에 넉넉한 수 */
const NEIGHBOR_COUNT = 24;

/** 다 읽은 책의 표지가 옆으로 돌아 책등이 되고 책장에 꽂힌다. 저장은 이미 끝났고, 아무 곳이나 누르면 건너뛴다 */
export const FinishMotion = ({ book, from, hasShelf, onEnd }: Props) => {
  const cover = useRef<HTMLDivElement>(null);
  const spine = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const motions = useRef<Animation[]>([]);
  const [neighbors, setNeighbors] = useState<BookListItem[]>([]);
  const year = new Date().toLocaleDateString('en-US', { timeZone: 'Asia/Seoul', year: 'numeric' });

  const handleSkip = () => motions.current.forEach((motion) => motion.finish());

  useEffect(() => {
    const processLoad = async () => {
      const response = await processBookRequest('GET');
      // 못 불러오면 이 책만 꽂는다
      if (!response?.ok) return;
      const books = (await response.json()) as BookListItem[];
      setNeighbors(
        books
          .filter(({ id, status, finishedOn }) => id !== book.id && status === 'FINISHED' && finishedOn?.startsWith(`${year}-`))
          .sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!))
          .slice(0, NEIGHBOR_COUNT),
      );
    };
    if (hasShelf) void processLoad();

    const handleKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      handleSkip();
    };
    addEventListener('keydown', handleKey, true);
    return () => removeEventListener('keydown', handleKey, true);
  }, []);

  useLayoutEffect(() => {
    const slot = spine.current!.getBoundingClientRect();
    const tab = document.querySelector('nav a[href="/library"]');
    const processMove = (x: number, y: number, scale: number) =>
      `translate(${x - slot.left - slot.width / 2}px, ${y - slot.top - slot.height / 2}px) scale(${scale})`;
    const start = processMove(from.left + from.width / 2, from.top + from.height / 2, from.height / slot.height);
    const goal = tab!.getBoundingClientRect();
    const end = hasShelf ? 'none' : processMove(goal.left + goal.width / 2, goal.top + goal.height / 2, 0.1);

    // 기록 창이 내려간 뒤에 시작한다
    const processPlay = (
      element: Element,
      frames: Keyframe[],
      delay: number,
      duration: number,
      easing: string,
      fill: FillMode = 'forwards',
    ) => element.animate(frames, { delay: 200 + delay, duration, easing, fill });
    const lifted = 'perspective(600px) translateY(-8px) scale(1.03)';
    const landing = processPlay(
      spine.current!,
      [
        { transform: start, opacity: 1 },
        { transform: end === 'none' ? 'translateY(-10px)' : end, opacity: hasShelf ? 1 : 0 },
      ],
      440,
      380,
      EASE_IN_OUT,
      'both',
    );
    motions.current = [
      processPlay(cover.current!, [{ transform: 'perspective(600px)' }, { transform: lifted }], 0, 180, EASE_OUT),
      processPlay(cover.current!, [{ transform: lifted }, { transform: `${lifted} rotateY(90deg)` }], 180, 260, 'ease-in'),
      // 표지가 다 돌기 전에는 책등을 숨긴다
      processPlay(spine.current!, [{ visibility: 'hidden' }, { visibility: 'visible' }], 0, 440, 'step-end', 'both'),
      landing,
      hasShelf
        ? processPlay(spine.current!, [{ transform: 'translateY(-10px)' }, { transform: 'none' }], 820, 240, EASE_OUT)
        : processPlay(tab!, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], 820, 240, EASE_OUT),
      // 옆 책이 자리를 내준다
      processPlay(shelf.current!, [{ transform: `translateX(-${slot.width}px)` }, { transform: 'none' }], 820, 240, EASE_OUT, 'both'),
      // 꽂힌 모습을 잠깐 보여 준다
      processPlay(shelf.current!, [], 1060, hasShelf ? 300 : 0, 'linear'),
    ];

    let isStopped = false;
    landing.onfinish = () => processVibrate('finish');
    void Promise.allSettled(motions.current.map(({ finished }) => finished)).then(() => {
      if (isStopped) return;
      // 흐려지며 사라지는 복사본에 표지가 다시 보이지 않게 한다
      cover.current!.hidden = true;
      onEnd();
    });
    return () => {
      isStopped = true;
      motions.current.forEach((motion) => motion.cancel());
    };
  }, []);

  return createPortal(
    <div
      ref={hasShelf ? processExit : undefined}
      data-state="open"
      onClick={handleSkip}
      className={`pointer-events-auto fixed inset-0 z-50 duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 ${hasShelf ? 'animate-in bg-background/95 fade-in' : ''}`}
    >
      <button type="button" className="sr-only">
        건너뛰기
      </button>
      <div aria-hidden="true">
        <div ref={cover} className="absolute" style={{ left: from.left, top: from.top, width: from.width }}>
          <BookCover title={book.title} coverUrl={book.coverUrl} className="block w-full" />
        </div>
        {/* 선반은 표지와 왼쪽을 맞춘다 */}
        <div className={hasShelf ? 'absolute top-1/2 right-5 max-w-2xl' : 'absolute top-0 left-0'} style={{ left: hasShelf ? from.left : 0 }}>
          {hasShelf && <p className="mb-3 text-xl font-bold">{year}년</p>}
          <div className={hasShelf ? 'flex h-62 gap-x-0.5 border-b-8 border-shelf px-2' : 'h-60'}>
            <div ref={spine} className="relative z-10 h-60 shrink-0">
              <BookSpine {...book} />
            </div>
            {/* 첫 책은 꽂힐 자리까지 왼쪽으로 나와 있어서 오른쪽만 자른다 */}
            <div className="min-w-0 flex-1 [clip-path:inset(0_0_0_-5rem)]">
              <div ref={shelf} className="flex h-60 gap-x-0.5">
                {neighbors.map((neighbor) => (
                  <div key={neighbor.id} className="h-60 shrink-0">
                    <BookSpine {...neighbor} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
