# המרוץ לתואר 🎓

משחק ריצה תחרותי בדפדפן על התואר הראשון המורחב במדעי המידע ויישומי בינה מלאכותית. רצים מהיום הראשון ללימודים ועד טקס הסיום, אוספים את קורסי התואר ומתחמקים ממכשולים. המטרה: להגיע לטקס עם 128 נ"ז.

כולם רצים באותו מסלול בדיוק, ולכן לוח המובילים משווה ביכולת ולא במזל.

- **משך משחק מלא:** 130 שניות (6 סמסטרים של 20 שניות וטקס של 10)
- **ניקוד מרבי:** 3360
- **מכשירים:** מחשב (חיצים ימינה ושמאלה) וטלפון (הקשה על צד המסך)
- **השהיה:** כפתור ⏸, מקש Esc, או מעבר ללשונית אחרת

החוקים המלאים, המסכים והנתונים מופיעים ב-[`PRD.md`](PRD.md).

## מבנה הפרויקט

```
public/                  כל קובצי המשחק. רק התיקייה הזו מתפרסמת
  index.html             ארבעת המסכים: פתיחה, משחק, סיום, לוח מובילים
  css/style.css          עיצוב למחשב ולטלפון
  js/content.js          כל הטקסטים, השלבים, הקורסים והמכשולים
  js/track.js            בניית המסלול הקבוע
  js/game.js             לוגיקת המשחק: תנועה, איסוף, פגיעות וניקוד
  js/render.js           ציור המשחק על Canvas
  js/audio.js            מוזיקה וצלילים, נוצרים בדפדפן בלי קובצי שמע
  js/main.js             מסכים, קלט ולולאת המשחק
  js/leaderboard.js      כניסה אנונימית, שמירת תוצאה ולוח מובילים
  js/firebase-config.js  הגדרות ה-Web של Firebase
tools/check-track.mjs    בדיקת המסלול (לא מתפרסם)
firebase.json            הגדרות Hosting ו-Firestore
.firebaserc              מזהה הפרויקט ב-Firebase
firestore.rules          כללי האבטחה של לוח המובילים
```

אין framework ואין שלב בנייה: HTML, CSS ו-JavaScript רגילים. את Firebase SDK הדפדפן טוען כמודולים מ-`www.gstatic.com`, ואת הגופן Rubik מ-Google Fonts. אם הגופן לא נטען, המשחק משתמש בגופן המערכת.

העיצוב משתמש בפלטת הצבעים של בר-אילן (ירוק, לבן מנטה, תכלת וזהב), בלי הלוגו של האוניברסיטה.

## בדיקת המסלול

הסקריפט מריץ את לוגיקת המשחק האמיתית בלי דפדפן ובודק שהמסלול זהה בכל פעם, שאפשר להגיע ל-128 נ"ז ול-3360 נקודות ולא לעבור אותם, ושתמיד יש נתיב פתוח שאפשר להגיע אליו:

```bash
node tools/check-track.mjs
```

צריך Node.js בגרסה 22 ומעלה. ב-Google Cloud Shell הוא כבר מותקן.

## פרסום דרך Google Cloud Shell

הכול נעשה בדפדפן. לא מתקינים שום דבר במחשב.

### שלב א: הכנה חד-פעמית ב-Firebase Console

