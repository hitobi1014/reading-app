type Props = {
  className: string;
  /** 레벨 7에 목도리, 16에 베레모, 25에 망토를 더한다 */
  level?: number;
  /** 두 팔을 벌리고 웃는 모습 */
  isHappy?: boolean;
};

const Head = ({ isHappy = false }: { isHappy?: boolean }) => (
  <g className="raccoon-head">
    <ellipse cx="68" cy="52" rx="24" ry="24" fill="#40303B" />
    <ellipse cx="172" cy="52" rx="24" ry="24" fill="#40303B" />
    <ellipse cx="69" cy="55" rx="13" ry="13" fill="#C48E7C" />
    <ellipse cx="171" cy="55" rx="13" ry="13" fill="#C48E7C" />
    <path
      d="M120 34C170 34 194 64 198 98L212 118L197 121L202 134L184 135C168 152 146 158 120 158C94 158 72 152 56 135L38 134L43 121L28 118L42 98C46 64 70 34 120 34Z"
      fill="#9A7560"
    />
    <path d="M120 34C106 34 104 50 110 74C114 88 126 88 130 74C136 50 134 34 120 34Z" fill="#7F5D4B" />
    <path d="M60 86C70 66 98 64 108 84C100 78 76 78 60 86Z" fill="#F6E6D2" />
    <path d="M180 86C170 66 142 64 132 84C140 78 164 78 180 86Z" fill="#F6E6D2" />
    <path d="M112 92C104 78 72 80 58 102C48 118 58 134 76 132C94 130 114 112 112 92Z" fill="#40303B" />
    <path d="M128 92C136 78 168 80 182 102C192 118 182 134 164 132C146 130 126 112 128 92Z" fill="#40303B" />
    <path
      d="M120 100C138 100 156 118 156 134C156 150 140 156 120 156C100 156 84 150 84 134C84 118 102 100 120 100Z"
      fill="#F6E6D2"
    />
    {isHappy ? (
      <>
        <path
          d="M76 108Q86 95 97 107M143 107Q154 95 164 108"
          fill="none"
          stroke="#FFF3E0"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ) : (
      <g className="raccoon-eyes">
        <ellipse cx="87" cy="106" rx="10.5" ry="11.5" fill="#FFF7EA" />
        <ellipse cx="89" cy="107" rx="7" ry="8.5" fill="#251B26" />
        <ellipse cx="91" cy="103.5" rx="2.4" ry="2.8" fill="#fff" />
        <path d="M75 101C79 92 95 92 99 101C93 98 81 98 75 101Z" fill="#40303B" />
        <ellipse cx="153" cy="106" rx="10.5" ry="11.5" fill="#FFF7EA" />
        <ellipse cx="151" cy="107" rx="7" ry="8.5" fill="#251B26" />
        <ellipse cx="149" cy="103.5" rx="2.4" ry="2.8" fill="#fff" />
        <path d="M141 101C145 92 161 92 165 101C159 98 147 98 141 101Z" fill="#40303B" />
      </g>
    )}
    <path d="M110 114C110 108 130 108 130 114C130 121 124 125 120 125C116 125 110 121 110 114Z" fill="#251B26" />
    <ellipse cx="117" cy="113" rx="3.5" ry="1.8" fill="#fff" opacity=".55" />
    {isHappy ? (
      <>
        <path d="M106 132Q120 138 134 132Q133 150 120 150Q107 150 106 132Z" fill="#7A2C3C" />
        <ellipse cx="120" cy="146" rx="7" ry="4" fill="#F08C8C" />
      </>
    ) : (
      <>
        <path
          d="M120 125V131M108 131Q114 138 120 131Q126 138 132 131"
          fill="none"
          stroke="#251B26"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="87" cy="107" r="17" fill="#fff" fillOpacity=".1" stroke="#FFC36B" strokeWidth="3" />
        <circle cx="153" cy="107" r="17" fill="#fff" fillOpacity=".1" stroke="#FFC36B" strokeWidth="3" />
        <path
          d="M104 105Q120 98 136 105"
          fill="none"
          stroke="#FFC36B"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    )}
  </g>
);

