// Public pages get HTML metadata at build time and on client navigation.
// IDs, sign-in callbacks and query strings never become part of a title.
export const pages = {
  "/play/clock": ["Chess Clock", "Use two timers for over-the-board chess with optional increments.", "शतरंज घड़ी", "दो खिलाड़ियों के लिए शतरंज की घड़ी।"],
  "/watch/engines": ["Engine Matches", "Watch two Stockfish engines play and study their moves.", "इंजन मुकाबले", "दो शतरंज इंजनों का मुकाबला देखें।"],
  "/watch/events": ["Events and Streamers", "Watch live tournament boards and approved chess broadcasts.", "इवेंट और स्ट्रीमर", "लाइव टूर्नामेंट और शतरंज प्रसारण देखें।"],
  "/community/news": ["Chess News", "Read announcements from Chess Master.", "शतरंज समाचार", "चेस मास्टर की घोषणाएँ पढ़ें।"],
  "/community/players": ["Players and Ratings", "Find a player and compare Chess Master bullet, blitz and rapid rankings.", "खिलाड़ी और रेटिंग", "चेस मास्टर की रैंकिंग देखें।"],
  "/learn/glossary": ["Chess Glossary", "Search chess rules, tactics and endgame terms.", "शतरंज शब्दावली", "शतरंज के नियम और शब्द समझें।"],
  "/community/leagues": ["Weekly Chess Leagues", "Follow weekly rated game points, division standings and promotions.", "साप्ताहिक लीग", "साप्ताहिक अंक और लीग तालिका देखें।"],
  "/": ["Play Chess Online, Solve Puzzles and Learn", "Play a friend, practise against eight computer opponents, solve daily puzzles and learn chess with interactive lessons.", "ऑनलाइन शतरंज खेलें, पहेलियाँ हल करें और सीखें", "दोस्त से खेलें, आठ कंप्यूटर खिलाड़ियों के साथ अभ्यास करें, रोज़ की पहेलियाँ सुलझाएँ और शतरंज सीखें।"],
  "/play": ["Play Chess", "Play on one board, invite a friend or choose Daily Chess or Chess960.", "शतरंज खेलें", "एक बोर्ड पर खेलें, दोस्त को बुलाएँ या दैनिक शतरंज और चेस960 में से चुनें।"],
  "/play/computer": ["Play Chess Against the Computer", "Choose from eight Stockfish levels, pick your colour and practise with hints and move review.", "कंप्यूटर से शतरंज खेलें", "आठ कंप्यूटर खिलाड़ियों में से चुनें, रंग तय करें और संकेतों के साथ अभ्यास करें।"],
  "/play/online": ["Play Online", "Find a chess opponent or create a casual invitation to play a friend online.", "ऑनलाइन खेलें", "प्रतिद्वंद्वी खोजें या दोस्त को ऑनलाइन शतरंज खेलने के लिए आमंत्रित करें।"],
  "/play/daily": ["Daily Chess", "Play correspondence chess with one, three or seven days per move.", "दैनिक शतरंज", "हर चाल के लिए एक, तीन या सात दिन चुनकर खेलें।"],
  "/play/960": ["Play Chess960", "Explore 960 starting positions and practise castling on a shared board.", "चेस960 खेलें", "960 शुरुआती स्थितियों से खेलें और कैसलिंग का अभ्यास करें।"],
  "/analysis": ["Chess Analysis Board", "Import PGN or FEN, edit a position, replay moves and export your analysis.", "शतरंज विश्लेषण बोर्ड", "PGN या FEN लाएँ, स्थिति बदलें और चालों की समीक्षा करें।"],
  "/puzzles": ["Chess Puzzles and Daily Challenges", "Train tactics by theme and difficulty, solve the daily puzzle or practise against the clock.", "शतरंज की पहेलियाँ", "विषय और कठिनाई चुनें, आज की पहेली सुलझाएँ या समयबद्ध अभ्यास करें।"],
  "/learn": ["Learn Chess", "Study openings, checkmates and endgames with interactive chess lessons, hints and practice positions.", "शतरंज सीखें", "पाठ और अभ्यास की मदद से खेल की शुरुआत, मात और अंतिम चरण सीखें।"],
  "/watch": ["Watch Live Chess", "Follow live chess games and see the players’ moves and clocks.", "लाइव शतरंज देखें", "चल रहे खेलों में खिलाड़ियों की चालें और घड़ियाँ देखें।"],
  "/community": ["Chess Community", "Find players, join chess clubs and explore rankings and tournaments.", "शतरंज समुदाय", "खिलाड़ी खोजें, क्लब से जुड़ें और रैंकिंग व टूर्नामेंट देखें।"],
  "/community/arena": ["Arena Tournaments", "Join a timed chess arena and earn points before the tournament ends.", "एरीना टूर्नामेंट", "समयबद्ध टूर्नामेंट में खेलें और अंक अर्जित करें।"],
  "/community/swiss": ["Swiss Tournaments", "Join a Swiss chess tournament and track rounds, pairings and standings.", "स्विस टूर्नामेंट", "स्विस टूर्नामेंट के दौर, जोड़ियाँ और अंक तालिका देखें।"],
  "/fair-play": ["Fair Play", "Read the rules for fair games, respectful chat and reporting concerns.", "निष्पक्ष खेल", "निष्पक्ष खेल, शिष्ट बातचीत और शिकायत के नियम पढ़ें।"],
  "/privacy": ["Privacy", "Learn what account and game data Chess Master uses and what you can control.", "गोपनीयता", "जानें कि आपके खाते और खेल की जानकारी कैसे इस्तेमाल होती है।"],
  "/terms": ["Terms of Use", "Read the terms for playing, learning and sharing content on Chess Master.", "उपयोग की शर्तें", "खेलने, सीखने और सामग्री साझा करने की शर्तें पढ़ें।"],
  "/contact": ["Contact Support", "Get help with a game, an account issue or a privacy question.", "सहायता से संपर्क करें", "खेल, खाते या गोपनीयता से जुड़े सवालों में सहायता लें।"],
};

