/** 여러 줄로 된 목록의 모양. 카드 안에서는 테두리가 겹치지 않게 카드 너비에 맞춰 줄만 긋는다 */
export const LIST_CLASS =
  'divide-y rounded-md border bg-card in-data-[slot=card]:-mx-4 in-data-[slot=card]:rounded-none in-data-[slot=card]:border-x-0 in-data-[slot=card]:border-b-0';

/** 카드 맨 아래에서 더 볼 곳으로 가는 줄 */
export const CARD_LINK_CLASS =
  '-mx-4 -mb-4 flex min-h-13 items-center justify-between gap-3 border-t px-4 text-muted-foreground outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3';
