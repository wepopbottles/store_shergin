
const db = require("./db");

const products = [
  {
    name: "Apple iPhone 16",
    price: 79990,
    description: "Современный смартфон Apple с производительным процессором и качественной камерой.",
    specs: {
      Бренд: "Apple",
      Память: "128 ГБ",
      Экран: "6.1 дюйма",
      Связь: "5G",
    },
  },
  {
    name: "Samsung Galaxy S25",
    price: 89990,
    description: "Флагманский смартфон Samsung с ярким экраном и продвинутыми возможностями камеры.",
    specs: {
      Бренд: "Samsung",
      Память: "256 ГБ",
      Экран: "6.2 дюйма",
      Связь: "5G",
    },
  },
  {
    name: "Xiaomi Redmi Note 14",
    price: 21990,
    description: "Практичный смартфон для повседневных задач, общения и развлечений.",
    specs: { Бренд: "Xiaomi", Память: "256 ГБ", Экран: "6.67 дюйма" },
  },
  {
    name: "Apple iPhone 15",
    price: 64990,
    description: "Смартфон Apple с качественным дисплеем и универсальной камерой.",
    specs: { Бренд: "Apple", Память: "128 ГБ", Экран: "6.1 дюйма" },
  },
  {
    name: "Samsung Galaxy A56",
    price: 37990,
    description: "Смартфон среднего класса для работы, фотографий и повседневного использования.",
    specs: { Бренд: "Samsung", Память: "256 ГБ", Экран: "6.7 дюйма" },
  },
  {
    name: "Apple MacBook Air M4",
    price: 139990,
    description: "Лёгкий ноутбук Apple для работы, учёбы и повседневных задач.",
    specs: {
      Бренд: "Apple",
      Процессор: "Apple M4",
      Память: "16 ГБ",
      Накопитель: "256 ГБ SSD",
    },
  },
  {
    name: "ASUS VivoBook 15",
    price: 59990,
    description: "Универсальный ноутбук для учёбы, офисной работы и мультимедиа.",
    specs: {
      Бренд: "ASUS",
      Экран: "15.6 дюйма",
      Память: "16 ГБ",
      Накопитель: "512 ГБ SSD",
    },
  },
  {
    name: "Lenovo IdeaPad Slim 5",
    price: 74990,
    description: "Ноутбук с тонким корпусом для работы и мобильного использования.",
    specs: {
      Бренд: "Lenovo",
      Экран: "14 дюймов",
      Память: "16 ГБ",
      Накопитель: "512 ГБ SSD",
    },
  },
  {
    name: "HP Pavilion 15",
    price: 67990,
    description: "Ноутбук для дома, офиса и повседневных задач.",
    specs: {
      Бренд: "HP",
      Экран: "15.6 дюйма",
      Память: "16 ГБ",
      Накопитель: "512 ГБ SSD",
    },
  },
  {
    name: "Sony WH-1000XM5",
    price: 29990,
    description: "Полноразмерные беспроводные наушники с активным шумоподавлением.",
    specs: {
      Бренд: "Sony",
      Тип: "Беспроводные",
      Подключение: "Bluetooth",
      Шумоподавление: "Есть",
    },
  },
  {
    name: "Apple AirPods Pro 2",
    price: 22990,
    description: "Компактные беспроводные наушники с активным шумоподавлением.",
    specs: { Бренд: "Apple", Тип: "Вакуумные", Подключение: "Bluetooth" },
  },
  {
    name: "Samsung Galaxy Buds3",
    price: 11990,
    description: "Беспроводные наушники Samsung для музыки и звонков.",
    specs: { Бренд: "Samsung", Тип: "Беспроводные", Подключение: "Bluetooth" },
  },
  {
    name: "Logitech MX Keys S",
    price: 11990,
    description: "Беспроводная клавиатура для комфортной работы за компьютером.",
    specs: { Бренд: "Logitech", Тип: "Мембранная", Подключение: "Bluetooth" },
  },
  {
    name: "Keychron K2",
    price: 9990,
    description: "Компактная механическая клавиатура для работы и игр.",
    specs: { Бренд: "Keychron", Тип: "Механическая", Формат: "75%" },
  },
  {
    name: "Logitech G Pro X Superlight",
    price: 11990,
    description: "Лёгкая игровая мышь с точным сенсором.",
    specs: { Бренд: "Logitech", Тип: "Игровая", Подключение: "Беспроводное" },
  },
  {
    name: "Razer DeathAdder V3",
    price: 7990,
    description: "Эргономичная игровая мышь с высокой точностью позиционирования.",
    specs: { Бренд: "Razer", Тип: "Игровая", Подключение: "USB" },
  },
  {
    name: "Samsung Odyssey G5",
    price: 32990,
    description: "Игровой монитор с высокой частотой обновления.",
    specs: {
      Бренд: "Samsung",
      Диагональ: "27 дюймов",
      Разрешение: "2560x1440",
      Частота: "165 Гц",
    },
  },
  {
    name: "LG UltraGear 27GN800",
    price: 29990,
    description: "Монитор для игр и работы с качественной IPS-матрицей.",
    specs: { Бренд: "LG", Диагональ: "27 дюймов", Разрешение: "2560x1440" },
  },
  {
    name: "Xiaomi Mi Desktop Monitor",
    price: 16990,
    description: "Универсальный монитор для дома и офиса.",
    specs: { Бренд: "Xiaomi", Диагональ: "27 дюймов", Разрешение: "1920x1080" },
  },
  {
    name: "Apple Watch Series 10",
    price: 39990,
    description: "Умные часы для отслеживания активности и уведомлений.",
    specs: { Бренд: "Apple", Экран: "OLED", Связь: "Bluetooth" },
  },
  {
    name: "Samsung Galaxy Watch7",
    price: 24990,
    description: "Умные часы Samsung с функциями здоровья и активности.",
    specs: { Бренд: "Samsung", Связь: "Bluetooth", Совместимость: "Android" },
  },
  {
    name: "Samsung QLED 55",
    price: 69990,
    description: "Большой телевизор с технологией QLED для фильмов и игр.",
    specs: {
      Бренд: "Samsung",
      Диагональ: "55 дюймов",
      Разрешение: "4K UHD",
      SmartTV: "Есть",
    },
  },
  {
    name: "LG OLED C4",
    price: 119990,
    description: "OLED-телевизор с насыщенной цветопередачей и высокой контрастностью.",
    specs: {
      Бренд: "LG",
      Диагональ: "55 дюймов",
      Разрешение: "4K UHD",
      SmartTV: "Есть",
    },
  },
  {
    name: "Canon EOS R50",
    price: 79990,
    description: "Компактная беззеркальная камера для фото и видеосъёмки.",
    specs: { Бренд: "Canon", Тип: "Беззеркальная", Видео: "4K" },
  },
  {
    name: "Sony Alpha A6400",
    price: 89990,
    description: "Беззеркальная камера для фотографии и создания видеоконтента.",
    specs: { Бренд: "Sony", Тип: "Беззеркальная", Видео: "4K" },
  },
  {
    name: "JBL Charge 5",
    price: 11990,
    description: "Портативная Bluetooth-колонка с защитой от влаги.",
    specs: { Бренд: "JBL", Тип: "Портативная", Подключение: "Bluetooth" },
  },
  {
    name: "Sony SRS-XB100",
    price: 5990,
    description: "Компактная портативная колонка для музыки дома и на улице.",
    specs: { Бренд: "Sony", Тип: "Портативная", Подключение: "Bluetooth" },
  },
  {
    name: "Philips Airfryer",
    price: 14990,
    description: "Аэрогриль для приготовления блюд с небольшим количеством масла.",
    specs: { Бренд: "Philips", Тип: "Аэрогриль", Мощность: "1400 Вт" },
  },
  {
    name: "Xiaomi Robot Vacuum S10",
    price: 19990,
    description: "Робот-пылесос для автоматической уборки помещения.",
    specs: {
      Бренд: "Xiaomi",
      Тип: "Робот-пылесос",
      Управление: "Через приложение",
    },
  },
  {
    name: "Bosch Serie 4",
    price: 32990,
    description: "Бытовая техника Bosch для повседневного использования на кухне.",
    specs: { Бренд: "Bosch", Тип: "Бытовая техника" },
  },
];

