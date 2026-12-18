# Translation review sheet (uz / ru)

Generated from `frontend/src/app/i18n/{en,uz,ru}.json`. **Every uz and ru text is a Claude draft** (decision P11-7) and has **not** been reviewed by a native speaker.

How to review: edit the `uz` / `ru` column (or send a corrected copy), keep `{{values}}` and `%1`-style slots unchanged (a test enforces this), then the texts are copied back into the JSON files. Uzbek is Latin script with `oʻ` / `gʻ`.

Keys: 502 (en) · 502 (uz) · 526 (ru). Russian has extra plural forms (`few`, `many`).


## achievements

| key | en | uz | ru |
|---|---|---|---|
| `COMEBACK.description` | Pass a quiz after rewatching the video. | Videoni qayta koʻrib, testdan oʻting. | Пройди тест после повторного просмотра видео. |
| `COMEBACK.title` | Never give up | Taslim boʻlmang | Не сдавайся |
| `COURSE_COMPLETE.description` | Complete a whole course. | Butun bir kursni tugating. | Заверши целый курс. |
| `COURSE_COMPLETE.title` | Course champion | Kurs chempioni | Чемпион курса |
| `FIRST_LESSON.description` | Watch your first lesson video. | Birinchi dars videosini koʻring. | Посмотри первое видео урока. |
| `FIRST_LESSON.title` | First steps | Birinchi qadamlar | Первые шаги |
| `FIRST_PROGRAM.description` | Solve your first Robo Maze level. | Robo labirintning birinchi darajasini yeching. | Пройди первый уровень Робо-лабиринта. |
| `FIRST_PROGRAM.title` | First program | Birinchi dastur | Первая программа |
| `FIRST_QUIZ.description` | Pass your first quiz. | Birinchi testdan oʻting. | Пройди свой первый тест. |
| `FIRST_QUIZ.title` | Quiz starter | Test boshlovchisi | Начало тестов |
| `FIRST_TRY.description` | Pass a quiz on your first attempt. | Testdan birinchi urinishda oʻting. | Пройди тест с первой попытки. |
| `FIRST_TRY.title` | Sharp mind | Oʻtkir aql | Острый ум |
| `FIVE_LESSONS.description` | Complete 5 lessons. | 5 ta darsni tugating. | Заверши 5 уроков. |
| `FIVE_LESSONS.title` | On a roll | Gʻayrat bilan | В ударе |
| `MAZE_MASTER.description` | Solve every Robo Maze level. | Robo labirintning barcha darajalarini yeching. | Пройди все уровни Робо-лабиринта. |
| `MAZE_MASTER.title` | Maze master | Labirint ustasi | Мастер лабиринта |
| `PERFECT_SCORE.description` | Score 100% on a quiz. | Testda 100% oling. | Набери 100% в тесте. |
| `PERFECT_SCORE.title` | Perfect score | Aʼlo natija | Идеальный результат |
| `STREAK_3.description` | Learn on 3 days in a row. | Ketma-ket 3 kun oʻqing. | Учись 3 дня подряд. |
| `STREAK_3.title` | Three in a row | Ketma-ket uch kun | Три дня подряд |

## auth

| key | en | uz | ru |
|---|---|---|---|
| `login.forgot` | Forgot your password? Ask your teacher to reset it. | Parolni unutdingizmi? Oʻqituvchingizdan uni tiklashni soʻrang. | Забыл пароль? Попроси учителя сбросить его. |
| `login.hidePassword` | Hide password | Parolni yashirish | Скрыть пароль |
| `login.introText` | Watch lessons, pass quizzes and earn XP on your coding adventure. | Darslarni tomosha qiling, testlardan oʻting va kodlash sarguzashtingizda XP yigʻing. | Смотри уроки, проходи тесты и зарабатывай XP в своём приключении с кодом. |
| `login.introTitle` | Ready to code? | Kodlashga tayyormisiz? | Готовы программировать? |
| `login.lead` | Use the username and password from your teacher. | Oʻqituvchingiz bergan login va paroldan foydalaning. | Используй логин и пароль, которые дал учитель. |
| `login.needsSignIn` | Please sign in to continue. | Davom etish uchun tizimga kiring. | Войдите, чтобы продолжить. |
| `login.password` | Password | Parol | Пароль |
| `login.passwordRequired` | Enter your password. | Parolingizni kiriting. | Введи свой пароль. |
| `login.showPassword` | Show password | Parolni koʻrsatish | Показать пароль |
| `login.submit` | Sign in | Kirish | Войти |
| `login.submitting` | Signing in… | Kirilmoqda… | Входим… |
| `login.title` | Sign in | Kirish | Вход |
| `login.username` | Username | Login | Логин |
| `login.usernameRequired` | Enter your username. | Loginingizni kiriting. | Введи свой логин. |

## avatar

| key | en | uz | ru |
|---|---|---|---|
| `label` | {{name}} avatar | {{name}} avatari | Аватар: {{name}} |
| `labelLevel` | {{name}} avatar, level {{level}} | {{name}} avatari, {{level}}-daraja | Аватар: {{name}}, уровень {{level}} |

## avatars

| key | en | uz | ru |
|---|---|---|---|
| `astronaut` | Astronaut | Kosmonavt | Космонавт |
| `cat` | Cat | Mushuk | Кот |
| `coder-boy` | Coder boy | Dasturchi bola | Программист |
| `coder-girl` | Coder girl | Dasturchi qiz | Программистка |
| `dragon` | Dragon | Ajdaho | Дракон |
| `fox` | Fox | Tulki | Лиса |
| `robot` | Robot | Robot | Робот |

## common

| key | en | uz | ru |
|---|---|---|---|
| `hours` | {{count}} h | {{count}} soat | {{count}} ч |
| `loading` | Loading… | Yuklanmoqda… | Загрузка… |
| `minutes` | {{count}} min | {{count}} daq | {{count}} мин |
| `tryAgain` | Try again | Qayta urinish | Попробовать ещё раз |

## courses

| key | en | uz | ru |
|---|---|---|---|
| `back` | All courses | Barcha kurslar | Все курсы |
| `completed` | Completed | Tugatilgan | Пройден |
| `content` | Course content | Kurs mazmuni | Содержание курса |
| `continue` | Continue | Davom etish | Продолжить |
| `courseProgress` | Course progress | Kurs jarayoni | Прогресс по курсу |
| `emptyNone` | No courses are available yet. Check back soon! | Hozircha kurslar yoʻq. Tez orada qaytib koʻring! | Курсов пока нет. Загляни скоро! |
| `emptyStarted` | You have not started a course yet. | Siz hali birorta kursni boshlamadingiz. | Ты ещё не начал ни одного курса. |
| `filter.all` | All courses | Barcha kurslar | Все курсы |
| `filter.label` | Which courses | Qaysi kurslar | Какие курсы |
| `filter.started` | Started | Boshlanganlar | Начатые |
| `finishFirst` | Finish {{courses}} first | Avval {{courses}} ni tugating | Сначала пройди: {{courses}} |
| `lessonCount.few` | — | — | {{count}} урока |
| `lessonCount.many` | — | — | {{count}} уроков |
| `lessonCount.one` | {{count}} lesson | {{count}} dars | {{count}} урок |
| `lessonCount.other` | {{count}} lessons | {{count}} dars | {{count}} урока |
| `lessonsDone` | {{done}} of {{total}} lessons completed | {{total}} darsdan {{done}} tasi tugatilgan | Пройдено уроков: {{done}} из {{total}} |
| `lessonsInModules` | {{lessons}} in {{modules}} | {{modules}} ichida {{lessons}} | {{lessons}} в {{modules}} |
| `lessonsOf` | {{done}} / {{total}} lessons | {{done}} / {{total}} dars | {{done}} / {{total}} уроков |
| `level.ADVANCED` | Advanced | Ilgʻor | Продвинутый |
| `level.BEGINNER` | Beginner | Boshlangʻich | Начальный |
| `level.INTERMEDIATE` | Intermediate | Oʻrta | Средний |
| `loadCourseFailed` | Could not load the course. | Kursni yuklab boʻlmadi. | Не удалось загрузить курс. |
| `loadFailed` | Could not load the courses. | Kurslarni yuklab boʻlmadi. | Не удалось загрузить курсы. |
| `loading` | Loading courses… | Kurslar yuklanmoqda… | Загружаем курсы… |
| `loadingCourse` | Loading course… | Kurs yuklanmoqda… | Загружаем курс… |
| `locked` | Locked | Yopiq | Закрыт |
| `module` | Module {{number}} | {{number}}-modul | Модуль {{number}} |
| `moduleCount.few` | — | — | {{count}} модуля |
| `moduleCount.many` | — | — | {{count}} модулей |
| `moduleCount.one` | {{count}} module | {{count}} modul | {{count}} модуль |
| `moduleCount.other` | {{count}} modules | {{count}} modul | {{count}} модуля |
| `notFound` | This course does not exist or is not available yet. | Bunday kurs yoʻq yoki hali mavjud emas. | Такого курса нет или он пока недоступен. |
| `prereqBlocked` | Finish these courses first | Avval shu kurslarni tugating | Сначала пройди эти курсы |
| `prereqNotDone` | Not finished yet | Hali tugatilmagan | Ещё не пройден |
| `prereqOpen` | Courses before this one | Bu kursdan oldingi kurslar | Курсы перед этим |
| `progress` | {{title}} progress | {{title}} — jarayon | Прогресс: {{title}} |
| `seeAll` | See all courses | Barcha kurslarni koʻrish | Смотреть все курсы |
| `startCourse` | Start course | Kursni boshlash | Начать курс |
| `startWith` | Start with | Shundan boshlang | Начни с |
| `state.AVAILABLE` | Ready to start | Boshlashga tayyor | Готов к началу |
| `state.COMPLETED` | Completed | Tugatilgan | Пройден |
| `state.LOCKED` | Locked | Yopiq | Закрыт |
| `state.QUIZ_LOCKED` | Rewatch needed | Qayta koʻrish kerak | Нужно пересмотреть |
| `state.VIDEO_IN_PROGRESS` | Watching | Koʻrilmoqda | Смотришь |
| `state.VIDEO_WATCHED` | Quiz next | Navbat testda | Дальше тест |
| `upNext` | Up next | Keyingisi | Дальше |

