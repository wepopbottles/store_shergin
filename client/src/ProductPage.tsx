
import { useEffect, useState } from "react";
import Reviews from "./Reviews";
import "./App.css";

type Product = {
  id: number;
  name: string;
  description: string;
  price: string;
  unit: string;
  image: string;
  images: string[];
  specifications: Record<string, string>;
  average_rating: number | string;
  review_count: number;
};

type Props = {
  productId: number;
};

function ProductPage({ productId }: Props) {
  const [product, setProduct] = useState<Product | null>(null);
  const [selectedImage, setSelectedImage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`http://localhost:3000/api/products/${productId}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Товар не найден");
        }

        return response.json();
      })
      .then((data) => {
        setProduct(data);

        const photos =
          data.images?.length > 0
            ? data.images
            : data.image
              ? [data.image]
              : [];

        setSelectedImage(photos[0] || "");
      })
      .catch(() => {
        setError("Не удалось загрузить товар");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [productId]);

  if (loading) {
    return <div className="product-page">Загружаем товар...</div>;
  }

  if (error || !product) {
    return <div className="product-page">{error || "Товар не найден"}</div>;
  }

  const photos =
    product.images?.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];

  return (
    <div className="product-page">
      <button
        className="back-button"
        onClick={() => {
          window.location.href = "/";
        }}
      >
        ← Вернуться в каталог
      </button>

      <div className="product-detail">
        <div className="product-gallery">
          <div className="main-product-image">
            {selectedImage ? (
              <img src={selectedImage} alt={product.name} />
            ) : (
              <span>✦ NOVA</span>
            )}
          </div>

          <div className="product-thumbnails">
            {photos.map((photo, index) => (
              <button
                key={index}
                className={
                  selectedImage === photo
                    ? "thumbnail active"
                    : "thumbnail"
                }
                onClick={() => setSelectedImage(photo)}
              >
                <img src={photo} alt={`${product.name} ${index + 1}`} />
              </button>
            ))}
          </div>
        </div>

        <div className="product-detail-info">
          <span className="section-label">КАТАЛОГ NOVA</span>

          <h1>{product.name}</h1>

          <div className="product-rating">
            <span className="rating-stars">
              {"★".repeat(
                Math.round(Number(product.average_rating))
              )}
              {"☆".repeat(
                5 - Math.round(Number(product.average_rating))
              )}
            </span>

            <span className="rating-count">
              {Number(product.average_rating).toFixed(1)}
              {" "}({product.review_count} отзывов)
            </span>
          </div>

          <h2>
            {Number(product.price).toLocaleString("ru-RU")} ₽
          </h2>

          <p>{product.description}</p>
        </div>
      </div>

      <section className="specifications">
        <h2>Характеристики</h2>

        {product.specifications &&
        Object.keys(product.specifications).length > 0 ? (
          <table>
            <tbody>
              {Object.entries(product.specifications).map(
                ([name, value]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{value}</td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        ) : (
          <p>Характеристики пока не добавлены.</p>
        )}
      </section>

      <section className="product-reviews-section">
        <Reviews productId={product.id} />
      </section>
    </div>
  );
}

export default ProductPage;