נכנסים ל-[Firebase Console](https://console.firebase.google.com) ובוחרים בפרויקט **the-information-science-race**.

1. **כניסה אנונימית:** בתפריט **Build → Authentication** לוחצים **Get started**. בלשונית **Sign-in method** בוחרים **Anonymous**, מפעילים ושומרים.
2. **מסד נתונים:** בתפריט **Build → Firestore Database** לוחצים **Create database**.
   - בוחרים מיקום, למשל `eur3 (europe-west)`. אי אפשר לשנות את המיקום אחר כך.
   - בוחרים **Start in production mode**. כללי האבטחה של המשחק יחליפו את כללי ברירת המחדל בפרסום.

### שלב ב: פתיחת Cloud Shell

1. פותחים את [shell.cloud.google.com](https://shell.cloud.google.com), מחוברים לאותו חשבון Google של פרויקט Firebase.
2. אם מופיעה בקשת הרשאה, מאשרים.

### שלב ג: הורדת הקוד

המאגר פרטי, ולכן צריך אסימון גישה של GitHub לקריאה בלבד:

1. ב-GitHub נכנסים ל-**Settings → Developer settings → Personal access tokens → Fine-grained tokens** ולוחצים **Generate new token**.
2. תחת **Repository access** בוחרים **Only select repositories** ואת המאגר `the-information-science-race`.
3. תחת **Permissions → Repository permissions** נותנים ל-**Contents** הרשאת **Read-only**.
4. בוחרים תוקף קצר, יוצרים את האסימון ומעתיקים אותו.

ב-Cloud Shell מריצים:

```bash
git clone https://github.com/martin-grimberg/the-information-science-race.git
```

כשמתבקשים, מזינים את שם המשתמש ב-GitHub, ובמקום סיסמה מדביקים את האסימון.

אחר כך עוברים לתיקיית הפרויקט:

```bash
cd the-information-science-race
```

> **חלופה בלי אסימון:** בעמוד המאגר ב-GitHub לוחצים **Code → Download ZIP**. ב-Cloud Shell לוחצים על תפריט שלוש הנקודות ← **Upload** ומעלים את הקובץ. אחר כך מריצים `unzip` על הקובץ ונכנסים לתיקייה שנוצרה.

הפרסום משתמש בקוד שנמצא בענף הנוכחי. אחרי המיזוג ל-`main`, `git clone` מוריד את `main` כברירת מחדל.

### שלב ד: התחברות ל-Firebase

```bash
npx -y firebase-tools@latest login --no-localhost
```

הפקודה מציגה קישור. פותחים אותו, מתחברים, מעתיקים את הקוד שמתקבל ומדביקים אותו בחזרה ב-Cloud Shell.

### שלב ה: בדיקה ופרסום

בודקים שהמסלול תקין:

```bash
node tools/check-track.mjs
```

מפרסמים את המשחק ואת כללי האבטחה:

```bash
npx -y firebase-tools@latest deploy --only hosting,firestore:rules --project the-information-science-race
```

בסוף הפקודה מופיעה כתובת המשחק:

**https://the-information-science-race.web.app**

### שלב ו: בדיקה אחרי הפרסום

1. פותחים את הכתובת במחשב, משחקים סיבוב ובודקים שמופיע "התוצאה נשמרה בלוח המובילים".
2. פותחים את הכתובת בטלפון ובודקים שהתוצאה מהמחשב מופיעה בלוח המובילים.
3. משחקים בטלפון ובודקים שהשורה שלכם מודגשת בלוח.

### עדכון אחרי שינויים

בתיקיית הפרויקט ב-Cloud Shell מושכים את הקוד החדש:

```bash
git pull
```

ואז מריצים שוב את פקודת ה-`deploy` משלב ה. האסימון של GitHub יידרש שוב אם פג תוקפו.

## אבטחה ופרטיות

- נשמרים רק כינוי, תוצאה (ניקוד, נ"ז, שלב, זמן) ומזהה אנונימי. ליד שדה הכינוי כתוב "בחרו כינוי, לא שם מלא".
- `firestore.rules` מתיר קריאה רק למשתמש מחובר (גם אנונימי), וכתיבה רק למסמך של המשתמש עצמו, עם חמשת השדות בלבד ובטווחים המותרים. עדכון מתקבל רק אם הניקוד גבוה מהקודם. מחיקה וכל נתיב אחר חסומים.
- ההגדרות ב-`firebase-config.js` אינן סודיות: הן נשלחות לכל דפדפן ממילא, וההגנה היא בכללי האבטחה. מפתח של Service Account הוא סודי, ואסור לשמור אותו במאגר.
- **המלצה (לא חובה):** ב-[Google Cloud Console](https://console.cloud.google.com/apis/credentials) אפשר להגביל את מפתח ה-API של הדפדפן לכתובות `the-information-science-race.web.app/*` ו-`the-information-science-race.firebaseapp.com/*`.

**מגבלה ידועה:** הניקוד מחושב בדפדפן, ולכן משתמש טכני יכול לשלוח ניקוד מזויף בתוך הטווח המותר. מניעה מלאה דורשת חישוב בשרת, והיא מחוץ להיקף הפרויקט.