export const Raccoon = ({ className, level = 1, isHappy = false }: Props) => (
  <svg viewBox="0 0 240 260" role="img" aria-label="책방지기 너구리 단추" className={className}>
    <ellipse cx="120" cy="249" rx="70" ry="7" fill="#000" opacity=".18" />
    <g className="raccoon-tail">
      <path d="M158 226C204 236 236 204 226 160C222 138 200 134 192 152C186 170 184 188 156 196Z" fill="#9A7560" />
      <path d="M226 160C222 138 200 134 192 152C190 160 188 166 186 171C200 178 216 176 228 170Z" fill="#40303B" />
      <path d="M176 187C192 198 212 200 223 194C218 206 210 215 200 220C184 214 172 204 166 193Z" fill="#7F5D4B" />
    </g>
    <ellipse cx="96" cy="246" rx="21" ry="8.5" fill="#40303B" />
    <ellipse cx="146" cy="246" rx="21" ry="8.5" fill="#40303B" />
    {level >= 25 && <path d="M88 150C50 168 36 214 40 246H200C204 214 190 168 152 150Z" fill="#4B3A73" />}
    <path d="M82 146C60 178 60 226 82 242H158C180 226 180 178 158 146Z" fill="#9A7560" />
    <path d="M158 146C180 178 180 226 158 242H142C162 222 162 178 146 148Z" fill="#7F5D4B" />
    <path d="M84 168H156C166 192 166 222 154 240H86C74 222 74 192 84 168Z" className="fill-apron" />
    <path
      d="M88 170L98 148M152 170L142 148"
      fill="none"
      className="stroke-apron"
      strokeWidth="7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="99" y="196" width="42" height="24" rx="6" className="fill-apron-pocket" />
    <path d="M112 190H122V206L117 201L112 206Z" fill="#FFC36B" />
    {isHappy && (
      <>
        <g className="raccoon-wave" style={{ transformOrigin: '84px 176px' }}>
          <path
            d="M84 176C54 178 28 168 16 146"
            fill="none"
            stroke="#9A7560"
            strokeWidth="21"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse cx="14" cy="142" rx="13" ry="13" fill="#40303B" />
        </g>
        <g className="raccoon-wave" style={{ transformOrigin: '156px 176px', animationDirection: 'alternate-reverse' }}>
          <path
            d="M156 176C186 178 212 168 224 146"
            fill="none"
            stroke="#7F5D4B"
            strokeWidth="21"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse cx="226" cy="142" rx="13" ry="13" fill="#40303B" />
        </g>
      </>
    )}
    <Head isHappy={isHappy} />
    {level >= 7 && (
      <>
        <path d="M74 150C98 166 142 166 166 150L170 164C142 182 98 182 70 164Z" fill="#B8474A" />
        <path d="M136 168L156 164L160 200L142 204Z" fill="#9A3A3E" />
        <path d="M144 196L158 193" stroke="#FFF3DC" strokeWidth="4" />
      </>
    )}
    {level >= 16 && (
      <g className="raccoon-head">
        <path d="M66 46C66 18 100 6 132 8C168 10 184 28 176 46C146 34 96 34 66 46Z" fill="#7A2E3A" />
        <path d="M66 46C96 34 146 34 176 46L174 52C146 42 98 42 68 52Z" fill="#5E222C" />
        <path d="M124 9L128 0" stroke="#5E222C" strokeWidth="5" strokeLinecap="round" />
      </g>
    )}
    {level >= 25 && <circle cx="90" cy="166" r="8" fill="#FFC36B" stroke="#8C6230" strokeWidth="2.5" />}
    {!isHappy && (
      <>
        <path
          d="M162 172C178 186 178 206 168 218"
          fill="none"
          stroke="#7F5D4B"
          strokeWidth="21"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <ellipse cx="167" cy="220" rx="12" ry="11" fill="#40303B" />
        <path
          d="M78 172C58 182 48 190 44 200"
          fill="none"
          stroke="#9A7560"
          strokeWidth="21"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <ellipse cx="43" cy="203" rx="12" ry="11" fill="#40303B" />
        <path d="M43 206V214" fill="none" stroke="#8C6230" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M31 216H55L51 210H35Z" fill="#8C6230" />
        <rect x="31" y="216" width="24" height="26" rx="4" fill="#FFE3A3" />
        <g className="raccoon-flame">
          <ellipse cx="43" cy="230" rx="6" ry="8" fill="#FF9E3D" />
          <ellipse cx="43" cy="232" rx="3" ry="4.5" fill="#FFF6D6" />
        </g>
        <rect x="29" y="240" width="28" height="5" rx="2" fill="#8C6230" />
      </>
    )}
  </svg>
);

/** 작은 버튼에 넣는 얼굴. 눈길을 끌지 않게 움직이지 않는다 */
export const RaccoonFace = ({ className }: { className: string }) => (
  <svg viewBox="24 24 192 138" aria-hidden="true" className={`**:animate-none! ${className}`}>
    <Head />
  </svg>
);
