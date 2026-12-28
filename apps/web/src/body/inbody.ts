import languageUrl from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';
import { createWorker, PSM, type Worker } from 'tesseract.js';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import { processFatPercent } from './body';

export type InbodyReading = {
  date: string;
  weight: number | null;
  muscle: number | null;
  /** 이번 기록은 체지방량, 지난 기록은 결과지에 체지방률만 있다 */
  fatField: 'fatMass' | 'fatPercent';
  fat: number | null;
  /** 다른 값과 맞지 않아 잘못 읽었을 수 있다 */
  isDoubtful: boolean;
};

export type InbodyResult = {
  /** 최근 날짜부터. 첫 번째가 이번 기록 */
  readings: InbodyReading[];
  /** 읽은 값과 견줘 볼 부분만 잘라 낸 그림 */
  previewUrl: string;
};

/** 인바디 이미지가 아니거나 날짜와 체중을 읽지 못했을 때 */
export class UnreadableError extends Error {}

type Box = [left: number, top: number, right: number, bottom: number];

// 앱에서 저장한 요약 카드. 1080x1080일 때의 자리
const CARD = {
  width: 1080,
  ratio: 1,
  date: [850, 118, 1050, 158] as Box,
  weight: [50, 85, 166, 138] as Box,
  muscle: [50, 302, 166, 355] as Box,
  fatMass: [50, 518, 166, 571] as Box,
  fatPercent: [50, 951, 166, 1004] as Box,
  preview: [0, 0, 1080, 1080] as Box,
};

// InBody570 결과지. 1600x2255일 때의 자리. 막대 옆의 숫자는 값에 따라 움직이므로 움직이지 않는 표에서 읽는다
const SHEET = {
  width: 1600,
  ratio: 2255 / 1600,
  date: [745, 180, 975, 214] as Box,
  weight: [870, 398, 985, 429] as Box,
  fatMass: [262, 484, 365, 512] as Box,
  preview: [40, 1800, 1005, 2200] as Box,
};
// 결과지 아래 '신체변화'의 칸. 최근 8회까지 있다
const HISTORY_COUNT = 8;
const HISTORY_ROWS = { weight: [1846, 1912], muscle: [1914, 1990], fatPercent: [2000, 2068], date: [2150, 2174] };
const processHistoryBox = (row: keyof typeof HISTORY_ROWS, index: number): Box => {
  const center = 290 + index * 94.6;
  const [top, bottom] = HISTORY_ROWS[row];
  return [center - 45, top, center + 45, bottom];
};

/** 인바디 수치는 늘 소수 첫째 자리까지라서, 307처럼 점을 놓쳤으면 채운다 */
const processReadNumber = (text: string) => {
  const value = text.replace(/\s/g, '');
  if (/^\d{1,3}\.\d$/.test(value)) return Number(value);
  return /^\d{2,4}$/.test(value) ? Number(value) / 10 : null;
};

/** 2026.12.28이나 26.12.28에서 숫자만 모아 날짜로 바꾼다. 없는 날이면 null */
const processReadDate = (text: string, yearLength: 2 | 4) => {
  const digits = text.replace(/\D/g, '');
  if (yearLength === 2 ? digits.length !== 6 : digits.length < 8) return null;
  const [, year, month, day] = `${yearLength === 2 ? '20' : ''}${digits}`.match(/^(\d{4})(\d\d)(\d\d)/)!;
  const date = `${year}-${month}-${day}`;
  const time = new Date(date);
  return !Number.isNaN(time.getTime()) && time.toISOString().startsWith(date) ? date : null;
};

const processMedian = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

