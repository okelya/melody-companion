# Melody Companion

אפליקציית companion לדמות D&D של Melody.

## מה יש בפנים

- דף דמות מהיר: HP, Temp HP, AC, Bardic Inspiration, Spell Slots
- College of Glamour features
- Spellbook מסונן וחיפוש
- יומן סשנים עם סיכום, רגעים אייקוניים, Loot וציטוטים
- מעקב NPCs ומה Melody חושבת עליהם
- חוטי עלילה פתוחים / פתורים
- Voice Notes דרך המיקרופון
- Export / Import של כל הדאטה הטקסטואלי כ־JSON
- Export של סיכומי סשנים ל־TXT
- מובייל + דסקטופ
- PWA בסיסי להתקנה למסך הבית

## איפה המידע נשמר

כרגע האפליקציה היא Local First:

- מידע טקסטואלי: `localStorage`
- הקלטות: `IndexedDB`

כלומר אין צורך בבסיס נתונים כדי להתחיל לעבוד. המידע נשאר בדפדפן ובמכשיר שבו השתמשת.

חשוב: ניקוי נתוני דפדפן ימחק את המידע המקומי. לכן מומלץ לבצע Export JSON מדי פעם.

## העלאה ל־GitHub

1. צרי repository חדש.
2. העלי את כל הקבצים שבתיקייה הזאת לשורש ה־repository.
3. commit + push.

אין build step ואין dependencies.

## העלאה ל־Vercel

1. ב־Vercel בחרי Add New Project.
2. חברי את ה־GitHub repository.
3. Framework Preset: `Other`.
4. Root Directory: ברירת מחדל.
5. Build Command: להשאיר ריק.
6. Output Directory: להשאיר ריק.
7. Deploy.

מכיוון ש־Vercel מגיש את האפליקציה ב־HTTPS, הקלטת המיקרופון אמורה לעבוד בדפדפנים תומכים לאחר אישור הרשאת מיקרופון.

## סנכרון בין מכשירים

ה־UI בנוי כך שאפשר להחליף את שכבת השמירה בהמשך בלי לשנות את כל האפליקציה.

המלצה לפרויקט הבא:

- Google Sheets + Apps Script אם רוצים משהו פשוט ונגיש.
- Supabase אם רוצים sync אמיתי, auth והקלטות בענן.

GitHub מתאים מצוין לאחסון הקוד ולגיבויים. הוא פחות מתאים למסד נתונים שמתעדכן אחרי כל קליק, כי כל שינוי דורש commit דרך API ועלול גם להפעיל deployment חדש.

## הערה על Voice Notes

ה־JSON export לא כולל את קבצי האודיו עצמם. לכל Voice Note יש כפתור הורדה נפרד.