## dashboard

| key | en | uz | ru |
|---|---|---|---|
| `achievements.all` | All rewards | Barcha mukofotlar | Все награды |
| `achievements.empty` | Watch your first lesson video to earn your first badge! | Birinchi nishoningizni olish uchun birinchi dars videosini koʻring! | Посмотри первое видео урока, чтобы получить первый значок! |
| `achievements.title` | Recent achievements | Soʻnggi yutuqlar | Последние достижения |
| `allCaughtUp` | All caught up! | Hammasi bajarildi! | Всё пройдено! |
| `allCaughtUpText` | You have completed every lesson that is open to you. | Siz uchun ochiq barcha darslarni tugatdingiz. | Ты прошёл все доступные тебе уроки. |
| `board.empty` | No one is on this week's board yet — complete a lesson to be first! | Bu hafta reytingda hali hech kim yoʻq — dars tugatib, birinchi boʻling! | В рейтинге этой недели пока никого — пройди урок и стань первым! |
| `board.join` | Complete a lesson this week to join the board. | Reytingga qoʻshilish uchun bu hafta bitta dars tugating. | Пройди урок на этой неделе, чтобы попасть в рейтинг. |
| `board.seeAll` | See all | Hammasini koʻrish | Смотреть всех |
| `board.title` | This week's top | Bu haftaning eng yaxshilari | Лучшие этой недели |
| `browseCourses` | Browse courses | Kurslarni koʻrish | Смотреть курсы |
| `continue.continue` | Continue learning | Oʻqishni davom ettirish | Продолжить обучение |
| `continue.continueButton` | Continue | Davom etish | Продолжить |
| `continue.done` | {{done}} of {{total}} lessons done | {{total}} darsdan {{done}} tasi tugagan | Пройдено уроков: {{done}} из {{total}} |
| `continue.lesson` | Lesson {{number}} · {{title}} | {{number}}-dars · {{title}} | Урок {{number}} · {{title}} |
| `continue.meta` | {{minutes}} min video + quiz | {{minutes}} daqiqalik video + test | {{minutes}} мин видео + тест |
| `continue.progress` | {{course}} progress | {{course}} — jarayon | Прогресс: {{course}} |
| `continue.start` | Start learning | Oʻqishni boshlash | Начать обучение |
| `continue.startButton` | Start | Boshlash | Начать |
| `games.allSolved` | All {{total}} levels solved — well done! | Barcha {{total}} daraja yechildi — barakalla! | Все уровни ({{total}}) пройдены — молодец! |
| `games.blurb` | Guide Robo to the flag by snapping code blocks together. | Kod bloklarini yigʻib, Roboni bayroqqa olib boring. | Собирай блоки кода и проведи Робо к флажку. |
| `games.playLevel` | Play level {{number}} | {{number}}-darajani oʻynash | Играть: уровень {{number}} |
| `games.seeLevels` | See levels | Darajalarni koʻrish | Смотреть уровни |
| `games.solved` | {{completed}} of {{total}} levels solved | {{total}} darajadan {{completed}} tasi yechildi | Пройдено уровней: {{completed}} из {{total}} |
| `games.start` | Start playing | Oʻynashni boshlash | Начать игру |
| `games.title` | Robo Maze | Robo labirint | Робо-лабиринт |
| `greeting.afternoon` | Good afternoon | Xayrli kun | Добрый день |
| `greeting.evening` | Good evening | Xayrli kech | Добрый вечер |
| `greeting.morning` | Good morning | Xayrli tong | Доброе утро |
| `loadFailed` | Could not load your dashboard. | Bosh sahifani yuklab boʻlmadi. | Не удалось загрузить главную. |
| `loading` | Loading your dashboard… | Bosh sahifa yuklanmoqda… | Загружаем главную… |
| `loadingXp` | Loading your XP… | XP yuklanmoqda… | Загружаем твой XP… |
| `message.allDone` | You have finished every open lesson — amazing work! | Barcha ochiq darslarni tugatdingiz — ajoyib! | Ты прошёл все открытые уроки — отличная работа! |
| `message.first` | Your first lesson is ready — let’s start! | Birinchi darsingiz tayyor — boshlaymiz! | Твой первый урок готов — начнём! |
| `message.loading` | Let’s see where you left off. | Qayerda toʻxtaganingizni koʻramiz. | Посмотрим, где ты остановился. |
| `message.next` | Ready for the next step? Your lesson is waiting. | Keyingi qadamga tayyormisiz? Darsingiz kutyapti. | Готов к следующему шагу? Твой урок ждёт. |
| `message.soon` | New courses are on their way. | Yangi kurslar yoʻlda. | Новые курсы уже в пути. |
| `missions.done` | {{done}}/{{total}} done | {{done}}/{{total}} bajarildi | выполнено {{done}}/{{total}} |
| `missions.doneToday` | Done for today | Bugunga bajarildi | Выполнено на сегодня |
| `missions.notDone` | Not done yet | Hali bajarilmagan | Ещё не выполнено |
| `missions.reset` | New missions every day at midnight (Tashkent time). | Yangi vazifalar har kuni yarim tunda (Toshkent vaqti bilan). | Новые задания каждый день в полночь (по ташкентскому времени). |
| `missions.title` | Daily missions | Kunlik vazifalar | Задания дня |
| `myLevel` | My level | Mening darajam | Мой уровень |
| `noLessonsText` | Your teachers are preparing courses — check back soon. | Oʻqituvchilar kurslarni tayyorlamoqda — tez orada qaytib koʻring. | Учителя готовят курсы — загляни скоро. |
| `noLessonsYet` | No lessons to start yet | Boshlash uchun darslar hali yoʻq | Пока нет уроков для начала |
| `progressFailed` | Could not load your XP and missions. Refresh the page to try again. | XP va vazifalarni yuklab boʻlmadi. Qayta urinish uchun sahifani yangilang. | Не удалось загрузить XP и задания. Обнови страницу, чтобы попробовать снова. |
| `stats.coursesCompleted` | {{count}} completed | {{count}} tasi tugagan | завершено: {{count}} |
| `stats.coursesStarted` | Courses started | Boshlangan kurslar | Начато курсов |
| `stats.hours` | {{count}}h | {{count}} soat | {{count}} ч |
| `stats.label` | Learning statistics | Oʻqish statistikasi | Статистика обучения |
| `stats.lessonsCompleted` | Lessons completed | Tugatilgan darslar | Пройдено уроков |
| `stats.minutes` | {{count}}m | {{count}} daq | {{count}} мин |
| `stats.noQuizzes` | No quiz attempts yet | Hali test urinishlari yoʻq | Попыток теста пока нет |
| `stats.quizHint.few` | — | — | средний балл {{score}}% · {{count}} попытки |
| `stats.quizHint.many` | — | — | средний балл {{score}}% · {{count}} попыток |
| `stats.quizHint.one` | avg {{score}}% · {{count}} attempt | oʻrtacha {{score}}% · {{count}} urinish | средний балл {{score}}% · {{count}} попытка |
| `stats.quizHint.other` | avg {{score}}% · {{count}} attempts | oʻrtacha {{score}}% · {{count}} urinish | средний балл {{score}}% · {{count}} попытки |
| `stats.quizzesPassed` | Quizzes passed | Oʻtilgan testlar | Пройдено тестов |
| `stats.videosWatched` | Videos watched | Koʻrilgan videolar | Просмотрено видео |
| `stats.watchTime` | Watch time | Koʻrish vaqti | Время просмотра |