const privatePages = {
  "/membership": ["Membership", "सदस्यता"],
  "/learn/classroom": ["Coaches and Classroom", "कोच और कक्षा"],
  "/community/players": ["Player profile", "खिलाड़ी प्रोफ़ाइल"],
  "/community/vote": ["Vote Chess", "वोट शतरंज"],
  "/profile/achievements": ["Achievements and Streaks", "उपलब्धियाँ"],
  "/community/blogs": ["Chess Blogs", "शतरंज ब्लॉग"],
  "/community/forums": ["Chess Forums", "शतरंज चर्चा"],
  "/community/simul": ["Simultaneous Chess", "एक साथ कई बाज़ियाँ"],
  "/play/odds": ["Odds Chess", "कम मोहरों वाली शतरंज"],
  "/profile/insights": ["Player Insights", "खेल के आँकड़े"],
  "/library": ["My Library", "मेरा संग्रह"],
  "/archive": ["Game Archive", "खेल संग्रह"],
  "/beta": ["Beta Feedback", "बीटा फ़ीडबैक"],
  "/admin": ["Administration", "प्रशासन"],
  "/profile": ["Profile", "प्रोफ़ाइल"],
  "/profile/history": ["Game History", "खेल का इतिहास"],
  "/delete-account": ["Account Deletion", "खाता हटाएँ"],
};

export function metadata(pathname, language = "en") {
  const path = pathname.replace(/\/+$/, "") || "/";
  const hi = language === "hi";
  const page = Object.hasOwn(pages, path) ? pages[path] : null;
  const section = path.startsWith("/community/players/") ? "/community/players" :
    path.startsWith("/library/") ? "/library" :
    path.startsWith("/profile/history/") ? "/profile/history" :
    Object.hasOwn(privatePages, path) ? path : null;
  const heading = page ? page[hi ? 2 : 0] : section ? privatePages[section][hi ? 1 : 0] : hi ? "शतरंज" : "Chess";
  return {
    title: heading + " | Chess Master",
    description: page ? page[hi ? 3 : 1] : hi ? "चेस मास्टर पर अपना खेल जारी रखें।" : "Continue your game or manage your Chess Master account.",
    robots: page ? "index,follow" : "noindex,follow",
  };
}