// Индивидуальные фотографии товаров

const productImages = {
  // Смартфоны
  "Apple iPhone 16":
    "https://www.costco.com.tw/medias/sys_master/images/h77/h1c/274498548203550.jpg",

  "Samsung Galaxy S25":
    "https://www.pixelzones.com/cdn/shop/files/Samsung-Galaxy-S25-12GB-256GB-Screen-Warranty.jpg?v=1749666954",

  "Xiaomi Redmi Note 14":
    "https://img.tcheloco.com.py/83174-thickbox_default/celular-xiaomi-note-14-128gb-6-ram-negro.jpg",

  "Apple iPhone 15":
    "https://i.ebayimg.com/images/g/h~wAAOSwpaZnP5vO/s-l1600.jpg",

  "Samsung Galaxy A56":
    "https://www.samsung-online.com.ua/uploads/shop/products/large/8f83d93860572ccfc20de6f81911de66.jpg",

  // Ноутбуки
  "Apple MacBook Air M4":
    "https://www.megatronicashop.com/11061-large_default/apple-macbook-air-2025-13-m4-10c8g-16256gb-sky-blue-mc6t4ta.jpg",

  "ASUS VivoBook 15":
    "https://i5.walmartimages.com/asr/9e2d62bc-6b07-49d8-ac86-2b2deedf6016.f897e2314d8e01f68a64b97c1c80b748.png?odnBg=FFFFFF&odnHeight=612&odnWidth=612",

  "Lenovo IdeaPad Slim 5":
    "https://p2-ofp.static.pub/fes/cms/2024/09/20/59n3elx0flqnqppvnn04ud8xl1g25g637064.jpg",

  "HP Pavilion 15":
    "https://cl-media.hptiendaenlinea.com/wysiwyg/Notebook_HP_Pavilion_15.png",

  // Наушники
  "Sony WH-1000XM5":
    "https://www.sony.ro/image/6145c1d32e6ac8e63a46c912dc33c5bb?fmt=png-alpha",

  "Apple AirPods Pro 2":
    "https://i5.walmartimages.com/asr/ad1aa181-45dc-4a7b-a085-14fef06f759c.13cfda856c099bca0071fcddeb5e1cc5.jpeg",

  "Samsung Galaxy Buds3":
    "https://assets.kmart.com.au/transform/6144de5a-8f02-441a-8207-cba0124c5ae6/110061011-5?io=transform%3Afit%2Cwidth%3A3840%2Cheight%3A4800&quality=90",

  // Клавиатуры и мыши
  "Logitech MX Keys S":
    "https://creativehub.teliacompany.com/transform/979b7bcd-77a2-412a-947e-1442f8622a47/logitech-mx-keys-s-graphite-01?io=transform%3Afill%2Cwidth%3A500&quality=95",

  "Keychron K2":
    "https://mks.blr1.cdn.digitaloceanspaces.com/uploads/2021/03/K2-LED_RGB-jpeg.webp",

  "Logitech G Pro X Superlight":
    "https://img.terabyteshop.com.br/produto/g/mouse-gamer-wireless-logitech-g-pro-x-superlight-25400-dpi-6-botoes-white-910-005941_120862.png",

  "Razer DeathAdder V3":
    "https://store.kitcut.co.jp/cdn/shop/files/DeathAdderV3_600_600.jpg?v=1744859876&width=720",

  // Мониторы
  "Samsung Odyssey G5":
    "https://m.media-amazon.com/images/I/41ukhhyupvL.jpg",

  "LG UltraGear 27GN800":
    "https://static-data2.manualslib.com/product-images/849/3096591/lg-ultragear-27gn800-b-aeu-monitor.jpg",

  "Xiaomi Mi Desktop Monitor":
    "https://apple-nova.ru/files/1%2886%29.png",

  // Умные часы
  "Apple Watch Series 10":
    "https://cdn.mos.cms.futurecdn.net/D9ZNpWC9rXXoSFW8JfHHAf-1600-80.jpg",

  "Samsung Galaxy Watch7":
    "https://www.costco.com.mx/medias/sys_master/products/h35/h7f/279006722752542.jpg",

  // Телевизоры
  "Samsung QLED 55":
    "https://a-static.mlcdn.com.br/800x800/samsung-smart-tv-55-qled-4k-q70c-2023-modo-game-som-em-movimento-tela-sem-limites-design-slim/samsung/4560/bb39e9eb87d7db6b7bb597f004cdccf0.jpg",

  "LG OLED C4":
    "https://immagini.trovaprezzi.it/galleria-varianti/lg_oled_c4_55_oled55c46la/638720446068510124.jpg",

  // Фотоаппараты
  "Canon EOS R50":
    "https://thecamerastore.com/cdn/shop/products/Canon-EOS-R50_800x.jpg?v=1764305174",

  "Sony Alpha A6400":
    "https://images-us-prod.cms.commerce.dynamics.com/cms/api/hbzzfqllpg/imageFileData/search?fallback=%2FProducts%2FV567SON118_000_001.jpg%2C%2FProducts%2FV567SON118_000_001.png%2C%2FProducts%2FV567SON118_000_001.webp&fileName=%2FProducts%2F567SON118_000_001.png&m=6",

  // Колонки
  "JBL Charge 5":
    "https://imtc.qccdn.fr/test/enceinte-bluetooth/zoom/jbl-charge-5_001.jpg",

  "Sony SRS-XB100":
    "https://www.appliancesonline.com.au/ak/f/5/e/f/f5ef76e4e25bb5ecd66730fb0bcbd07134eb8705_SRS_XB100_Light_Gray_front_Large-high.jpeg",

  // Бытовая техника
  "Philips Airfryer":
    "https://www.cf-dam.vbs.versuni.com/adaptivemedia/rendition?format=webp&height=1024&id=0f38e85ffe12074074d4a1c3db573f42f8a90f0c&width=1024",

  "Xiaomi Robot Vacuum S10":
    "https://i02.appmifile.com/503_item_my/02/04/2024/6a56c4f6dcbd3af1a63a776e597f3126.png",

  "Bosch Serie 4":
    "https://www.unieuro.it/medias/sys_master/root/h26/he7/50357472133150/-api-rest-00ed29448a7522f610cac04d7b9ea7e0-assets-60ee983a0d66b18f50e46a6003710134-preview-sgmConversionBaseFormat.jpg",
};