## errors

| key | en | uz | ru |
|---|---|---|---|
| `codes.ATTEMPT_SUBMITTED` | This attempt was already submitted. | Bu urinish allaqachon topshirilgan. | Эта попытка уже отправлена. |
| `codes.CONFLICT` | That did not work because something changed. Please reload and try again. | Nimadir oʻzgargani uchun bajarilmadi. Sahifani yangilab, qayta urinib koʻring. | Не получилось, потому что что-то изменилось. Обнови страницу и попробуй снова. |
| `codes.FORBIDDEN` | You are not allowed to do that. | Bunga ruxsat yoʻq. | Это действие недоступно. |
| `codes.INTERNAL_ERROR` | Something went wrong. Please try again. | Nimadir xato ketdi. Qaytadan urinib koʻring. | Что-то пошло не так. Попробуй ещё раз. |
| `codes.LESSON_LOCKED` | This lesson is still locked. | Bu dars hali yopiq. | Этот урок пока закрыт. |
| `codes.LEVEL_LOCKED` | Solve the previous level first. | Avval oldingi darajani yeching. | Сначала пройди предыдущий уровень. |
| `codes.NETWORK_ERROR` | We cannot reach CodeKids right now. Check your internet and try again. | Hozir CodeKids bilan aloqa oʻrnatib boʻlmadi. Internetni tekshirib, qaytadan urinib koʻring. | Сейчас не удаётся связаться с CodeKids. Проверь интернет и попробуй ещё раз. |
| `codes.NOT_FOUND` | We could not find that. | Topib boʻlmadi. | Мы не смогли это найти. |
| `codes.QUIZ_CHANGED` | This quiz was changed. Reload the lesson. | Test oʻzgartirilgan. Darsni qayta yuklang. | Тест изменили. Перезагрузи урок. |
| `codes.QUIZ_EMPTY` | This quiz is not ready yet. | Bu test hali tayyor emas. | Этот тест ещё не готов. |
| `codes.QUIZ_LOCKED` | All attempts of this round are used. Watch the video again to unlock new attempts. | Bu turdagi barcha urinishlar ishlatildi. Yangi urinishlar uchun videoni qayta koʻring. | Все попытки этого раунда использованы. Пересмотри видео, чтобы открыть новые попытки. |
| `codes.QUIZ_PASSED` | You already passed this quiz. | Siz bu testdan allaqachon oʻtgansiz. | Ты уже прошёл этот тест. |
| `codes.RATE_LIMITED` | You are doing that too fast. Please wait a moment and try again. | Juda tez harakat qilyapsiz. Biroz kutib, qaytadan urinib koʻring. | Ты делаешь это слишком быстро. Подожди немного и попробуй снова. |
| `codes.SERVICE_UNAVAILABLE` | CodeKids is busy right now. Please try again in a moment. | CodeKids hozir band. Birozdan keyin qayta urinib koʻring. | CodeKids сейчас занят. Попробуй через минуту. |
| `codes.SESSION_EXPIRED` | Your session ended. Please sign in again. | Seans tugadi. Iltimos, qaytadan kiring. | Сеанс завершён. Войди снова. |
| `codes.UNAUTHENTICATED` | Please sign in again. | Iltimos, qaytadan kiring. | Войди снова, пожалуйста. |
| `codes.VALIDATION_ERROR` | Something you entered is not right. Please check it and try again. | Kiritganingizda xato bor. Tekshirib, qaytadan urinib koʻring. | Что-то введено неверно. Проверь и попробуй ещё раз. |
| `codes.VIDEO_NOT_WATCHED` | Watch the lesson video first to unlock the quiz. | Testni ochish uchun avval dars videosini koʻring. | Сначала посмотри видео урока, чтобы открыть тест. |
| `generic` | Something went wrong. Please try again. | Nimadir xato ketdi. Qaytadan urinib koʻring. | Что-то пошло не так. Попробуй ещё раз. |
| `login.accountDisabled` | Your account is paused. Please ask your teacher for help. | Hisobingiz toʻxtatilgan. Oʻqituvchingizdan yordam soʻrang. | Твой аккаунт приостановлен. Попроси помощи у учителя. |
| `login.invalidCredentials` | That username or password is not right. Check them and try again. | Login yoki parol notoʻgʻri. Tekshirib, qaytadan urinib koʻring. | Логин или пароль неверный. Проверь их и попробуй ещё раз. |
| `login.network` | We cannot reach CodeKids right now. Check your internet and try again. | Hozir CodeKids bilan aloqa oʻrnatib boʻlmadi. Internetni tekshirib, qaytadan urinib koʻring. | Сейчас не удаётся связаться с CodeKids. Проверь интернет и попробуй ещё раз. |
| `login.rateLimited` | Too many tries. Take a short break and try again in a few minutes. | Juda koʻp urinish. Biroz dam oling va bir necha daqiqadan keyin qayta urinib koʻring. | Слишком много попыток. Сделай небольшой перерыв и попробуй через несколько минут. |
| `login.validation` | Please enter your username and password. | Login va parolni kiriting. | Введи логин и пароль. |

## language

| key | en | uz | ru |
|---|---|---|---|
| `label` | Language | Til | Язык |
| `switcher` | Choose the interface language | Interfeys tilini tanlang | Выберите язык интерфейса |

## leaderboard

