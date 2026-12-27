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

Коммит [`7d49ba4`](https://github.com/wepopbottles/store_shergin/tree/7d49ba4d58707eb71e9d6b92fbedd0e304bbd17f) ветки `final/refactored` после [PR #18](https://github.com/wepopbottles/store_shergin/pull/18). При сохранении товара `Admin` передаёт разбор характеристик функции `parseProductSpecifications()`. При оформлении заказа `App` отправляет запрос через `ordersApi.ts` и формирует текст подтверждения через `formatOrderConfirmation()`. Для каталога и подсказок `App` вызывает `selectCatalogProducts()` и `selectSearchSuggestions()` из `catalogSelection.ts`. `ProductPage` получает список фотографий для главного изображения и миниатюр через `resolveProductPhotos()`. Серверные обработчики `POST /api/products` и `PUT /api/products/:id` подготавливают поля товара через общую функцию `normalizeProductInput()`.

```mermaid
flowchart TB
    subgraph Web["Клиент · React"]
        App["App · каталог и корзина"]
        Account["Auth · Profile"]
        Product["ProductPage · Reviews"]
        Admin["Admin · товары и фотографии"]
        Orders["AdminOrders · заказы"]
        Photos["SelectedPhoto<br/>файл и ссылка предпросмотра"]
        Export["orderExport.ts · выгрузка Excel"]
        OrdersApi["ordersApi.ts · submitOrder()"]
        Confirmation["orderConfirmation.ts<br/>formatOrderConfirmation()"]
        ProductPhotos["productPhotos.ts<br/>resolveProductPhotos()"]
        App --> Account & Product & Admin & Orders
        Product --> ProductPhotos
        CatalogSelection["catalogSelection.ts<br/>selectCatalogProducts() · selectSearchSuggestions()"]
        App --> OrdersApi & Confirmation & CatalogSelection
        Specifications["productSpecifications.ts<br/>parseProductSpecifications()"]
        Admin --> Photos & Specifications
        Orders --> Export
    end
    subgraph Backend["Сервер · Express"]
        Api["server.js · API и сессии"]
        Checkout["POST /api/orders · запись заказа"]
        Pricing["order-pricing.js · скидка и статус"]
        ProductInput["product-input.js<br/>normalizeProductInput()"]
        Api --> Checkout
        Api -->|POST и PUT товаров| ProductInput
        Checkout --> Pricing
    end
    App & Account & Product & Admin & Orders -->|HTTP| Api
    OrdersApi -->|POST /api/orders| Api
    Api & Checkout --> Db[("PostgreSQL · db.js")]
    Api --> Uploads["Загруженные фотографии"]
```
