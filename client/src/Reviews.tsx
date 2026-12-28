import { formatDate } from "./dateFormatting";
import { API_URL } from "./apiConfig";
import { useEffect, useState } from "react";

type Review = {
  id: number;
  name: string;
  rating: number;
  comment: string;
  created_at: string;
};

type Props = {
  productId: number;
};

function Reviews({ productId }: Props) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [canReview, setCanReview] = useState(false);
  const [isCheckingReviewEligibility, setIsCheckingReviewEligibility] = useState(true);

  async function loadReviews() {
    try {
      const response = await fetch(
        `${API_URL}/api/products/${productId}/reviews`
      );

      const data = await response.json();

      if (response.ok) {
        setReviews(data);
      }
    } catch {
      setMessage("Не удалось загрузить отзывы");
    }
  }

  async function checkReviewEligibility() {
    try {
      const response = await fetch(
        `${API_URL}/api/products/${productId}/can-review`,
        {
          credentials: "include",
        }
      );

      const data = await response.json();

      setCanReview(data.canReview === true);
    } catch {
      setCanReview(false);
    } finally {
      setIsCheckingReviewEligibility(false);
    }
  }

  useEffect(() => {
    loadReviews();
    checkReviewEligibility();
  }, [productId]);

  async function submitReview(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/products/${productId}/reviews`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            rating: Number(rating),
            comment,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Ошибка добавления отзыва");
        return;
      }

      setMessage("Отзыв добавлен");
      setComment("");
      setRating("5");

      await loadReviews();
      await checkReviewEligibility();
    } catch {
      setMessage("Не удалось подключиться к серверу");
    }
  }

  return (
    <div className="reviews">
      <h2>Отзывы покупателей</h2>

      {reviews.length === 0 && (
        <p>Пока нет отзывов. Будьте первым!</p>
      )}

      {reviews.map((review) => (
        <div className="review" key={review.id}>
          <strong>{review.name}</strong>

          <p className="rating-stars">
            {"★".repeat(review.rating)}
            {"☆".repeat(5 - review.rating)}
          </p>

          <p>{review.comment}</p>

          <small>
            {formatDate(review.created_at)}
          </small>
        </div>
      ))}

      <div className="review-form">
        <h3>Оставить отзыв</h3>

        {isCheckingReviewEligibility ? (
          <p>Проверяем возможность оставить отзыв...</p>
        ) : canReview ? (
          <form onSubmit={submitReview}>
            <label>Оценка:</label>

            <select
              value={rating}
              onChange={(event) => setRating(event.target.value)}
            >
              <option value="5">5 — Отлично</option>
              <option value="4">4 — Хорошо</option>
              <option value="3">3 — Нормально</option>
              <option value="2">2 — Плохо</option>
              <option value="1">1 — Очень плохо</option>
            </select>

            <textarea
              placeholder="Напишите свой отзыв"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              required
            />

            <button type="submit">Отправить отзыв</button>
          </form>
        ) : (
          <p>
            Оставить отзыв могут только пользователи,
            которые приобрели этот товар.
          </p>
        )}

        {message && <p>{message}</p>}
      </div>
    </div>
  );
}

export default Reviews;
