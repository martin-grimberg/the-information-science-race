// כל הטקסטים, השלבים, הקורסים והמכשולים של המשחק.
// מקור האמת: PRD.md. אין להוסיף או להמציא קורסים.

export const SCORING = {
  pointsPerCredit: 10,
  prereqBonus: 20,
  summary: 25,
  finishBonus: 500,
  perEnergyLeft: 100,
  maxScore: 3360,
  maxCredits: 128,
  countedSeminars: 3,
};

export const RULES = {
  startEnergy: 3,
  invulnerableSeconds: 1,
  semesterSeconds: 20,
  examSeconds: 5,
  ceremonySeconds: 10,
  examSpeedFactor: 1.2,
  // מהירות בסיסית לכל סמסטר, ביחידות מסלול לשנייה
  semesterSpeeds: [3.0, 3.3, 3.6, 3.9, 4.2, 4.5],
  ceremonySpeed: 3.0,
  summariesPerSemester: [7, 7, 7, 7, 6, 6], // 40 בסך הכול
  coffeesPerSemester: 1, // 6 בסך הכול
  trackSeed: 20262027, // זרע קבוע: המסלול זהה לכולם
};

// שבעת שלבי המסע. צבעים: שמיים/רקע, מסלול, קווי נתיבים
export const STAGES = [
  {
    name: "שנה א', סמסטר א",
    short: "א' / סמ' א",
    obstacles: [
      { label: "מערכת שעות", icon: "📅" },
      { label: "חניה", icon: "🚗" },
    ],
    theme: { bg: "#bfe3ff", road: "#e9f2e3", lane: "#b7c9ad", edge: "#7fb069" },
  },
  {
    name: "שנה א', סמסטר ב",
    short: "א' / סמ' ב",
    obstacles: [
      { label: "שגיאת קומפילציה", icon: "⚠️" },
      { label: "מועד ב'", icon: "📝" },
    ],
    theme: { bg: "#d6ecff", road: "#e4e8ef", lane: "#b3bccb", edge: "#6c7a91" },
  },
  {
    name: "שנה ב', סמסטר א",
    short: "ב' / סמ' א",
    obstacles: [
      { label: "עומס קורסים", icon: "📚" },
      { label: "עבודה קבוצתית", icon: "👥" },
    ],
    theme: { bg: "#fff3c4", road: "#f3e6d0", lane: "#d4bf9a", edge: "#a0794b" },
  },
  {
    name: "שנה ב', סמסטר ב",
    short: "ב' / סמ' ב",
    obstacles: [
      { label: "באג לפני הגשה", icon: "🐛" },
      { label: "צ'טבוט שממציא תשובות", icon: "🤖" },
    ],
    theme: { bg: "#ffd9a8", road: "#f6e2cc", lane: "#d9b48c", edge: "#c27a3a" },
  },
  {
    name: "שנה ג', סמסטר א",
    short: "ג' / סמ' א",
    obstacles: [
      { label: "מתקפת סייבר", icon: "💀" },
      { label: "השרת נפל", icon: "🔥" },
    ],
    theme: { bg: "#6b5b95", road: "#3d3a5c", lane: "#5f5a8a", edge: "#f2c14e" },
  },
  {
    name: "שנה ג', סמסטר ב",
    short: "ג' / סמ' ב",
    obstacles: [
      { label: "סמינריון", icon: "📖" },
      { label: "הגשת פרויקט גמר", icon: "⏰" },
    ],
    theme: { bg: "#1f2340", road: "#2b3054", lane: "#454b7d", edge: "#8ea8ff" },
  },
  {
    name: "טקס הסיום",
    short: "טקס הסיום",
    obstacles: [],
    theme: { bg: "#120f2e", road: "#2a1f4f", lane: "#5b3f8f", edge: "#ffd166" },
  },
];

// סוגי קלפים וצבעיהם
export const CARD_TYPES = {
  dept: { label: null, color: "#2b6cb0", text: "#ffffff" },
  seminar: { label: "סמינריון", color: "#b7791f", text: "#ffffff" },
  general: { label: "קורס כללי", color: "#2c7a7b", text: "#ffffff" },
  worlds: { label: "קורס עולמות", color: "#805ad5", text: "#ffffff" },
};

