# 2026_2_Na_Vse_200

Frontend репозиторий команды На все 200 с проектом Spotify/Яндекс Музыка

## Участники команды

- [Федоров Федор](https://github.com/1ffedor)
- [Сайфетдинов Андрей](https://github.com/Andre1ka11)
- [Кузнецов Станислав](https://github.com/Stadmi)
- [Селибов Артём](https://github.com/BezFantasii)

## Внешние ссылки

- [Бэкенд проекта](https://github.com/go-park-mail-ru/2026_2_Na_Vse_200)
- [Figma](https://www.figma.com/design/a6FEt86x6uF36jjA64WcW8/MUSIC?node-id=0-1&t=Yrg1OBQLQ2NnfmIr-0)
- [Deploy](http://161.104.107.92)

## Локальный запуск и сборка

- `npm ci` устанавливает зависимости. Версия Node.js указана в `package.json`.
- `npm run start` запускает фронтенд для разработки. Запросы к API перенаправляются на локальный бэкенд на порту 8080.
- `npm run build` проверяет типы и создаёт production-сборку в `dist/`. Для прямого открытия страниц сервер должен отдавать `index.html` по клиентским маршрутам.
- `npm run preview` запускает собранный фронтенд. Service Worker регистрируется в production-сборке. В офлайне доступны ранее сохранённые экраны и данные. Полные аудиофайлы в офлайн-хранилище не сохраняются.

## Правила оформления Pull Requests

1. Ветка создается с названием `MUSIC-###`, где `###` — номер задачи.
2. Название Pull Request'а соответствует названию задачи: `MUSIC-###: description`, где `description` — название задачи (что вы реализовали в этом Pull Request'е).
3. Для того, чтобы залить изменения в ветку `main`, нужен апрув от [Ярослава](https://t.me/ykarmannikov).
