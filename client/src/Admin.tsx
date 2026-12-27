import { useEffect, useRef, useState, type FormEvent } from "react";

type Product = {
  id: number;
  name: string;
  description: string;
  price: string;
  unit: string;
  image: string | null;
  images: string[];
  specifications: Record<string, string>;
  category: string;
};

type ProductForm = {
  name: string;
  description: string;
  price: string;
  unit: string;
  category: string;
  specificationsText: string;
};

type User = {
  is_admin: boolean;
};

const emptyProduct: ProductForm = {
  name: "",
  description: "",
  price: "",
  unit: "шт.",
  category: "Другое",
  specificationsText: "",
};

const API_URL = "http://localhost:3000";

const categories = [
  "Смартфоны",
  "Ноутбуки",
  "Наушники",
  "Клавиатуры",
  "Мыши",
  "Мониторы",
  "Умные часы",
  "Телевизоры",
  "Фотоаппараты",
  "Портативные колонки",
  "Бытовая техника",
  "Другое",
];

type SelectedPhoto = {
  file: File;
  previewUrl: string;
};

function Admin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [product, setProduct] = useState<ProductForm>(emptyProduct);
  const [editId, setEditId] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  // Уже загруженные фотографии товара
  const [existingImages, setExistingImages] = useState<string[]>([]);

  const [selectedPhotos, setSelectedPhotos] = useState<SelectedPhoto[]>([]);
  const activePreviewUrls = useRef(new Set<string>());

  useEffect(() => {
    fetch(`${API_URL}/api/auth/me`, {
      credentials: "include",
    })
      .then((response) => response.json())
      .then((data) => {
        const user: User | null = data.user;

        if (user?.is_admin) {
          setIsAdmin(true);
          loadProducts();
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const urls = activePreviewUrls.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function clearSelectedPhotos() {
    const urls = activePreviewUrls.current;
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls.clear();
    setSelectedPhotos([]);
  }

  async function loadProducts() {
    const response = await fetch(`${API_URL}/api/products`);
    const data = await response.json();
    setProducts(data);
  }

  function handleChange(field: keyof ProductForm, value: string) {
    setProduct({
      ...product,
      [field]: value,
    });
  }

  // Добавление выбранных фотографий
  function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);

    if (existingImages.length + selectedPhotos.length + files.length > 10) {
      setMessage("Можно добавить не более 10 фотографий");
      event.target.value = "";
      return;
    }

    const photos = files.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      activePreviewUrls.current.add(previewUrl);
      return { file, previewUrl };
    });
    setSelectedPhotos((current) => [...current, ...photos]);
    setMessage("");

    // Позволяем повторно выбрать тот же файл
    event.target.value = "";
  }

  // Удаление уже загруженной фотографии
  function removeExistingImage(index: number) {
    setExistingImages(existingImages.filter((_, i) => i !== index));
  }

  // Удаление выбранной фотографии
  function removeSelectedImage(index: number) {
    const { previewUrl } = selectedPhotos[index];
    URL.revokeObjectURL(previewUrl);
    activePreviewUrls.current.delete(previewUrl);
    setSelectedPhotos((current) =>
      current.filter((photo) => photo.previewUrl !== previewUrl),
    );
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    setMessage("");

    try {
      let uploadedImages: string[] = [];

      // Сначала загружаем новые фотографии на сервер
      if (selectedPhotos.length > 0) {
        const formData = new FormData();

        selectedPhotos.forEach(({ file }) => {
          formData.append("images", file);
        });

        const uploadResponse = await fetch(
          `${API_URL}/api/admin/upload-images`,
          {
            method: "POST",
            credentials: "include",
            body: formData,
          },
        );

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok) {
          setMessage(uploadData.message || "Ошибка загрузки фотографий");
          return;
        }

        uploadedImages = uploadData.images;
      }

      // Объединяем старые и новые фотографии
      const images = [...existingImages, ...uploadedImages];

      // Превращаем текст характеристик в объект
      const specifications: Record<string, string> = {};

      product.specificationsText.split("\n").forEach((line) => {
        const separatorIndex = line.indexOf(":");

        if (separatorIndex !== -1) {
          const key = line.slice(0, separatorIndex).trim();
          const value = line.slice(separatorIndex + 1).trim();

          if (key && value) {
            specifications[key] = value;
          }
        }
      });

      const url = editId
        ? `${API_URL}/api/products/${editId}`
        : `${API_URL}/api/products`;

      const response = await fetch(url, {
        method: editId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          name: product.name,
          description: product.description,
          price: Number(product.price),
          unit: product.unit,
          category: product.category,
          image: images[0] || null,
          images,
          specifications,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Ошибка сохранения товара");
        return;
      }

      setMessage(editId ? "Товар изменён" : "Товар добавлен");

      setProduct(emptyProduct);
      setEditId(null);
      setExistingImages([]);
      clearSelectedPhotos();

      await loadProducts();
    } catch (error) {
      console.error(error);
      setMessage("Не удалось подключиться к серверу");
    }
  }

  function editProduct(item: Product) {
    setEditId(item.id);

    setProduct({
      name: item.name,
      description: item.description || "",
      price: item.price,
      unit: item.unit || "шт.",
      category: item.category || "Другое",
      specificationsText: Object.entries(item.specifications || {})
        .map(([key, value]) => `${key}: ${value}`)
        .join("\n"),
    });

    // Если массив images пустой, используем старое поле image
    const images =
      item.images && item.images.length > 0
        ? item.images
        : item.image
          ? [item.image]
          : [];

    setExistingImages(images);
    clearSelectedPhotos();
    setMessage("");
  }

  function cancelEdit() {
    setEditId(null);
    setProduct(emptyProduct);
    setExistingImages([]);
    clearSelectedPhotos();
    setMessage("");
  }

  async function deleteProduct(id: number) {
    if (!confirm("Удалить этот товар?")) {
      return;
    }

    const response = await fetch(`${API_URL}/api/products/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok) {
      setMessage(data.message || "Ошибка удаления");
      return;
    }

    setMessage("Товар удалён");
    await loadProducts();
  }

  // Преобразуем адрес фотографии в полный URL
  function getImageUrl(image: string) {
    if (image.startsWith("http://") || image.startsWith("https://")) {
      return image;
    }

    return `${API_URL}${image}`;
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <section className="admin">
      <a href="/" className="admin-home-button">
        ← Вернуться на главную
      </a>

      <h2>Панель администратора</h2>

      <button
        className="admin-orders-link"
        onClick={() => (window.location.href = "/admin/orders")}
      >
        Заказы покупателей →
      </button>

      <form className="admin-form" onSubmit={saveProduct}>
        <h3>{editId ? "Изменить товар" : "Добавить товар"}</h3>

        <input
          placeholder="Название"
          value={product.name}
          onChange={(event) => handleChange("name", event.target.value)}
          required
        />

        <textarea
          placeholder="Описание"
          value={product.description}
          onChange={(event) => handleChange("description", event.target.value)}
        />

        <input
          type="number"
          placeholder="Цена"
          value={product.price}
          onChange={(event) => handleChange("price", event.target.value)}
          min="0.01"
          step="0.01"
          required
        />

        <input
          placeholder="Единица измерения"
          value={product.unit}
          onChange={(event) => handleChange("unit", event.target.value)}
        />

        <select
          value={product.category}
          onChange={(event) => handleChange("category", event.target.value)}
        >
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <h4>Фотографии товара</h4>

        <p>
          Можно загрузить до 10 фотографий. Первая фотография будет основной.
        </p>

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={handleImageChange}
        />

        {(existingImages.length > 0 || selectedPhotos.length > 0) && (
          <div className="admin-images-preview">
            {existingImages.map((image, index) => (
              <div className="admin-image-item" key={`old-${index}`}>
                <img
                  src={getImageUrl(image)}
                  alt={`Фотография товара ${index + 1}`}
                />

                <button
                  type="button"
                  onClick={() => removeExistingImage(index)}
                >
                  Удалить
                </button>

                {index === 0 && selectedPhotos.length === 0 && (
                  <span>Основная</span>
                )}
              </div>
            ))}

            {selectedPhotos.map(({ previewUrl }, index) => (
              <div className="admin-image-item" key={previewUrl}>
                <img
                  src={previewUrl}
                  alt={`Новая фотография ${index + 1}`}
                />

                <button
                  type="button"
                  onClick={() => removeSelectedImage(index)}
                >
                  Удалить
                </button>

                {existingImages.length === 0 && index === 0 && (
                  <span>Основная</span>
                )}
              </div>
            ))}
          </div>
        )}

        <h4>Характеристики товара</h4>

        <textarea
          placeholder={
            "Указывайте характеристики в формате:\nБренд: Samsung\nПамять: 256 ГБ\nЦвет: Чёрный"
          }
          value={product.specificationsText}
          onChange={(event) =>
            handleChange("specificationsText", event.target.value)
          }
        />

        <button type="submit">
          {editId ? "Сохранить изменения" : "Добавить товар"}
        </button>

        {editId && (
          <button type="button" onClick={cancelEdit}>
            Отмена
          </button>
        )}

        {message && <p>{message}</p>}
      </form>

      <h3>Товары магазина</h3>

      {products.map((item) => (
        <div className="admin-product" key={item.id}>
          <span>
            {item.name} ({item.category || "Другое"}) —{" "}
            {Number(item.price).toLocaleString("ru-RU")} ₽
          </span>

          <div>
            <button onClick={() => editProduct(item)}>Изменить</button>

            <button
              className="remove-button"
              onClick={() => deleteProduct(item.id)}
            >
              Удалить
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

export default Admin;
