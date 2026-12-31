const crests = {
  beginner: <><path d="M38 26V14" stroke="white" strokeWidth="4"/><circle cx="38" cy="12" r="6"/></>,
  novice: <path d="M21 28Q7 1 28 15L38 24 48 15Q69 1 55 28Z"/>,
  intermediate: <path d="M20 30L17 9 34 21H42L59 9 56 30Z"/>,
  advanced: <path d="M23 27Q15 9 32 17Q32 0 46 14Q63 9 53 27Z"/>,
  expert: <path d="M23 26L7 16 14 34 24 37M53 26L69 16 62 34 52 37M38 4L47 18 38 28 29 18Z"/>,
  master: <path d="M20 26L15 9 29 16 38 3 47 16 61 9 56 26Z"/>,
};

export default function BotPortrait({ bot }) {
  const crest = bot.base || bot.id;
  const sharp = crest === "expert" || crest === "master";
  return <svg className="bot-avatar" viewBox="0 0 76 76" aria-hidden="true">
    <circle cx="38" cy="38" r="38" fill={bot.color}/>
    <path d="M9 76Q11 57 38 57T67 76" fill="#152238"/>
    <g fill="#ffda83">{crests[crest]}</g>
    <rect x="9" y="33" width="58" height="16" rx="6" fill="#a6bcd1"/>
    <rect x="14" y="21" width="48" height="40" rx={sharp ? 9 : 17} fill="#f1f7fc"/>
    <rect x="18" y="28" width="40" height="23" rx="10" fill="#112038"/>
    <g fill="#90f9fa">
      {sharp ? <path d="M23 35L34 39V43H27ZM53 35L42 39V43H49Z"/> :
        <><ellipse cx="29" cy="39" rx="3.5" ry="5"/><ellipse cx="47" cy="39" rx="3.5" ry="5"/></>}
    </g>
    <path d={sharp ? "M34 56H42" : "M33 54Q38 59 43 54"} stroke="#314460" strokeWidth="2" fill="none" strokeLinecap="round"/>
    <path d="M31 64L38 71 45 64" fill={bot.color}/>
  </svg>;
}