| key | en | uz | ru |
|---|---|---|---|
| `allCourses` | All courses | Barcha kurslar | Все курсы |
| `courseBoard` | {{title}} · course board | {{title}} · kurs reytingi | {{title}} · рейтинг курса |
| `courseLegend` | Course | Kurs | Курс |
| `emptyText` | Complete a lesson to be the first on the leaderboard! | Reytingda birinchi boʻlish uchun bitta dars tugating! | Пройди урок, чтобы стать первым в рейтинге! |
| `emptyTitle` | No one is on this board yet | Bu reytingda hali hech kim yoʻq | В этом рейтинге пока никого нет |
| `first` | You're #1 — amazing! Keep learning to stay on top. | Siz #1 siz — ajoyib! Yuqorida qolish uchun oʻqishda davom eting. | Ты #1 — потрясающе! Продолжай учиться, чтобы остаться на вершине. |
| `gap.few` | — | — | Ещё {{count}} балла до места #{{rank}} |
| `gap.many` | — | — | Ещё {{count}} баллов до места #{{rank}} |
| `gap.one` | {{count}} more point to reach #{{rank}} | #{{rank}} ga yetish uchun yana {{count}} ball | Ещё {{count}} балл до места #{{rank}} |
| `gap.other` | {{count}} more points to reach #{{rank}} | #{{rank}} ga yetish uchun yana {{count}} ball | Ещё {{count}} балла до места #{{rank}} |
| `goCourses` | Go to my courses | Kurslarimga oʻtish | К моим курсам |
| `howScore` | How is my score calculated? | Ballim qanday hisoblanadi? | Как считаются мои баллы? |
| `howText` | Your Learning Score (0–1000) rewards good quiz results — especially on the first try — finished lessons and learning on many days. Rushing does not help: speed is not counted, and extra attempts lower the quality part. | Oʻrganish balingiz (0–1000) yaxshi test natijalarini — ayniqsa birinchi urinishda — tugatilgan darslarni va koʻp kunlik oʻqishni rag‘batlantiradi. Shoshilish foyda bermaydi: tezlik hisobga olinmaydi, qoʻshimcha urinishlar sifat qismini kamaytiradi. | Твои баллы обучения (0–1000) награждают хорошие результаты тестов — особенно с первой попытки, пройденные уроки и учёбу много дней. Спешка не помогает: скорость не считается, а лишние попытки снижают часть за качество. |
| `howTitle` | How ranking works | Reyting qanday ishlaydi | Как работает рейтинг |
| `joinCourse` | Complete a lesson in this course to join the board! | Reytingga qoʻshilish uchun bu kursda bitta dars tugating! | Пройди урок в этом курсе, чтобы попасть в рейтинг! |
| `joinPeriod` | Complete a lesson in this period to join the board! | Reytingga qoʻshilish uchun bu davrda bitta dars tugating! | Пройди урок в этом периоде, чтобы попасть в рейтинг! |
| `lead` | Learn carefully, come back often and climb the ranks with other CodeKids. | Diqqat bilan oʻrganing, tez-tez qaytib keling va boshqa CodeKids oʻquvchilari bilan birga yuqoriga koʻtariling. | Учись внимательно, заходи чаще и поднимайся в рейтинге вместе с другими CodeKids. |
| `loadFailed` | Could not load the leaderboard. | Reytingni yuklab boʻlmadi. | Не удалось загрузить рейтинг. |
| `loading` | Loading the leaderboard… | Reyting yuklanmoqda… | Загружаем рейтинг… |
| `onlyTop` | Only the top {{count}} so far. | Hozircha faqat eng yaxshi {{count}} ta. | Пока только лучшие {{count}}. |
| `part.badges` | Badges | Nishonlar | Значки |
| `part.badgesHint` | Badges you earned | Siz olgan nishonlar | Полученные тобой значки |
| `part.days` | Learning days | Oʻqish kunlari | Дни обучения |
| `part.daysHint` | Coming back regularly | Muntazam qaytib turish | Регулярное возвращение |
| `part.progress` | Progress | Jarayon | Прогресс |
| `part.progressHint.few` | — | — | Пройдено {{count}} урока |
| `part.progressHint.many` | — | — | Пройдено {{count}} уроков |
| `part.progressHint.one` | {{count}} lesson completed | {{count}} dars tugatilgan | Пройден {{count}} урок |
| `part.progressHint.other` | {{count}} lessons completed | {{count}} dars tugatilgan | Пройдено {{count}} урока |
| `part.quality` | Quiz quality | Test sifati | Качество тестов |
| `part.qualityHint` | Scores, and passing on the first try | Natijalar va birinchi urinishda oʻtish | Результаты и зачёт с первой попытки |
| `percentWeight` | {{percent}}% · weight {{weight}}% | {{percent}}% · ulushi {{weight}}% | {{percent}}% · вес {{weight}}% |
| `period.ALL_TIME` | All time | Butun vaqt | Всё время |
| `period.MONTH` | This month | Shu oy | Этот месяц |
| `period.WEEK` | This week | Shu hafta | Эта неделя |
| `periodLegend` | Period | Davr | Период |
| `podium` | Top 3 | Eng yaxshi 3 ta | Лучшие 3 |
| `podiumMeta` | {{score}} pts · Lv {{level}} | {{score}} ball · {{level}}-daraja | {{score}} б. · ур. {{level}} |
| `pointsLevel` | {{points}} points · Level {{level}} | {{points}} ball · {{level}}-daraja | {{points}} баллов · уровень {{level}} |
| `privacy` | Only your display name, avatar, level, XP, badges and score are shown to others. | Boshqalarga faqat koʻrinadigan ismingiz, avatar, daraja, XP, nishonlar va ballingiz koʻrsatiladi. | Другим показываются только твоё отображаемое имя, аватар, уровень, XP, значки и баллы. |
| `rank` | Rank {{rank}} | {{rank}}-oʻrin | Место {{rank}} |
| `rankOf` | of {{total}} | {{total}} dan | из {{total}} |
| `rankings` | Rankings | Reyting | Рейтинг |
| `rankingsFrom4` | Rankings from 4th place | 4-oʻrindan boshlab reyting | Рейтинг с 4-го места |
| `row.badges.few` | — | — | {{count}} значка |
| `row.badges.many` | — | — | {{count}} значков |
| `row.badges.one` | {{count}} badge | {{count}} nishon | {{count}} значок |
| `row.badges.other` | {{count}} badges | {{count}} nishon | {{count}} значка |
| `row.level` | Lv {{level}} | {{level}}-daraja | Ур. {{level}} |
| `row.points` | points | ball | баллов |
| `row.pts` | pts | ball | б. |
| `row.you` | (you) | (siz) | (ты) |
| `scope` | {{scope}} · {{students}} | {{scope}} · {{students}} | {{scope}} · {{students}} |
| `studentCount.few` | — | — | {{count}} ученика |
| `studentCount.many` | — | — | {{count}} учеников |
| `studentCount.one` | {{count}} student | {{count}} oʻquvchi | {{count}} ученик |
| `studentCount.other` | {{count}} students | {{count}} oʻquvchi | {{count}} ученика |
| `title` | Top learners | Eng yaxshi oʻquvchilar | Лучшие ученики |
| `yourPosition` | Your position | Sizning oʻrningiz | Твоя позиция |
| `yourPositionAria` | Your position | Sizning oʻrningiz | Твоя позиция |

## lesson

| key | en | uz | ru |
|---|---|---|---|
| `breadcrumb` | Breadcrumb | Joylashuv yoʻli | Хлебные крошки |
| `goCourses` | Go to my courses | Kurslarimga oʻtish | К моим курсам |
| `lessonN` | Lesson {{number}} | {{number}}-dars | Урок {{number}} |
| `loadFailed` | Could not load the lesson. | Darsni yuklab boʻlmadi. | Не удалось загрузить урок. |
| `loading` | Loading lesson… | Dars yuklanmoqda… | Загружаем урок… |
| `loadingVideo` | Loading video… | Video yuklanmoqda… | Загружаем видео… |
| `lockedCourse` | Complete “{{title}}” first. | Avval “{{title}}” ni tugating. | Сначала пройди «{{title}}». |
| `lockedCourseGeneric` | Finish the earlier courses first. | Avval oldingi kurslarni tugating. | Сначала пройди предыдущие курсы. |
| `lockedLesson` | Complete “{{title}}” first. | Avval “{{title}}” ni tugating. | Сначала пройди «{{title}}». |
| `lockedLessonGeneric` | Complete the previous lesson first. | Avval oldingi darsni tugating. | Сначала пройди предыдущий урок. |
| `lockedTitle` | This lesson is still locked. | Bu dars hali yopiq. | Этот урок пока закрыт. |
| `myCourses` | My Courses | Kurslarim | Мои курсы |
| `nextLocked` | Next: {{title}} (finish this lesson first) | Keyingi: {{title}} (avval shu darsni tugating) | Дальше: {{title}} (сначала пройди этот урок) |
| `noVideo` | This lesson has no video yet. | Bu darsda hali video yoʻq. | В этом уроке пока нет видео. |
| `notFound` | This lesson does not exist or is not available yet. | Bunday dars yoʻq yoki hali mavjud emas. | Такого урока нет или он пока недоступен. |
| `objectives` | In this lesson you will | Bu darsda siz | В этом уроке ты |
| `outline` | {{module}} lessons | {{module}} — darslar | {{module}} — уроки |
| `pager` | Lessons | Darslar | Уроки |
| `saveTrouble` | Your watching progress is not being saved right now. Check your internet connection — it will catch up by itself. | Koʻrish jarayoningiz hozir saqlanmayapti. Internetni tekshiring — u oʻzi yetib oladi. | Прогресс просмотра сейчас не сохраняется. Проверь интернет — он догонит сам. |
| `skipHint` | Skipping ahead doesn't count — only the parts you actually watch. | Oldinga oʻtkazish hisobga olinmaydi — faqat haqiqatan koʻrgan qismlaringiz. | Перемотка не считается — только те части, которые ты действительно посмотрел. |
| `videoWatched` | Video watched | Video koʻrildi | Видео просмотрено |
| `watchToUnlock` | Watch {{percent}}% of the video to unlock the quiz | Testni ochish uchun videoning {{percent}}% ini koʻring | Посмотри {{percent}}% видео, чтобы открыть тест |

## maze