async function seedProducts() {
  try {
    console.log("Начинаем обновление фотографий NOVA...\n");

    let updated = 0;
    let added = 0;
    let skipped = 0;

    for (const item of products) {
      const photo = productImages[item.name];

      // Если фотографии нет, товар не трогаем
      if (!photo) {
        console.log(`Пропускаем (нет отдельной фотографии): ${item.name}`);
        skipped++;
        continue;
      }

      // Проверяем, существует ли товар
      const result = await db.query(
        `UPDATE products
         SET image = $1,
             images = $2
         WHERE name = $3
         RETURNING id`,
        [photo, [photo], item.name]
      );

      if (result.rows.length > 0) {
        console.log(`Обновлена фотография: ${item.name}`);
        updated++;
      } else {
        // Добавляем товар, если его ещё нет
        await db.query(
          `INSERT INTO products
           (name, description, price, unit, image, images, specifications)
           VALUES ($1, $2, $3, 'шт.', $4, $5, $6)`,
          [
            item.name,
            item.description,
            item.price,
            photo,
            [photo],
            item.specs,
          ]
        );

        console.log(`Добавлен товар: ${item.name}`);
        added++;
      }
    }

    console.log("\n========== РЕЗУЛЬТАТ ==========");
    console.log(`Добавлено: ${added}`);
    console.log(`Обновлено: ${updated}`);
    console.log(`Пропущено: ${skipped}`);
    console.log(`Уникальных ссылок: ${Object.keys(productImages).length}`);

  } catch (error) {
    console.error("Ошибка обновления товаров:", error);
  } finally {
    await db.end();
  }
}

seedProducts();
