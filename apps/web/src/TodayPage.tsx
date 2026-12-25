import { BookshopScene } from './BookshopScene';

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
});

export const TodayPage = () => (
  <>
    <BookshopScene />
    <div className="mx-auto grid max-w-2xl gap-6 px-5 py-6">
      <h1 className="text-3xl">{dateFormat.format(new Date())}</h1>
      <section className="grid gap-2">
        <h2 className="text-xl">할 일</h2>
        <p className="text-muted-foreground">할 일을 적고 체크할 수 있게 준비하고 있어요.</p>
      </section>
    </div>
  </>
);