| key | en | uz | ru |
|---|---|---|---|
| `allLevels` | All levels | Barcha darajalar | Все уровни |
| `backToLevels` | Back to levels | Darajalarga qaytish | Назад к уровням |
| `bestPossible` | best possible {{count}} | eng yaxshisi {{count}} | лучший результат: {{count}} |
| `block.if` | if %1 %2 do %3 | agar %1 %2 bajar %3 | если %1 %2 выполнить %3 |
| `block.ifElse` | if %1 %2 do %3 else %4 | agar %1 %2 bajar %3 aks holda %4 | если %1 %2 выполнить %3 иначе %4 |
| `block.ifElseTip` | Do the first blocks when the check is true, otherwise the second. | Shart toʻgʻri boʻlsa birinchi bloklarni, aks holda ikkinchisini bajaring. | Если проверка верна — первые блоки, иначе — вторые. |
| `block.ifTip` | Only do the blocks inside when the check is true. | Ichidagi bloklarni faqat shart toʻgʻri boʻlsa bajaring. | Выполнять блоки внутри, только если проверка верна. |
| `block.left` | left ↺ | chapga ↺ | налево ↺ |
| `block.move` | move forward | oldinga yur | шаг вперёд |
| `block.moveTip` | One step forward. | Bir qadam oldinga. | Один шаг вперёд. |
| `block.pathAhead` | path ahead | oldinda yoʻl | впереди путь |
| `block.pathLeft` | path on the left | chapda yoʻl | слева путь |
| `block.pathRight` | path on the right | oʻngda yoʻl | справа путь |
| `block.repeat` | repeat %1 times %2 %3 | %1 marta takrorla %2 %3 | повторить %1 раз %2 %3 |
| `block.repeatTip` | Do the blocks inside several times (1–10). | Ichidagi bloklarni bir necha marta bajaring (1–10). | Выполнить блоки внутри несколько раз (1–10). |
| `block.right` | right ↻ | oʻngga ↻ | направо ↻ |
| `block.start` | when Run is pressed | Ishga tushirilganda | когда нажат Запуск |
| `block.startTip` | Robo follows the blocks under this one. | Robo shu blok ostidagi bloklarga amal qiladi. | Робо выполняет блоки под этим. |
| `block.turn` | turn %1 | %1 bur | повернуть %1 |
| `block.turnTip` | Turn on the spot. | Joyida burilish. | Поворот на месте. |
| `block.until` | repeat until the flag %1 %2 | bayroqqacha takrorla %1 %2 | повторять до флажка %1 %2 |
| `block.untilTip` | Keep doing the blocks inside until Robo reaches the flag. | Robo bayroqqa yetguncha ichidagi bloklarni bajaravering. | Выполнять блоки внутри, пока Робо не дойдёт до флажка. |
| `block.wallAhead` | wall ahead | oldinda devor | впереди стена |
| `blockCount.few` | — | — | {{count}} блока |
| `blockCount.many` | — | — | {{count}} блоков |
| `blockCount.one` | {{count}} block | {{count}} blok | {{count}} блок |
| `blockCount.other` | {{count}} blocks | {{count}} blok | {{count}} блока |
| `checking` | Checking your solution… | Yechimingiz tekshirilmoqda… | Проверяем твоё решение… |
| `clearBlocks` | Clear all blocks | Barcha bloklarni tozalash | Убрать все блоки |
| `concept.conditions` | Conditions | Shartlar | Условия |
| `concept.loops` | Loops | Sikllar | Циклы |
| `concept.sequence` | Steps in order | Qadamlar tartibi | Шаги по порядку |
| `controls` | Run controls | Ishga tushirish tugmalari | Управление запуском |
| `editorLabel` | Block editor: drag blocks under “when Run is pressed” | Blok muharriri: bloklarni “Ishga tushirilganda” ostiga torting | Редактор блоков: перетащи блоки под «когда нажат Запуск» |
| `facing.E` | right | oʻngga | вправо |
| `facing.N` | up | yuqoriga | вверх |
| `facing.S` | down | pastga | вниз |
| `facing.W` | left | chapga | влево |
| `hint.crash` | Robo bumped into a wall. Try a turn before that step. | Robo devorga urildi. Shu qadamdan oldin burilishni sinab koʻring. | Робо врезался в стену. Попробуй поворот перед этим шагом. |
| `hint.empty` | Drag blocks from the left and snap them under “when Run is pressed”. | Bloklarni chapdan tortib, “Ishga tushirilganda” ostiga ulang. | Перетащи блоки слева и прикрепи их под «когда нажат Запуск». |
| `hint.goal` | Robo reached the flag! | Robo bayroqqa yetdi! | Робо дошёл до флажка! |
| `hint.limit` | Robo is going round in circles. Check what the loop does each time. | Robo aylanib yuribdi. Sikl har safar nima qilishini tekshiring. | Робо ходит по кругу. Проверь, что делает цикл каждый раз. |
| `hint.loose.few` | — | — | ({{count}} блока не прикреплены под «когда нажат Запуск» и не выполнились.) |
| `hint.loose.many` | — | — | ({{count}} блоков не прикреплены под «когда нажат Запуск» и не выполнились.) |
| `hint.loose.one` | ({{count}} block is not attached under “when Run is pressed” and did not run.) | ({{count}} ta blok “Ishga tushirilganda” ostiga ulanmagan va ishlamadi.) | ({{count}} блок не прикреплён под «когда нажат Запуск» и не выполнился.) |
| `hint.loose.other` | ({{count}} blocks are not attached under “when Run is pressed” and did not run.) | ({{count}} ta blok “Ishga tushirilganda” ostiga ulanmagan va ishlamadi.) | ({{count}} блока не прикреплены под «когда нажат Запуск» и не выполнились.) |
| `hint.stopped` | Robo stopped before the flag. Add more steps or turns. | Robo bayroqqa yetmay toʻxtadi. Koʻproq qadam yoki burilish qoʻshing. | Робо остановился перед флажком. Добавь шагов или поворотов. |
| `intro` | Snap code blocks together to guide Robo to the flag. Fewer blocks earn more stars. | Kod bloklarini yigʻib, Roboni bayroqqa olib boring. Bloklar qancha kam boʻlsa, yulduzlar shuncha koʻp. | Собирай блоки кода и проведи Робо к флажку. Чем меньше блоков, тем больше звёзд. |
| `kicker` | Robo Maze · Level {{number}} of {{total}} · {{concept}} | Robo labirint · {{total}} darajadan {{number}}-daraja · {{concept}} | Робо-лабиринт · Уровень {{number}} из {{total}} · {{concept}} |
| `levelLocked` | This level is still locked | Bu daraja hali yopiq | Этот уровень пока закрыт |
| `levels.maze-01.goal` | Help Robo reach the flag. Each "move" block takes one step forward. | Roboga bayroqqa yetishda yordam bering. Har bir “yur” bloki bir qadam oldinga yuradi. | Помоги Робо добраться до флажка. Каждый блок «шаг» делает один шаг вперёд. |
| `levels.maze-01.title` | First steps | Birinchi qadamlar | Первые шаги |
| `levels.maze-02.goal` | Robo can turn left and right. Turn at the corner to reach the flag. | Robo chapga va oʻngga burila oladi. Bayroqqa yetish uchun burchakda buriling. | Робо умеет поворачивать влево и вправо. Поверни на углу, чтобы добраться до флажка. |
| `levels.maze-02.title` | Round the corner | Burchak atrofida | За углом |
| `levels.maze-03.goal` | Plan each turn before you run the program. | Dasturni ishga tushirishdan oldin har bir burilishni rejalashtiring. | Спланируй каждый поворот, прежде чем запускать программу. |
| `levels.maze-03.title` | Left, right, left | Chap, oʻng, chap | Влево, вправо, влево |
| `levels.maze-04.goal` | A long way down the stairs. Do you notice a pattern? | Zinadan uzun yoʻl. Qonuniyatni payqayapsizmi? | Долгий спуск по лестнице. Замечаешь закономерность? |
| `levels.maze-04.title` | Staircase | Zina | Лестница |
| `levels.maze-05.goal` | Use "repeat" so you do not need seven "move" blocks. | Yettita “yur” blokiga hojat qolmasligi uchun “takrorla” dan foydalaning. | Используй «повторить», чтобы не ставить семь блоков «шаг». |
| `levels.maze-05.title` | Long corridor | Uzun yoʻlak | Длинный коридор |
| `levels.maze-06.goal` | Two straight lines and one turn — loops make it short. | Ikki toʻgʻri chiziq va bitta burilish — sikllar uni qisqa qiladi. | Две прямые и один поворот — циклы делают программу короткой. |
| `levels.maze-06.title` | Corner loop | Burchak sikli | Цикл в углу |
| `levels.maze-07.goal` | The staircase from level 4 — now put the repeating steps inside a loop. | 4-darajadagi zina — endi takrorlanuvchi qadamlarni sikl ichiga joylang. | Лестница из уровня 4 — теперь помести повторяющиеся шаги в цикл. |
| `levels.maze-07.title` | Stairs again | Yana zina | Снова лестница |
| `levels.maze-08.goal` | Go along, down and all the way back. | Oldinga, pastga va butun yoʻl ortga qaytib yuring. | Иди вперёд, вниз и всю дорогу назад. |
| `levels.maze-08.title` | There and back | U yoqqa va qaytib | Туда и обратно |
| `levels.maze-09.goal` | Too long to count! "Repeat until the flag" keeps going until Robo arrives. | Sanash uchun juda uzun! “Bayroqqacha takrorla” Robo yetib borguncha davom etadi. | Слишком длинно, чтобы считать! «Повторять до флажка» работает, пока Робо не придёт. |
| `levels.maze-09.title` | Until the flag | Bayroqqacha | До флажка |
| `levels.maze-10.goal` | If there is a wall ahead, turn. Otherwise, move. | Oldinda devor boʻlsa, buriling. Boʻlmasa, yuring. | Если впереди стена — поверни. Иначе — иди. |
| `levels.maze-10.title` | Turn at the wall | Devordan burilish | Поворот у стены |
| `levels.maze-11.goal` | This time the path bends to the left. | Bu safar yoʻl chapga egiladi. | В этот раз путь изгибается влево. |
| `levels.maze-11.title` | Look ahead | Oldinga qarang | Смотри вперёд |
| `levels.maze-12.goal` | Keep a hand on the right wall: if there is a path on the right, take it. | Qoʻlingizni oʻng devorda tuting: oʻngda yoʻl boʻlsa, oʻsha yoʻlga kiring. | Держись правой стены: если справа есть проход, иди туда. |
| `levels.maze-12.title` | Maze master | Labirint ustasi | Мастер лабиринта |
| `loadLevelFailed` | Could not load this level. | Bu darajani yuklab boʻlmadi. | Не удалось загрузить этот уровень. |
| `loadLevelsFailed` | Could not load the levels. | Darajalarni yuklab boʻlmadi. | Не удалось загрузить уровни. |
| `loadingLevel` | Loading level… | Daraja yuklanmoqda… | Загружаем уровень… |
| `loadingLevels` | Loading levels… | Darajalar yuklanmoqda… | Загружаем уровни… |
| `nextLevel` | Next level | Keyingi daraja | Следующий уровень |
| `problem.empty` | program: add at least one block | dastur: kamida bitta blok qoʻshing | программа: добавь хотя бы один блок |
| `problem.emptyDo` | {{where}}: put blocks inside “do” | {{where}}: “bajar” ichiga bloklar qoʻying | {{where}}: помести блоки внутрь «выполнить» |
| `problem.emptyLoop` | {{where}}: put blocks inside the loop | {{where}}: sikl ichiga bloklar qoʻying | {{where}}: помести блоки внутрь цикла |
| `problem.notAvailable` | {{where}}: the “{{block}}” block is not available in this level | {{where}}: “{{block}}” bloki bu darajada mavjud emas | {{where}}: блок «{{block}}» недоступен на этом уровне |
| `problem.notList` | {{where}}: must be a list of blocks | {{where}}: bloklar roʻyxati boʻlishi kerak | {{where}}: должен быть список блоков |
| `problem.repeatRange` | {{where}}: repeat 1–{{max}} times | {{where}}: 1–{{max}} marta takrorlang | {{where}}: повторять от 1 до {{max}} раз |
| `problem.tooDeep` | {{where}}: blocks are nested too deeply (at most {{max}}) | {{where}}: bloklar juda chuqur joylashgan (eng koʻpi {{max}}) | {{where}}: блоки вложены слишком глубоко (не больше {{max}}) |
| `problem.tooMany` | program: at most {{max}} blocks | dastur: eng koʻpi {{max}} ta blok | программа: не больше {{max}} блоков |
| `problem.unexpectedField` | {{where}}: unexpected field {{field}} | {{where}}: kutilmagan maydon {{field}} | {{where}}: неожиданное поле {{field}} |
| `problem.unknownBlock` | {{where}}: unknown block | {{where}}: nomaʼlum blok | {{where}}: неизвестный блок |
| `problem.unknownCondition` | {{where}}: unknown condition | {{where}}: nomaʼlum shart | {{where}}: неизвестное условие |
| `reset` | Reset | Boshidan | Сброс |
| `run` | Run | Ishga tushirish | Запуск |
| `saveFailed` | Could not save your result. Run it again. | Natijangizni saqlab boʻlmadi. Qayta ishga tushiring. | Не удалось сохранить результат. Запусти ещё раз. |
| `solved` | Level solved! | Daraja yechildi! | Уровень пройден! |
| `solvedAgain` | Solved again! | Yana yechildi! | Пройден снова! |
| `solvedOf` | {{completed}} of {{total}} levels solved | {{total}} darajadan {{completed}} tasi yechildi | Пройдено уровней: {{completed}} из {{total}} |
| `speed` | Speed | Tezlik | Скорость |
| `speedName.fast` | Fast | Tez | Быстро |
| `speedName.normal` | Normal | Oddiy | Обычно |
| `speedName.slow` | Slow | Sekin | Медленно |
| `starsOf3` | {{stars}} of 3 stars | 3 yulduzdan {{stars}} tasi | {{stars}} из 3 звёзд |
| `step` | Step | Qadam | Шаг |
| `summary` | {{completed}} of {{total}} levels solved · {{stars}} of {{maxStars}} stars | {{total}} darajadan {{completed}} tasi yechildi · {{maxStars}} yulduzdan {{stars}} tasi | Пройдено уровней: {{completed}} из {{total}} · звёзд: {{stars}} из {{maxStars}} |
| `threeStars` | Can you do it with {{blocks}} for 3 stars? | 3 yulduz uchun {{blocks}} bilan uddalay olasizmi? | Сможешь уложиться в {{blocks}} и получить 3 звезды? |
| `tileLocked` | Level {{number}}, {{title}}, locked | {{number}}-daraja, {{title}}, yopiq | Уровень {{number}}, {{title}}, закрыт |
| `tileOpen` | Level {{number}}, {{title}}, open | {{number}}-daraja, {{title}}, ochiq | Уровень {{number}}, {{title}}, открыт |
| `tileSolved` | Level {{number}}, {{title}}, solved with {{stars}} of 3 stars | {{number}}-daraja, {{title}}, 3 yulduzdan {{stars}} tasi bilan yechilgan | Уровень {{number}}, {{title}}, пройден на {{stars}} из 3 звёзд |
| `title` | Robo Maze | Robo labirint | Робо-лабиринт |
| `view` | Maze {{cols}} by {{rows}}. Robo is in column {{column}}, row {{row}}, facing {{facing}}. | Labirint {{cols}} × {{rows}}. Robo {{column}}-ustun, {{row}}-qatorda, {{facing}} qaragan. | Лабиринт {{cols}} на {{rows}}. Робо в столбце {{column}}, строке {{row}}, смотрит {{facing}}. |
| `viewCrash` | Maze {{cols}} by {{rows}}. Robo is in column {{column}}, row {{row}}, facing {{facing}}, bumped into a wall. | Labirint {{cols}} × {{rows}}. Robo {{column}}-ustun, {{row}}-qatorda, {{facing}} qaragan, devorga urildi. | Лабиринт {{cols}} на {{rows}}. Робо в столбце {{column}}, строке {{row}}, смотрит {{facing}}, врезался в стену. |
| `yourBest` | your best {{count}} | sizning eng yaxshingiz {{count}} | твой лучший: {{count}} |

