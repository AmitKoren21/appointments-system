# מערכת לניהול תורים

מערכת Web לקביעת תורים לעסקים קטנים שנותנים שירות לפי זמן: קליניקות, מספרות, קוסמטיקאיות ועוד.
פרויקט גמר במסלול הנדסת תוכנה, מה"ט.

- **עסקים** נרשמים ומתחברים עם אימייל וסיסמה, ומנהלים עובדים, שירותים, לקוחות ותורים. כל עסק רואה רק את הנתונים שלו.
- **לקוחות** לא צריכים חשבון: הם קובעים תור בדף ההזמנה של העסק (`/book/<שם-העסק>`) עם שם מלא וטלפון.
- לכל **עובד** יש יומן משלו, והלקוח בוחר אצל מי לקבוע.
- המערכת **מונעת תורים חופפים** אצל אותו עובד, גם כששני לקוחות מזמינים את אותה שעה באותו רגע.
- **דוחות** לבעל העסק: הכנסות לפי חודש, שירותים מבוקשים, שיעור ביטולים ותפוסה של כל עובד.

## טכנולוגיות

Node.js ו-Express בצד השרת, PostgreSQL כמסד נתונים, React עם ספריית הרכיבים MUI בצד הלקוח (JavaScript עם JSX, ו-Vite לפיתוח ולבנייה),
bcrypt להצפנת סיסמאות ו-JWT להתחברות.

## הרצה

```bash
pnpm install
cp server/.env.example server/.env    # לעדכן את פרטי מסד הנתונים ואת JWT_SECRET
cp client/.env.example client/.env    # API_PORT = אותו מספר כמו PORT של השרת
pnpm db:init            # רק בפעם הראשונה: מוחק את כל הנתונים במסד ויוצר טבלאות ועסק לדוגמה
pnpm db:demo            # לא חובה: מוסיף לעסק הדוגמה עובדים, לקוחות ותורים, בלי למחוק כלום
pnpm db:migrate         # אחרי git pull: מעדכן את מבנה הטבלאות בלי למחוק נתונים
pnpm dev                # מצב פיתוח עם Vite: לפתוח http://localhost:5173
pnpm start              # בנייה והרצה רגילה: http://localhost:3002
```

ההעלאה ל-Vercel מוסברת ב-[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) (עוד לא בוצעה).

כניסה לעסק לדוגמה: `demo@example.com` / `123456`. דף ההזמנה שלו: `/book/demo`.

## תיעוד

| קובץ | תוכן |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | מבנה המערכת, התחברות, בדיקת חפיפה, i18n |
| [docs/API.md](docs/API.md) | כל נקודות הקצה של ה-API |
| [docs/DATABASE.md](docs/DATABASE.md) | הטבלאות והקשרים ביניהן |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | התקנה, משתני סביבה ופתרון תקלות |
| [docs/ROADMAP.md](docs/ROADMAP.md) | החלטות, מה בוצע ומה הלאה |
| [docs/TEST-PLAN.md](docs/TEST-PLAN.md) | תוכנית בדיקות ידניות |
| [docs/CHALLENGES.md](docs/CHALLENGES.md) | בעיות, החלטות ופתרונות (לספר הפרויקט ולמצגת) |
| [CLAUDE.md](CLAUDE.md) ו-`.claude/rules/` | הנחיות ותקנים ל-Claude Code |
