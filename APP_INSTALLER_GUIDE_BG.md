# NightShift Tuning Client App - Installer Guide

Архивът с клиентското приложение съдържа:

```txt
NightShift_Tuning_Client_App.pyc
ecu_projects.sqlite
dtc_rules_template.csv
nightshift_brand.png
README_ECU_Diff_Transfer_BG.txt
start_nightshift_client_app.bat
```

Направеният installer инсталира приложението в:

```txt
%LOCALAPPDATA%\NightShiftTuningClient
```

и създава shortcut:

```txt
Desktop\NightShift Tuning.lnk
```

Shortcut-ът използва `nightshift_icon.ico`, направен от логото.

## Важно за защитата

`.pyc` файлът скрива чистия `.py` скрипт, но не е абсолютна защита. За сериозна
продажба най-добрата защита е:

- native compiled приложение
- онлайн license server
- machine-bound activation
- download само след покупка
- периодична проверка на лиценз

Текущият installer е подходящ за първа клиентска версия, но не е равен на
професионална DRM защита.

## Изискване

Клиентският компютър трябва да има Python за Windows. Ако искаш installer без
изискване за Python, следващата стъпка е packaging с PyInstaller/Nuitka на
машина, където имаме пълния build toolchain.