## missions

| key | en | uz | ru |
|---|---|---|---|
| `COMPLETE_LESSON.title` | Complete a lesson | Darsni tugating | Заверши урок |
| `TAKE_QUIZ.title` | Take a quiz | Testdan oʻting | Пройди тест |
| `WATCH_VIDEO.title` | Watch a lesson video to the end | Dars videosini oxirigacha koʻring | Посмотри видео урока до конца |

## nav

| key | en | uz | ru |
|---|---|---|---|
| `courses` | My Courses | Kurslarim | Мои курсы |
| `dashboard` | Dashboard | Bosh sahifa | Главная |
| `games` | Coding Games | Kodlash oʻyinlari | Игры с кодом |
| `leaderboard` | Leaderboard | Reyting | Рейтинг |
| `profile` | My Profile | Profilim | Мой профиль |
| `rewards` | Rewards | Mukofotlar | Награды |

## navShort

| key | en | uz | ru |
|---|---|---|---|
| `courses` | Courses | Kurslar | Курсы |
| `dashboard` | Home | Bosh | Главная |
| `games` | Games | Oʻyinlar | Игры |
| `leaderboard` | Ranks | Reyting | Рейтинг |
| `profile` | Profile | Profil | Профиль |
| `rewards` | Rewards | Mukofot | Награды |

