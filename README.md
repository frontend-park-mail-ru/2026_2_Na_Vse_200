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

## Музыкальная комната

Комната открывается из бокового меню. Для участия нужен аккаунт 2une и Go API с миграциями комнат до версии 16. Для локальной разработки укажи адрес API в `DEV_API_TARGET` в `.env.local`. По умолчанию Vite использует `http://127.0.0.1:8080` для HTTP и WebSocket. Прокси сайта должен пропускать WebSocket на `/api/v1/rooms/{id}/socket`.

## Правила оформления Pull Requests

1. Ветка создается с названием `MUSIC-###`, где `###` — номер задачи.
2. Название Pull Request'а соответствует названию задачи: `MUSIC-###: description`, где `description` — название задачи (что вы реализовали в этом Pull Request'е).
3. Для того, чтобы залить изменения в ветку `main`, нужен апрув от [Ярослава](https://t.me/ykarmannikov).