// קורסי המחלקה לפי סמסטר. prereqs: מזהים של קורסים קודמים
export const SEMESTER_COURSES = [
  [
    { id: "arch", name: "מבנה המחשב ומערכות הפעלה", credits: 2 },
    { id: "mathai", name: "יסודות מתמטיים ל-AI", credits: 2 },
    { id: "prog", name: "יסודות התכנות", credits: 4 },
    { id: "db", name: "מבוא למסדי נתונים", credits: 4 },
    { id: "socdb", name: "מאגרי מידע במדעי החברה", credits: 2 },
    { id: "netpsy", name: "פסיכולוגיה של האינטרנט", credits: 2 },
  ],
  [
    { id: "advprog", name: "תכנות מתקדם", credits: 2, prereqs: ["prog"] },
    { id: "advdb", name: "מסדי נתונים מתקדמים", credits: 4, prereqs: ["db"] },
    { id: "web", name: "מבוא לבניית אתרים", credits: 2 },
    { id: "ds", name: "מבנה נתונים", credits: 2 },
    { id: "law", name: "אינפורמטיקה משפטית ו-AI", credits: 2 },
    { id: "advmath", name: "מתמטיקה מתקדמת ל-AI", credits: 2, prereqs: ["mathai"] },
    { id: "ucd", name: "תכנון מבוסס משתמש", credits: 2 },
  ],
  [
    { id: "fs", name: "מבוא ל-Full Stack", credits: 4, prereqs: ["web", "advdb", "advprog"] },
    { id: "py", name: "תכנות בפייתון", credits: 2, prereqs: ["prog"] },
    { id: "hci", name: "אינטראקציית אדם-מחשב", credits: 2, prereqs: ["ucd"] },
    { id: "bots", name: "פיתוח צ'טבוטים", credits: 4 },
    { id: "bi", name: "BI and Data Visualization", credits: 2 },
    { id: "bigdata", name: "ביג דאטה ו-NoSQL", credits: 2, prereqs: ["db"] },
    { id: "xr", name: "מציאות מורחבת (XR)", credits: 2 },
    { id: "net", name: "תקשורת מחשבים", credits: 2 },
    { id: "lead", name: "מנהיגות וממשל בעידן ה-AI", credits: 2 },
  ],
  [
    { id: "advfs", name: "Full Stack מתקדם", credits: 4, prereqs: ["fs"] },
    { id: "stats", name: "סטטיסטיקה ושיטות מחקר", credits: 2 },
    { id: "ai", name: "מבוא לבינה מלאכותית", credits: 2 },
    { id: "robots", name: "רובוטים וחברה", credits: 2 },
    { id: "appai", name: "Applied AI", credits: 2, prereqs: ["py"] },
    { id: "lowcode", name: "אוטומציות ב-Low Code", credits: 2 },
  ],
  [
    { id: "sec", name: "מבוא לאבטחת מידע וסייבר", credits: 2, prereqs: ["py", "net"] },
    { id: "mkt", name: "מבוא לשיווק דיגיטלי", credits: 2 },
    { id: "devops", name: "ניהול קוד ו-DevOps", credits: 2, prereqs: ["py", "bigdata"] },
    { id: "infosci", name: "מבוא למדעי המידע", credits: 2 },
    { id: "projA", name: "פרויקט גמר א", credits: 2 },
  ],
  [
    { id: "advsec", name: "אבטחת מידע וסייבר מתקדמים", credits: 2, prereqs: ["sec"] },
    { id: "ci", name: "מבוא למודיעין תחרותי", credits: 2 },
    { id: "projB", name: "פרויקט גמר ב", credits: 2 },
    { id: "method", name: "יישומים מתודולוגיים במדעי המידע", credits: 2 },
    { id: "cloud", name: "מחשוב ענן", credits: 2, prereqs: ["net", "py"] },
    { id: "unity", name: "AI אינטראקטיבית ב-Unity", credits: 2, prereqs: ["advprog"] },
    { id: "innov", name: "חדשנות ויזמות בעידן ה-AI", credits: 2 },
    { id: "pim", name: "ניהול מידע אישי", credits: 2 },
  ],
];

// חמשת הסמינריונים (2 נ"ז כל אחד): 2 בשנה ג' סמסטר א, 3 בשנה ג' סמסטר ב
export const SEMINARS = [
  { id: "sem1", name: "כיווני מחקר באינטרנט", semester: 4 },
  { id: "sem2", name: "מבוא לרשתות מורכבות", semester: 4 },
  { id: "sem3", name: "Applied AI Speech Processing", semester: 5 },
  { id: "sem4", name: "אתיקה ובינה מלאכותית", semester: 5 },
  { id: "sem5", name: "סוגיות עכשוויות בטכנולוגיות חדשות", semester: 5 },
];

