# Store Shergin

Интернет-магазин на React, Express и PostgreSQL. Покупатель просматривает каталог, оформляет заказы и оставляет отзывы. Администратор редактирует товары, загружает фотографии и выгружает заказы в Excel.

## Архитектура

### Было

Первый опубликованный коммит [`03c44f9`](https://github.com/wepopbottles/store_shergin/tree/03c44f9aaceb998dff3597114e36ceab61da2684). Правила заказа, подготовка Excel и предпросмотр фотографий находятся внутри соответствующих обработчиков и экранов.

```mermaid
flowchart TB
    subgraph Web["Клиент · React"]
        App["App · каталог и корзина"]
        Account["Auth · Profile"]
        Product["ProductPage · Reviews"]
        Admin["Admin · товары и фотографии<br/>отдельные списки файлов и ссылок"]
        Orders["AdminOrders · заказы и Excel"]
        App --> Account & Product & Admin & Orders
    end
    subgraph Backend["Сервер · Express"]
        Api["server.js · API и сессии"]
        Checkout["POST /api/orders<br/>запись заказа, скидка и статус"]
        Api --> Checkout
    end
    App & Account & Product & Admin & Orders -->|HTTP| Api
    Api & Checkout --> Db[("PostgreSQL · db.js")]
    Api --> Uploads["Загруженные фотографии"]
```

### Стало

Коммит [`1c8455c`](https://github.com/wepopbottles/store_shergin/tree/1c8455c1a6540d4eec9870a58e12a3970ea587ec) ветки `final/refactored` после [PR #32](https://github.com/wepopbottles/store_shergin/pull/32). При сохранении товара `Admin` передаёт разбор характеристик функции `parseProductSpecifications()`. При оформлении заказа `App` отправляет запрос через `ordersApi.ts` и формирует текст подтверждения через `formatOrderConfirmation()`. Для каталога и подсказок `App` вызывает `selectCatalogProducts()` и `selectSearchSuggestions()` из `catalogSelection.ts`. `ProductPage` получает список фотографий для главного изображения и миниатюр через `resolveProductPhotos()`. Серверные обработчики `POST /api/products` и `PUT /api/products/:id` подготавливают поля товара через общую функцию `normalizeProductInput()`. При загрузке заказов `toAdminOrder()` объединяет имя, email и телефон в объект `customer`, который используют карточки заказов и Excel-выгрузка. Позиция корзины хранит `productId`, `name`, `price`, `image` и `quantity` напрямую. В `Reviews.tsx` новые имена отражают проверку доступности формы и отправку отзыва. Клиент берёт общий адрес API из `apiConfig.ts` через настройку `VITE_API_URL`.

```mermaid
flowchart TB
    subgraph Web["Клиент · React"]
        App["App · каталог и корзина"]
        Account["Auth · Profile"]
        Product["ProductPage · Reviews.tsx<br/>checkReviewEligibility() · submitReview()<br/>isCheckingReviewEligibility"]
        Admin["Admin · товары и фотографии"]
        Orders["AdminOrders · заказы"]
        Photos["SelectedPhoto<br/>файл и ссылка предпросмотра"]
        Export["orderExport.ts · выгрузка Excel"]
        OrdersApi["ordersApi.ts · submitOrder()"]
        Confirmation["orderConfirmation.ts<br/>formatOrderConfirmation()"]
        ProductPhotos["productPhotos.ts<br/>resolveProductPhotos()"]
        CartItem["CartItem<br/>productId · name · price · image · quantity"]
        App --> Account & Product & Admin & Orders
        App -->|позиции корзины| CartItem
        Product --> ProductPhotos
        CatalogSelection["catalogSelection.ts<br/>selectCatalogProducts() · selectSearchSuggestions()"]
        App --> OrdersApi & Confirmation & CatalogSelection
        Specifications["productSpecifications.ts<br/>parseProductSpecifications()"]
        Admin --> Photos & Specifications
        Customer["AdminOrder.customer<br/>имя · email · телефон"]
        Orders --> Export
        Orders & Export --> Customer
    end
    subgraph Backend["Сервер · Express"]
        Api["server.js · API и сессии"]
        Checkout["POST /api/orders · запись заказа"]
        Pricing["order-pricing.js · скидка и статус<br/>REGULAR_CUSTOMER_DISCOUNT_PERCENT"]
        ProductInput["product-input.js<br/>normalizeProductInput()"]
        Api --> Checkout
        Api -->|POST и PUT товаров| ProductInput
        Checkout --> Pricing
    end
    Web -.->|общий адрес API| ApiConfig["apiConfig.ts · VITE_API_URL"]
    Web -.->|форматирование сумм| Rubles["formatRubles.ts · formatRubles()"]
    Web -.->|даты заказов и отзывов| Dates["dateFormatting.ts<br/>formatDate() · formatDateTime()"]
    App & Account & Product & Admin & Orders -->|HTTP| Api
    OrdersApi -->|POST /api/orders| Api
    Pricing -.->|regularDiscountPercent через GET /api/auth/me| Account
    Pricing -.->|regularDiscountPercent через POST /api/orders| Confirmation
    Api & Checkout --> Db[("PostgreSQL · db.js")]
    Api --> Uploads["Загруженные фотографии"]
```
