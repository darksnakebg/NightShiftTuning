# NightShift Tuning - Production Guide

Това ръководство описва как сайтът се настройва, как се променят основните неща
и какво е нужно, за да бъде публичен за клиенти.

## 1. Важно за публично пускане

`localhost` работи само на твоя компютър. За клиенти трябва hosting.

Препоръчителен вариант:

- VPS или Node.js hosting: Render, Railway, Hetzner, DigitalOcean, Contabo
- домейн: например `nightshifttuninggarage.bg`
- HTTPS сертификат
- production база данни: PostgreSQL
- backup на база и качени файлове

Текущата версия използва `data/db.json`, което е удобно за старт и тестове, но
за сериозен публичен сайт е по-добре PostgreSQL.

## 2. Стартиране локално

Отвори `nightshift-tuning-site` и стартирай:

```bat
start-server.bat
```

После отвори:

```txt
http://localhost:4173
```

## 3. Админ профил

Начален админ:

```txt
Имейл: dpenchev0301@gmail.com
Парола: NightShiftAdmin2026!
```

Смени паролата от:

```txt
Потребителски профил -> Смяна на парола
```

## 4. Кредитни пакети и цени

Текущите production цени са:

```txt
10 кредита  - 50 EUR
25 кредита  - 120 EUR
50 кредита  - 225 EUR
100 кредита - 400 EUR
```

Най-евтиният ECU файл е 10 кредита = 50 EUR.

Къде се променят началните цени:

```txt
server.js -> defaultCreditPackages
```

Там можеш да смениш:

```js
{ credits: 10, price: "50 EUR" }
```

## 5. ECU файлове и цени в кредити

Началните продукти са в:

```txt
server.js -> defaultProductPrices
index.html -> секция ECU Tuning файлове
```

Пример:

```js
"VW Golf 7 Eco Torque": 10
```

Това значи, че продуктът струва 10 кредита.

## 6. Банкови данни и Revolut

Променят се в:

```txt
index.html -> секция Данни за плащане
```

Търси:

```txt
Получател
IBAN
BIC/SWIFT
Банка
Revolut
```

## 7. Контакти

Променят се в:

```txt
index.html -> section id="contact"
```

Там са телефон, Facebook, Instagram, локация и уеб адрес.

## 8. Лого, визитка, банер и снимки

Файловете са в:

```txt
assets/
```

Можеш да замениш:

```txt
business-card.png
price-banner.png
```

Ако смениш името на файла, трябва да смениш и пътя в `index.html` или `styles.css`.

## 9. Цветове и дизайн

Основните цветове са в началото на:

```txt
styles.css
```

Търси:

```css
:root {
  --bg:
  --panel:
  --blue:
  --violet:
  --magenta:
}
```

## 10. Имейли през Gmail

Gmail изисква App Password, не нормалната Gmail парола.

1. Включи 2-Step Verification в Google акаунта.
2. Създай App Password.
3. Копирай `.env.example` като `.env`.
4. Попълни:

```txt
SMTP_USER=dpenchev0301@gmail.com
SMTP_PASS=ТВОЯТА_GOOGLE_APP_PASSWORD
MAIL_FROM=NightShift Tuning <dpenchev0301@gmail.com>
```

Докато няма SMTP парола, известията се пазят локално в `data/db.json`.

## 11. Качени файлове

Качените платежни документи и снимки от запитвания са в:

```txt
uploads/
```

Поддържани типове:

```txt
JPG, PNG, PDF
```

Лимит:

```txt
10 MB
```

## 12. Как да го качиш онлайн

За production deployment ти трябват:

```txt
Node.js hosting
домейн
SSL
постоянна база данни
backup
SMTP
реални банкови/Revolut данни
```

На VPS процесът е:

1. Качваш папката `nightshift-tuning-site`.
2. Инсталираш Node.js.
3. Създаваш `.env`.
4. Стартираш:

```bash
npm start
```

5. Слагаш reverse proxy с Nginx към порт `4173`.
6. Добавяш HTTPS с Let's Encrypt.

## 13. За продажба на приложението

Сайтът вече има продукт "NightShift Desktop App" с цена 25 кредита.

Installer файлът е в:

```txt
private-downloads/NightShift_Tuning_Setup.exe
```

Download endpoint:

```txt
/api/download/app-installer
```

Той позволява теглене само ако потребителят:

- е админ, или
- е купил "NightShift Desktop App" с кредити

За реална автоматична продажба трябва следваща стъпка:

- да има license key или machine-bound license
- download файлът да се пази извън публичните статични папки

Текущият installer вече е вързан към защитен download endpoint. За следваща
production стъпка препоръчвам онлайн license server, за да не се разчита само
на локален trial.
