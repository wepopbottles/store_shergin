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

Коммит [`d44d2bc`](https://github.com/wepopbottles/store_shergin/tree/d44d2bcea8784f8c2833c52e0ee63dc6cc48b882) ветки `final/refactored` после [PR #43](https://github.com/wepopbottles/store_shergin/pull/43). При открытии формы `Admin` заполняет её через `toProductForm()`. При сохранении `toProductSavePayload()` готовит тело запроса, включая разбор характеристик. `Admin` загружает фотографии и отправляет запрос, а сервер обрабатывает поля товара через `normalizeProductInput()` для POST и PUT. При выгрузке Excel `buildOrderExportRows()` формирует строки заказов и позиций, а `downloadOrdersExcel()` создаёт и записывает книгу. Добавление, изменение количества и удаление позиций `App` делегирует модулю `cart.ts`.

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
        Cart["cart.ts · правила корзины<br/>добавление · количество · удаление<br/>модель CartItem"]
        App --> Account & Product & Admin & Orders
        App -->|изменяет корзину| Cart
        Product --> ProductPhotos
        CatalogSelection["catalogSelection.ts<br/>selectCatalogProducts() · selectSearchSuggestions()"]
        App --> OrdersApi & Confirmation & CatalogSelection
        ProductForm["productForm.ts · toProductForm()"]
        SavePayload["productSavePayload.ts<br/>toProductSavePayload()"]
        Admin --> Photos & ProductForm & SavePayload
        Customer["AdminOrder.customer<br/>имя · email · телефон"]
        ExportRows["orderExportRows.ts<br/>buildOrderExportRows()"]
        Orders --> Export --> ExportRows
        Orders & ExportRows --> Customer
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
    Api --> Uploads["Загрузка фотографий<br/>checkProductPhotoMimeType()"]
```