## pages

| key | en | uz | ru |
|---|---|---|---|
| `course` | Course | Kurs | Курс |
| `courses` | My Courses | Kurslarim | Мои курсы |
| `dashboard` | Dashboard | Bosh sahifa | Главная |
| `default` | CodeKids Academy | CodeKids Academy | CodeKids Academy |
| `games` | Coding Games | Kodlash oʻyinlari | Игры с кодом |
| `leaderboard` | Leaderboard | Reyting | Рейтинг |
| `lesson` | Lesson | Dars | Урок |
| `login` | Sign in | Kirish | Вход |
| `maze` | Robo Maze | Robo labirint | Робо-лабиринт |
| `profile` | My Profile | Profilim | Мой профиль |
| `rewards` | Rewards | Mukofotlar | Награды |

## profile

| key | en | uz | ru |
|---|---|---|---|
| `chooseAvatar` | Choose your avatar | Avatarni tanlang | Выбери аватар |
| `coursesCompleted` | Courses completed | Tugatilgan kurslar | Пройдено курсов |
| `findOne` | Find one to start | Boshlash uchun kurs toping | Найди курс, чтобы начать |
| `hint` | Want to change your name or password? Ask your teacher. | Ismingiz yoki parolingizni oʻzgartirmoqchimisiz? Oʻqituvchingizdan soʻrang. | Хочешь поменять имя или пароль? Попроси учителя. |
| `learningFailed` | Could not load your learning progress. Refresh the page to try again. | Oʻqish jarayoningizni yuklab boʻlmadi. Qayta urinish uchun sahifani yangilang. | Не удалось загрузить прогресс обучения. Обнови страницу, чтобы попробовать снова. |
| `levelBadges` | Level and badges | Daraja va nishonlar | Уровень и значки |
| `myBadges` | My badges | Nishonlarim | Мои значки |
| `myLearning` | My learning | Mening oʻqishim | Моё обучение |
| `noBadges` | No badges yet — watch your first lesson video to earn one. | Hozircha nishon yoʻq — birinchisini olish uchun birinchi dars videosini koʻring. | Значков пока нет — посмотри первое видео урока, чтобы получить первый. |
| `noCourses` | You have not started a course yet. | Siz hali birorta kursni boshlamadingiz. | Ты ещё не начал ни одного курса. |
| `rewardsFailed` | Could not load your level and badges. | Daraja va nishonlaringizni yuklab boʻlmadi. | Не удалось загрузить уровень и значки. |
| `saveFailed` | Could not save your avatar. Please try again. | Avatarni saqlab boʻlmadi. Qaytadan urinib koʻring. | Не удалось сохранить аватар. Попробуй ещё раз. |
| `saved` | Avatar saved! | Avatar saqlandi! | Аватар сохранён! |
| `saving` | Saving… | Saqlanmoqda… | Сохраняем… |
| `seeRewards` | See all rewards | Barcha mukofotlarni koʻrish | Смотреть все награды |
| `soon` | Avatar accessories are coming soon. | Avatar aksessuarlari tez orada paydo boʻladi. | Аксессуары для аватара скоро появятся. |

## quiz

| key | en | uz | ru |
|---|---|---|---|
| `attemptCount.few` | — | — | {{count}} попытки |
| `attemptCount.many` | — | — | {{count}} попыток |
| `attemptCount.one` | {{count}} attempt | {{count}} urinish | {{count}} попытка |
| `attemptCount.other` | {{count}} attempts | {{count}} urinish | {{count}} попытки |
| `attemptLoadFailed` | Could not load that attempt. | Bu urinishni yuklab boʻlmadi. | Не удалось загрузить эту попытку. |
| `attemptN` | Attempt {{number}} | {{number}}-urinish | Попытка {{number}} |
| `attemptsLabel` | Attempts in this round | Shu turdagi urinishlar | Попытки в этом раунде |
| `continueAttempt` | Continue attempt {{number}} | {{number}}-urinishni davom ettirish | Продолжить попытку {{number}} |
| `lastTry` | Last try: {{score}}%. | Oxirgi urinish: {{score}}%. | Прошлая попытка: {{score}}%. |
| `left` | {{count}} left | {{count}} ta qoldi | осталось {{count}} |
| `loadFailed` | Could not load the quiz. | Testni yuklab boʻlmadi. | Не удалось загрузить тест. |
| `loading` | Loading quiz… | Test yuklanmoqda… | Загружаем тест… |
| `locked` | Locked | Yopiq | Закрыт |
| `lockedText` | All attempts of the last round were used. Watch the lesson video again to unlock {{attempts}} new. | Oxirgi turdagi barcha urinishlar ishlatildi. {{attempts}} yangi urinishni ochish uchun dars videosini qayta koʻring. | Все попытки последнего раунда использованы. Посмотри видео урока ещё раз, чтобы открыть новые попытки: {{attempts}}. |
| `lockedTitle` | Quiz locked — rewatch the video | Test yopiq — videoni qayta koʻring | Тест закрыт — пересмотри видео |
| `notReady` | This quiz is not ready yet. | Bu test hali tayyor emas. | Этот тест ещё не готов. |
| `passed` | Passed | Oʻtdingiz | Пройден |
| `passedText` | This lesson is complete. Great work! | Bu dars tugadi. Ajoyib ish! | Урок завершён. Отличная работа! |
| `passedTitle` | Quiz passed · {{score}}% | Testdan oʻtdingiz · {{score}}% | Тест пройден · {{score}}% |
| `question.answered` | {{done}}/{{total}} answered | {{done}}/{{total}} javob berildi | отвечено {{done}}/{{total}} |
| `question.attemptOf` | Attempt {{number}} of {{total}} | {{total}} tadan {{number}}-urinish | Попытка {{number}} из {{total}} |
| `question.back` | Back | Orqaga | Назад |
| `question.counter` | Question {{number}} of {{total}} | {{total}} savoldan {{number}}-savol | Вопрос {{number}} из {{total}} |
| `question.jump` | Jump to question | Savolga oʻtish | Перейти к вопросу |
| `question.needAll` | Answer every question to submit. | Yuborish uchun hamma savolga javob bering. | Ответь на все вопросы, чтобы отправить. |
| `question.next` | Next | Keyingisi | Дальше |
| `question.progress` | Question progress | Savollar jarayoni | Прогресс по вопросам |
| `question.questionN` | Question {{number}} | {{number}}-savol | Вопрос {{number}} |
| `question.submit` | Submit answers | Javoblarni yuborish | Отправить ответы |
| `question.type.CODE_READING` | Read the code | Kodni oʻqing | Прочитай код |
| `question.type.LOGIC` | Logic | Mantiq | Логика |
| `question.type.MULTIPLE_CHOICE` | Choose all that apply | Mos hammasini tanlang | Выбери все подходящие |
| `question.type.OUTPUT_PREDICTION` | Predict the output | Natijani taxmin qiling | Предскажи результат |
| `question.type.SINGLE_CHOICE` | Choose one | Bittasini tanlang | Выбери один |
| `question.type.TRUE_FALSE` | True or false | Toʻgʻri yoki notoʻgʻri | Верно или неверно |
| `questionCount.few` | — | — | {{count}} вопроса |
| `questionCount.many` | — | — | {{count}} вопросов |
| `questionCount.one` | {{count}} question | {{count}} savol | {{count}} вопрос |
| `questionCount.other` | {{count}} questions | {{count}} savol | {{count}} вопроса |
| `readyText` | Score {{score}}% or more to complete the lesson. | Darsni tugatish uchun {{score}}% yoki undan koʻp oling. | Набери {{score}}% или больше, чтобы завершить урок. |
| `readyTitle` | Ready when you are! | Tayyor boʻlsangiz boshlaymiz! | Начинай, когда будешь готов! |
| `result.almostText` | {{correct}} of {{total}} correct — you need {{score}}% to pass. | {{total}} tadan {{correct}} tasi toʻgʻri — oʻtish uchun {{score}}% kerak. | Верно {{correct}} из {{total}} — для зачёта нужно {{score}}%. |
| `result.almostTitle` | Almost there — keep going! | Oz qoldi — davom eting! | Почти получилось — продолжай! |
| `result.attemptsLeft.few` | — | — | Осталось {{count}} попытки. |
| `result.attemptsLeft.many` | — | — | Осталось {{count}} попыток. |
| `result.attemptsLeft.one` | {{count}} attempt left. | {{count}} urinish qoldi. | Осталась {{count}} попытка. |
| `result.attemptsLeft.other` | {{count}} attempts left. | {{count}} urinish qoldi. | Осталось {{count}} попытки. |
| `result.backToQuiz` | Back to quiz | Testga qaytish | Назад к тесту |
| `result.correct` | Correct | Toʻgʻri | Верно |
| `result.levelUp` | Level up! You reached Level {{level}}. | Yangi daraja! Siz {{level}}-darajaga yetdingiz. | Новый уровень! Ты достиг уровня {{level}}. |
| `result.lockedText` | {{correct}} of {{total}} correct — you need {{score}}%. All {{attempts}} attempts of this round are used, so rewatch the video to unlock new attempts. | {{total}} tadan {{correct}} tasi toʻgʻri — {{score}}% kerak edi. Bu turdagi barcha {{attempts}} urinish ishlatildi, yangi urinishlar uchun videoni qayta koʻring. | Верно {{correct}} из {{total}} — нужно {{score}}%. Все попытки этого раунда ({{attempts}}) использованы, пересмотри видео, чтобы открыть новые. |
| `result.lockedTitle` | Let's watch the lesson again | Darsni yana bir bor koʻramiz | Давай посмотрим урок ещё раз |
| `result.newBadges` | New badges | Yangi nishonlar | Новые значки |
| `result.nextLesson` | Next lesson | Keyingi dars | Следующий урок |
| `result.notQuite` | Not quite | Toʻliq emas | Не совсем |
| `result.note` | Right answers and explanations unlock once you pass, so every attempt is real practice. | Toʻgʻri javoblar va izohlar testdan oʻtgach ochiladi, shuning uchun har bir urinish haqiqiy mashq. | Правильные ответы и пояснения открываются после зачёта, поэтому каждая попытка — настоящая практика. |
| `result.passedText` | {{correct}} of {{total}} correct. The lesson is complete. | {{total}} tadan {{correct}} tasi toʻgʻri. Dars tugadi. | Верно {{correct}} из {{total}}. Урок завершён. |
| `result.passedTitle` | Great job — you passed! 🎉 | Barakalla — testdan oʻtdingiz! 🎉 | Отлично — ты прошёл тест! 🎉 |
| `result.review` | Review | Koʻrib chiqish | Разбор |
| `result.rewards` | Rewards | Mukofotlar | Награды |
| `result.rewatchVideo` | Rewatch video | Videoni qayta koʻrish | Пересмотреть видео |
| `result.rightAnswer` | Right answer: {{answer}} | Toʻgʻri javob: {{answer}} | Правильный ответ: {{answer}} |
| `result.scoreAria` | Score {{score}} percent | Natija {{score}} foiz | Результат: {{score}} процентов |
| `result.yourAnswer` | Your answer: {{answer}} | Javobingiz: {{answer}} | Твой ответ: {{answer}} |
| `rewatch` | Rewatch | Qayta koʻrish | Пересмотреть |
| `round` | Round {{number}} · attempts | {{number}}-tur · urinishlar | Раунд {{number}} · попытки |
| `rules` | {{questions}} · pass with {{score}}% · {{attempts}} per round | {{questions}} · oʻtish uchun {{score}}% · bir turda {{attempts}} | {{questions}} · для зачёта {{score}}% · {{attempts}} в раунде |
| `seeAnswers` | See answers | Javoblarni koʻrish | Смотреть ответы |
| `startAttempt` | Start attempt {{number}} of {{total}} | {{total}} tadan {{number}}-urinishni boshlash | Начать попытку {{number}} из {{total}} |
| `startFailed` | Could not start the quiz. | Testni boshlab boʻlmadi. | Не удалось начать тест. |
| `submitFailed` | Could not submit your answers. | Javoblaringizni yuborib boʻlmadi. | Не удалось отправить ответы. |
| `title` | Lesson quiz | Dars testi | Тест урока |
| `videoText` | The quiz checks what you learned in the video, so watch it first. | Test videodan nimani oʻrganganingizni tekshiradi, shuning uchun avval videoni koʻring. | Тест проверяет, что ты узнал из видео, поэтому сначала посмотри его. |
| `videoTitle` | Finish the video to unlock the quiz | Testni ochish uchun videoni tugating | Досмотри видео, чтобы открыть тест |
| `waitingTitle` | Your attempt is waiting | Urinishingiz kutyapti | Твоя попытка ждёт |