/** 이미지는 이 기기 안에서만 읽고 어디로도 보내지 않는다 */
export const processReadInbody = async (file: File): Promise<InbodyResult> => {
  const image = await createImageBitmap(file).catch(() => null);
  const layout = image && [CARD, SHEET].find(({ ratio }) => Math.abs(image.height / image.width - ratio) < 0.02);
  if (!layout) throw new UnreadableError();
  const scale = image.width / layout.width;

  // 글자가 작으면 잘 읽지 못하므로 정한 자리만 잘라 키우고, 가장자리에 여백을 둔다
  const processCrop = ([left, top, right, bottom]: Box, zoom: number, padding: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = (right - left) * zoom + padding * 2;
    canvas.height = (bottom - top) * zoom + padding * 2;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      image,
      left * scale,
      top * scale,
      (right - left) * scale,
      (bottom - top) * scale,
      padding,
      padding,
      (right - left) * zoom,
      (bottom - top) * zoom,
    );
    return canvas;
  };

  // 기본값은 외부 CDN에서 받으므로 모두 앱에 있는 파일로 바꾼다
  const worker = await new Promise<Worker>((resolve, reject) => {
    createWorker('eng', undefined, {
      workerPath: workerUrl,
      corePath: coreUrl,
      // 라이브러리가 이 주소 뒤에 /eng.traineddata.gz를 붙이므로, 물음표를 두어 빌드한 파일 이름이 그대로 쓰이게 한다
      langPath: `${new URL(languageUrl, location.href).href}?`,
      cacheMethod: 'none',
      // 언어 파일을 받지 못하면 createWorker가 끝나지 않아 여기서 실패로 바꾼다
      errorHandler: reject,
    }).then(resolve, reject);
  });
  try {
    const processText = async (box: Box, mode: PSM) => {
      await worker.setParameters({ tessedit_char_whitelist: '0123456789.:', tessedit_pageseg_mode: mode });
      return (await worker.recognize(processCrop(box, 2, 20))).data.text;
    };
    const processNumberAt = async (box: Box, mode = PSM.SINGLE_LINE) => processReadNumber(await processText(box, mode));

    const date = processReadDate(await processText(layout.date, PSM.SINGLE_LINE), 4);
    if (!date) throw new UnreadableError();

    const history: InbodyReading[] = [];
    if (layout === SHEET) {
      for (let index = 0; index < HISTORY_COUNT; index += 1) {
        const pastDate = processReadDate(await processText(processHistoryBox('date', index), PSM.SINGLE_LINE), 2);
        if (!pastDate || pastDate > date) continue;
        // 숫자와 함께 그래프의 점과 선이 들어 있어 흩어진 글자로 읽는다
        const [weight, muscle, fat] = [
          await processNumberAt(processHistoryBox('weight', index), PSM.SPARSE_TEXT),
          await processNumberAt(processHistoryBox('muscle', index), PSM.SPARSE_TEXT),
          await processNumberAt(processHistoryBox('fatPercent', index), PSM.SPARSE_TEXT),
        ];
        history.push({ date: pastDate, weight, muscle, fatField: 'fatPercent', fat, isDoubtful: false });
      }
    }

    const same = history.findLast((reading) => reading.date === date);
    const weight = same?.weight ?? (await processNumberAt(layout.weight));
    const muscle = layout === CARD ? await processNumberAt(CARD.muscle) : (same?.muscle ?? null);
    const fatMass = await processNumberAt(layout.fatMass);
    const fatPercent = layout === CARD ? await processNumberAt(CARD.fatPercent) : (same?.fat ?? null);
    if (weight === null) throw new UnreadableError();
    // 결과지에 함께 적힌 다른 날과 크게 다르면 잘못 읽은 것으로 보고 다시 확인하게 한다
    const processIsFar = (field: 'weight' | 'muscle' | 'fat', value: number | null) => {
      const values = history.flatMap((reading) => reading[field] ?? []);
      return value === null || Math.abs(value / processMedian(values) - 1) > (field === 'fat' ? 0.3 : 0.15);
    };
    const calculated = processFatPercent(weight, fatMass);
    const latest: InbodyReading = {
      date,
      weight,
      muscle,
      fatField: 'fatMass',
      fat: fatMass,
      // 따로 읽은 체지방률과 계산한 값이 다르면 둘 중 하나를 잘못 읽은 것이다
      isDoubtful:
        calculated === null ||
        fatPercent === null ||
        Math.abs(calculated - fatPercent) > 0.2 ||
        muscle === null ||
        (history.length > 0 && (processIsFar('weight', weight) || processIsFar('muscle', muscle))),
    };

    const past = history
      // 하루에 여러 번 쟀으면 마지막 것만 남긴다
      .filter((reading, index) => reading.date !== date && !history.slice(index + 1).some((next) => next.date === reading.date))
      .map((reading) => ({
        ...reading,
        isDoubtful: (['weight', 'muscle', 'fat'] as const).some((field) => processIsFar(field, reading[field])),
      }))
      .reverse();

    return { readings: [latest, ...past], previewUrl: processCrop(layout.preview, 1, 0).toDataURL() };
  } finally {
    await worker.terminate();
  }
};