// קורסים כלליים וקורסי עולמות לפי סמסטר (2 נ"ז כל אחד)
export const GENERAL_PER_SEMESTER = [1, 1, 0, 1, 1, 0];
export const WORLDS_PER_SEMESTER = [2, 2, 0, 2, 3, 1];

// מסך החוקים. preview: מה לצייר ליד ההסבר
export const RULES_SCREEN = [
  { preview: "controls", title: "שליטה", text: "במחשב: חיצים ימינה ושמאלה. בטלפון: הקשה על הצד הימני או השמאלי של המסך." },
  { preview: "course", title: "קורס", text: "10 נקודות לכל נ\"ז. קורס של 4 נ\"ז גדול ובולט יותר ושווה 40. קורס שהוחמץ לא חוזר." },
  { preview: "prereq", title: "בונוס דרישות קדם", text: "קורס שכל דרישות הקדם שלו כבר נאספו שווה עוד 20 נקודות." },
  { preview: "summary", title: "סיכום של חבר", text: "25 נקודות. יש 40 לאורך המסלול." },
  { preview: "coffee", title: "קפה", text: "מגן מפני הפגיעה הבאה. אפשר להחזיק כוס אחת בכל רגע." },
  { preview: "obstacle", title: "מכשולים", text: "מתחילים עם 3 יחידות אנרגיה. כל פגיעה מורידה אחת, ואחריה שנייה של חסינות." },
  { preview: "exams", title: "תקופת מבחנים", text: "ב-5 השניות האחרונות של כל סמסטר הריצה מהירה יותר והמכשולים צפופים יותר." },
  { preview: "finish", title: "טקס הסיום", text: "הגעה לטקס: 500 נקודות ועוד 100 לכל יחידת אנרגיה שנשארה. עם 128 נ\"ז: סיום בהצטיינות!" },
];

export const TEXTS = {
  title: "המרוץ לתואר",
  subtitle: "מדעי המידע ויישומי בינה מלאכותית",
  instructions: [
    "רצים מהיום הראשון ועד טקס הסיום, ואוספים 128 נ\"ז.",
    "מחליפים נתיב: חיצים במחשב, הקשה על צד המסך בטלפון.",
    "קורס שכל דרישות הקדם שלו נאספו שווה בונוס. ☕ מגן מפגיעה אחת.",
  ],
  nicknameLabel: "כינוי",
  nicknameHint: "בחרו כינוי, לא שם מלא",
  nicknameError: "כינוי צריך להיות באורך 2 עד 16 תווים",
  start: "מתחילים ללמוד",
  howToPlay: "איך משחקים?",
  rulesTitle: "איך משחקים",
  rulesIntro: "רצים מהיום הראשון ועד טקס הסיום. הדמות רצה לבד, ואתם רק מחליפים נתיב.",
  go: "יוצאים לדרך!",
  leaderboard: "לוח המובילים",
  back: "חזרה",
  again: "עוד סיבוב",
  hudScore: "ניקוד",
  hudCredits: "נ\"ז",
  exams: "תקופת מבחנים!",
  examsSub: "מהר יותר וצפוף יותר",
  extraSeminar: "סמינריון נוסף – לא נספר",
  paused: "המשחק מושהה",
  resume: "ממשיכים",
  pause: "השהיה",
  endHonors: "סיום בהצטיינות! 🎓",
  endFinished: "הגעתם לטקס הסיום! 🎓",
  endOut: "נגמרה האנרגיה",
  endScore: "ניקוד",
  endCredits: "נ\"ז שנצברו",
  endStage: "הגעתם עד",
  endBest: "שיא אישי",
  saving: "שומרים את התוצאה…",
  saved: "התוצאה נשמרה בלוח המובילים",
  notBetter: "השיא הקודם שלך גבוה יותר ונשאר בלוח",
  notSaved: "אין חיבור כרגע. אפשר לשחק, אבל התוצאה לא נשמרה",
  boardLoading: "טוענים…",
  boardEmpty: "עוד אין תוצאות. היו הראשונים!",
  boardOffline: "אין חיבור כרגע, ולכן לא ניתן להציג את הלוח",
  boardRank: "#",
  boardName: "כינוי",
  boardScore: "ניקוד",
  boardCredits: "נ\"ז",
  summary: "סיכום של חבר",
  coffee: "קפה",
  prereqToast: "בונוס דרישות קדם!",
  collected: "נאסף:",
  shieldToast: "הקפה הציל אותך!",
};