## rewards

| key | en | uz | ru |
|---|---|---|---|
| `badge` | {{tier}} badge | {{tier}} nishon | {{tier}} значок |
| `badgeLocked` | {{tier}} badge, locked | {{tier}} nishon, yopiq | {{tier}} значок, закрыт |
| `level.progress` | Progress to level {{level}} | {{level}}-darajagacha jarayon | Прогресс до уровня {{level}} |
| `level.title` | Level {{level}} | {{level}}-daraja | Уровень {{level}} |
| `level.toNext` | {{xp}} XP to Level {{level}} | {{level}}-darajagacha {{xp}} XP | {{xp}} XP до уровня {{level}} |
| `level.top` | Top level reached — amazing! | Eng yuqori darajaga yetdingiz — ajoyib! | Достигнут высший уровень — потрясающе! |
| `level.xp` | {{xp}} XP | {{xp}} XP | {{xp}} XP |
| `tier.BRONZE` | Bronze | Bronza | Бронзовый |
| `tier.GOLD` | Gold | Oltin | Золотой |
| `tier.SILVER` | Silver | Kumush | Серебряный |
| `xpSource.ACHIEVEMENT` | Achievement | Yutuq | Достижение |
| `xpSource.COURSE` | Course completed | Kurs tugatildi | Курс пройден |
| `xpSource.GAME` | Robo Maze level | Robo labirint darajasi | Уровень Робо-лабиринта |
| `xpSource.LESSON` | Lesson completed | Dars tugatildi | Урок пройден |
| `xpSource.MISSION` | Daily mission | Kunlik vazifa | Задание дня |
| `xpSource.MODULE` | Module completed | Modul tugatildi | Модуль пройден |
| `xpSource.QUIZ_FIRST_TRY` | First-try bonus | Birinchi urinish bonusi | Бонус за первую попытку |

## rewardsPage

| key | en | uz | ru |
|---|---|---|---|
| `badges` | Badges | Nishonlar | Значки |
| `badgesCount` | · {{earned}} of {{total}} | · {{total}} tadan {{earned}} tasi | · {{earned}} из {{total}} |
| `earned` | · earned {{when}} | · {{when}} olingan | · получен {{when}} |
| `loadFailed` | Could not load your rewards. | Mukofotlaringizni yuklab boʻlmadi. | Не удалось загрузить награды. |
| `loading` | Loading your rewards… | Mukofotlaringiz yuklanmoqda… | Загружаем твои награды… |
| `locked` | · locked | · yopiq | · закрыт |
| `meta` | {{tier}} · +{{xp}} XP | {{tier}} · +{{xp}} XP | {{tier}} · +{{xp}} XP |
| `myLevel` | My level | Mening darajam | Мой уровень |
| `noXp` | No XP yet. Watch a lesson video and take its quiz to earn your first points. | Hozircha XP yoʻq. Birinchi ballaringizni olish uchun dars videosini koʻring va testdan oʻting. | XP пока нет. Посмотри видео урока и пройди его тест, чтобы получить первые баллы. |
| `recentXp` | Recent XP | Soʻnggi XP | Последний XP |
| `xpBadge` | Badge: {{title}} | Nishon: {{title}} | Значок: {{title}} |
| `xpMaze` | Robo Maze: level {{number}} | Robo labirint: {{number}}-daraja | Робо-лабиринт: уровень {{number}} |
| `xpMission` | Mission: {{title}} | Vazifa: {{title}} | Задание: {{title}} |

## shell

| key | en | uz | ru |
|---|---|---|---|
| `closeMenu` | Close menu | Menyuni yopish | Закрыть меню |
| `mainNav` | Main navigation | Asosiy navigatsiya | Основная навигация |
| `openMenu` | Open menu | Menyuni ochish | Открыть меню |
| `quickNav` | Quick navigation | Tezkor navigatsiya | Быстрая навигация |
| `sidebar` | Sidebar | Yon panel | Боковая панель |
| `signOut` | Sign out | Chiqish | Выйти |
| `signingOut` | Signing out… | Chiqilmoqda… | Выходим… |
| `skipToContent` | Skip to content | Asosiy qismga oʻtish | Перейти к содержимому |
