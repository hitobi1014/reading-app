import type { ReactNode } from 'react';

const BOOKS = [
  { x: 0, width: 9, height: 28, color: '#6FA287' },
  { x: 24, width: 8, height: 27, color: '#F3E3CF' },
  { x: 47, width: 8, height: 23, color: '#E9B44C' },
  { x: 56, width: 9, height: 23, color: '#F3E3CF' },
  { x: 66, width: 8, height: 25, color: '#6FA287' },
  { x: 75, width: 8, height: 31, color: '#F3E3CF' },
  { x: 84, width: 9, height: 22, color: '#F3E3CF' },
  { x: 94, width: 11, height: 28, color: '#C2703F' },
  { x: 106, width: 11, height: 30, color: '#8E6BB8' },
  { x: 118, width: 8, height: 31, color: '#F3E3CF' },
  { x: 127, width: 11, height: 23, color: '#F3E3CF' },
  { x: 139, width: 8, height: 31, color: '#C2703F' },
  { x: 148, width: 13, height: 34, color: '#5C86C9' },
  { x: 162, width: 13, height: 27, color: '#5C86C9' },
  { x: 176, width: 9, height: 33, color: '#8E6BB8' },
  { x: 186, width: 11, height: 30, color: '#E9B44C' },
  { x: 198, width: 13, height: 26, color: '#F3E3CF' },
  { x: 212, width: 8, height: 30, color: '#E9B44C' },
  { x: 221, width: 11, height: 24, color: '#E9B44C' },
];

const STACK = [
  { color: '#C2703F', width: 118, left: 7 },
  { color: '#5C86C9', width: 102, left: 23 },
  { color: '#E9B44C', width: 124, left: 1 },
  { color: '#6FA287', width: 96, left: 20 },
  { color: '#D86F7E', width: 112, left: 5 },
  { color: '#8E6BB8', width: 90, left: 24 },
  { color: '#F3E3CF', width: 106, left: 11 },
  { color: '#3F7F8C', width: 84, left: 25 },
];

type Props = {
  bookCount?: number;
  /** 오늘 할 것을 모두 끝내 등불이 밝은지 */
  isBright?: boolean;
  /** 오른쪽에 서 있는 단추 */
  children: ReactNode;
};

export const BookshopScene = ({ bookCount = 0, isBright = false, children }: Props) => (
  <div className="relative h-36 overflow-hidden bg-wall">
    <svg width="100%" height="176" aria-hidden="true" className="absolute inset-x-0 bottom-0">
      <defs>
        {/* 화면이 넓어져도 책이 커지지 않고 옆으로 이어지게 한다 */}
        <pattern id="books" width="233" height="58" patternUnits="userSpaceOnUse">
          {BOOKS.map((book) => (
            <rect key={book.x} x={book.x} y={46 - book.height} width={book.width} height={book.height} rx="1" fill={book.color} />
          ))}
          <rect y="46" width="100%" height="6" className="fill-shelf" />
        </pattern>
      </defs>
      <rect width="100%" height="116" fill="url(#books)" />
      <rect width="100%" height="176" className="fill-veil" />
      <svg x="30%" className="overflow-visible">
        <path data-bright={isBright} d="M-22 52L-92 146H92L22 52Z" className="beam" />
        <path d="M0 0V26" strokeWidth="3" className="stroke-foreground" />
        <path d="M-28 53Q-26 24 0 24Q26 24 28 53Z" className="fill-lamp" />
        <ellipse cy="53" rx="28" ry="4" fill="#FFF0C9" />
      </svg>
      <rect y="146" width="100%" height="30" fill="#8A5A3C" />
      <rect y="146" width="100%" height="6" fill="#B57B50" />
      {/* 폰에서는 말풍선 아래에 들어가게 작은 책을 세 권씩 쌓는다 */}
      <g className="md:hidden">
        {STACK.map(({ color, width, left }, index) => (
          <g key={color} transform={`translate(${24 + left / 3 + Math.floor(index / 3) * 62} ${138 - (index % 3) * 8})`}>
            <g data-shown={index < bookCount} className="book">
              <rect width={width / 2.2} height="8" rx="1.5" fill={color} />
              <rect y="6" width={width / 2.2} height="2" rx="1" opacity=".15" />
            </g>
          </g>
        ))}
      </g>
      <svg x="30%" className="hidden overflow-visible md:block">
        {STACK.map(({ color, width, left }, index) => (
          <g key={color} transform={`translate(${left - 63} ${131 - index * 15})`}>
            <g data-shown={index < bookCount} className="book">
              <rect width={width} height="15" rx="2" fill={color} />
              <rect width="7" height="15" rx="2" fill="#fff" opacity=".25" />
              <rect y="12" width={width} height="3" rx="1" opacity=".15" />
            </g>
          </g>
        ))}
      </svg>
    </svg>
    <div className="absolute right-5 bottom-3">{children}</div>
  </div>
);
