# Как да пуснеш NightShift Tuning онлайн за всички

Този сайт не е само HTML страница. Той има Node.js backend, login, admin panel, качване на файлове, кредити, плащания и база `data/db.json`.

Затова `localhost` и IP от домашния Wi-Fi не са достатъчни за клиенти. Нужно е Node.js hosting или VPS.

## Най-лесен реален вариант: Render

Render поддържа public web services за Node.js приложения и дава публичен `onrender.com` адрес. Важното е web service да слуша на `0.0.0.0` и на порта от `PORT`, което този проект вече поддържа.

1. Качи проекта в GitHub repository.
2. В Render избери `New` -> `Blueprint`.
3. Свържи GitHub repository-то.
4. Render ще намери `render.yaml`.
5. Въведи secret стойности:
   - `ADMIN_PASSWORD`
   - `APP_URL`, например `https://nightshift-tuning-portal.onrender.com`
   - `SMTP_PASS`, ако искаш реални имейли през Gmail App Password
6. Създай service-а.
7. След deployment ще получиш публичен линк.

## Важно за данните

Проектът използва:

- `DATA_DIR` за базата данни
- `UPLOAD_DIR` за качени снимки, документи и файлове

В `render.yaml` те са насочени към persistent disk:

```txt
DATA_DIR=/var/data/nightshift/data
UPLOAD_DIR=/var/data/nightshift/uploads
```

Така данните няма да изчезват при redeploy.

## Ако искаш собствен домейн

След като сайтът работи на публичния Render линк:

1. Купуваш домейн, например `nightshifttuninggarage.bg`.
2. В Render добавяш Custom Domain.
3. В DNS настройките на домейна добавяш записите, които Render покаже.
4. Render издава HTTPS сертификат.

## Алтернатива: VPS

На VPS процесът е:

1. Инсталираш Node.js.
2. Качваш папката `nightshift-tuning-site`.
3. Създаваш `.env`.
4. Стартираш:

```bash
npm start
```

5. Слагаш Nginx reverse proxy към порта на приложението.
6. Слагаш HTTPS с Let's Encrypt.
7. Настройваш backup за `data/` и `uploads/`.

## Защо телефонът не отваря локалния сайт

`localhost` работи само на компютъра, на който е пуснат сайтът. IP адресът `192.168...` работи само в същата локална мрежа и може да бъде блокиран от Windows Firewall, рутера или Guest Wi-Fi настройки.

За клиенти трябва публичен hosting линк.
