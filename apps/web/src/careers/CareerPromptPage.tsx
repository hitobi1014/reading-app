import { useRef, useState } from 'react';
import { ChevronLeft, Copy } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processDateText } from '@/tasks/task';
import { BadgeInput, processAddNames } from './BadgeInput';
import { type Career, processCareerPeriod, processCopy, processEmploymentText } from './career';
import { processEmptyLogs, processPrompt, type Purpose, PURPOSES } from './prompt';
import { useCareers } from './useCareers';

/** 고르지 않았을 때 넣을 이력의 번호 */
const processDefaultIds = (careers: Career[], purpose: Purpose) =>
  careers.flatMap(({ id, works, logs }) => {
    if (purpose !== 'DETAIL')
      return [id, ...works.map((work) => work.id), ...logs.filter(({ isInResume }) => isInResume).map((log) => log.id)];
    // 구체화할 때는 결과가 빈 한 일과, 그 일이 든 프로젝트만 있으면 된다
    const empty = logs.filter(({ result }) => !result);
    if (!empty.length) return [];
    return [id, ...works.filter((work) => empty.some(({ workId }) => workId === work.id)).map((work) => work.id), ...empty.map((log) => log.id)];
  });

export const CareerPromptPage = () => {
  const { data, isFailed, processLoad } = useCareers();
  const [pickedPurpose, setPickedPurpose] = useState<Purpose | null>(null);
  /** 직접 고른 이력. 고르기 전에는 목적에 맞는 것이 골라져 있다 */
  const [pickedIds, setPickedIds] = useState<string[] | null>(null);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordText, setKeywordText] = useState('');
  const [posting, setPosting] = useState('');
  const [request, setRequest] = useState('');
  const [isHidden, setIsHidden] = useState(true);
  /** 완성된 글을 고친 것. 위에서 다르게 고르면 새로 만든 글을 보여 준다 */
  const [edited, setEdited] = useState({ base: '', text: '' });
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [message, setMessage] = useState('');
  const textRef = useRef<HTMLTextAreaElement>(null);

  const all = data?.careers ?? [];
  const emptyCount = processEmptyLogs(all).length;
  const recommended: Purpose = emptyCount ? 'DETAIL' : 'POLISH';
  const purpose = pickedPurpose ?? recommended;
  const ids = pickedIds ?? processDefaultIds(all, purpose);
  const careers = all
    .filter(({ id }) => ids.includes(id))
    .map((career) => ({
      ...career,
      works: career.works.filter(({ id }) => ids.includes(id)),
      logs: career.logs.filter(({ id }) => ids.includes(id)),
    }));
  const isPostingMissing = purpose === 'POSTING' && !posting.trim();
  const base = processPrompt({
    purpose,
    careers,
    allCareers: all,
    keywords: processAddNames(keywords, keywordText),
    posting,
    request,
    isHidden,
  });
  const text = edited.base === base ? edited.text : base;

  const handleCareer = (career: Career, isPicked: boolean) => {
    const own = [career.id, ...career.works.map(({ id }) => id), ...career.logs.map(({ id }) => id)];
    const rest = ids.filter((id) => !own.includes(id));
    setPickedIds(isPicked ? [...rest, ...own] : rest);
  };

  const handleItem = (career: Career, id: string, isPicked: boolean) =>
    setPickedIds(isPicked ? [...new Set([...ids, career.id, id])] : ids.filter((item) => item !== id));

  const handleCopy = async () => {
    setMessage('');
    if (isPostingMissing) return setMessage('채용 공고를 붙여 넣어 주세요.');
    if (!careers.length) return setMessage('넣을 이력을 하나 이상 골라 주세요.');
    if (await processCopy(text)) return setNotice({ text: '복사했어요. ChatGPT나 Claude에 붙여 넣으세요.' });
    textRef.current?.focus();
    textRef.current?.select();
    setMessage('복사하지 못했어요. 글을 골라 두었으니 직접 복사해 주세요.');
  };

  const processCheckbox = (isChecked: boolean, onChange: (isPicked: boolean) => void) => (
    <input
      type="checkbox"
      checked={isChecked}
      onChange={(event) => onChange(event.target.checked)}
      className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
    />
  );

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <div>
        <Link to="/career" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          경력
        </Link>
        <h1 className="text-3xl">AI 프롬프트</h1>
      </div>
      <LoadState name="경력을" isLoaded={!!data} isFailed={isFailed} onRetry={processLoad} />
      {data && !all.length && <p>아직 경력이 없어요. 경력 화면에서 다닌 곳을 먼저 추가해 주세요.</p>}
      {all.length > 0 && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="grid min-w-0 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>무엇을 할까요?</CardTitle>
              </CardHeader>
              <CardContent>
                <fieldset className="grid gap-2">
                  <legend className="sr-only">프롬프트의 목적</legend>
                  {[...PURPOSES]
                    .sort((a, b) => Number(b.value === recommended) - Number(a.value === recommended))
                    .map(({ value, label, text }) => (
                      <label
                        key={value}
                        className="flex cursor-pointer items-start gap-3 rounded-md border p-3 outline-ring has-checked:border-primary has-checked:bg-accent has-focus-visible:outline-3"
                      >
                        <input
                          type="radio"
                          name="prompt-purpose"
                          checked={purpose === value}
                          onChange={() => setPickedPurpose(value)}
                          className="mt-0.5 size-5 shrink-0 accent-primary outline-none"
                        />
                        <span className="min-w-0">
                          <strong className="font-semibold">{label}</strong>
                          {value === recommended && (
                            <span className="ml-2 rounded-sm border border-primary px-1.5 text-sm font-semibold text-primary">추천</span>
                          )}
                          <span className="block text-sm text-muted-foreground">{text}</span>
                          {value === recommended && (
                            <span className="block text-sm">
                              {emptyCount
                                ? `결과가 비어 있는 한 일이 ${emptyCount}개 있어요.`
                                : '빠진 결과가 없어서 바로 다듬을 수 있어요.'}
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                </fieldset>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>넣을 이력</CardTitle>
                <span className="text-sm text-muted-foreground">{ids.length}개 고름</span>
              </CardHeader>
              <CardContent>
                <div className={`${LIST_CLASS} -mb-4`}>
                  {all.map((career) => (
                    <fieldset key={career.id}>
                      <legend className="sr-only">{career.company}</legend>
                      <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-accent/50">
                        {processCheckbox(ids.includes(career.id), (isPicked) => handleCareer(career, isPicked))}
                        <span className="min-w-0 wrap-anywhere">
                          <strong className="font-semibold">{career.company}</strong>
                          <span className="block text-sm text-muted-foreground">
                            {processEmploymentText(career)}, {processCareerPeriod(career)}
                          </span>
                        </span>
                      </label>
                      {[
                        ...career.works.map(({ id, title }) => ({ id, title, note: '맡은 프로젝트' })),
                        ...career.logs.map(({ id, title, date, result }) => ({
                          id,
                          title,
                          note: `한 일, ${processDateText(date)}${result ? '' : ', 결과가 비어 있음'}`,
                        })),
                      ].map(({ id, title, note }) => (
                        <label key={id} className="flex min-h-12 cursor-pointer items-center gap-3 py-2 pr-4 pl-13 hover:bg-accent/50">
                          {processCheckbox(ids.includes(id), (isPicked) => handleItem(career, id, isPicked))}
                          <span className="min-w-0 wrap-anywhere">
                            {title}
                            <span className="block text-sm text-muted-foreground">{note}</span>
                          </span>
                        </label>
                      ))}
                    </fieldset>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>강조할 것</CardTitle>
              </CardHeader>
              <CardContent>
                <BadgeInput
                  label="키워드 (선택)"
                  names={keywords}
                  known={data!.skills.map(({ name }) => name)}
                  placeholder="예: 성능 개선"
                  text={keywordText}
                  onText={setKeywordText}
                  onChange={setKeywords}
                />
                <label className="grid gap-1">
                  <span className="text-sm text-muted-foreground">채용 공고{purpose !== 'POSTING' && ' (선택)'}</span>
                  <Textarea
                    placeholder="공고의 내용을 붙여 넣으세요"
                    maxLength={10_000}
                    value={posting}
                    onChange={(event) => setPosting(event.target.value)}
                    className="max-h-[30dvh] min-h-24"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-sm text-muted-foreground">더 부탁할 말 (선택)</span>
                  <Textarea
                    placeholder="예: 한 장 안에 들어가게 짧게"
                    maxLength={1000}
                    value={request}
                    onChange={(event) => setRequest(event.target.value)}
                  />
                </label>
                <label className="flex min-h-12 cursor-pointer items-center gap-3">
                  {processCheckbox(isHidden, setIsHidden)}
                  <span>
                    회사 이름 가리기
                    <span className="block text-sm text-muted-foreground">등록한 회사 이름을 A사, B사로 바꿔요.</span>
                  </span>
                </label>
              </CardContent>
            </Card>
          </div>
          <Card className="lg:sticky lg:top-6">
            <CardHeader>
              <CardTitle>완성된 프롬프트</CardTitle>
            </CardHeader>
            <CardContent>
              <p id="prompt-hint" className="text-sm text-muted-foreground">
                여기서 바로 고칠 수 있어요. 고른 것을 바꾸면 고친 글은 새로 만들어져요.
              </p>
              <Textarea
                ref={textRef}
                aria-label="완성된 프롬프트"
                aria-describedby="prompt-hint"
                value={text}
                onChange={(event) => setEdited({ base, text: event.target.value })}
                className="h-[60dvh] text-sm"
              />
              <p role="alert" className="text-destructive empty:hidden">
                {message}
              </p>
              <Button type="button" onClick={handleCopy}>
                <Copy aria-hidden="true" />
                프롬프트 복사
              </Button>
              <p className="text-sm text-muted-foreground">
                앱이 AI에 보내지는 않아요. 복사한 뒤 직접 붙여 넣고, 그 전에 고객사 이름처럼 가려지지 않은 내용이 없는지
                확인해 주세요.
              </p>
            </CardContent>
          </Card>
        </div>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
