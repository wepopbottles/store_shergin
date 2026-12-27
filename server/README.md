# Локальный запуск

Задайте переменные окружения `PGHOST`, `PGPORT`, `PGDATABASE`,
`PGUSER` и `PGPASSWORD` для PostgreSQL. Задайте отдельное случайное
значение `SESSION_SECRET` для подписи сессий. Затем запустите сервер
командами `npm ci` и `npm start` из каталога `server`.
