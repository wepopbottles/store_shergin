import { API_URL } from "./apiConfig";
import { useEffect, useState, type FormEvent } from "react";

type User = {
  id: number;
  name: string;
  email: string;
  phone?: string;
  is_admin: boolean;
  is_regular: boolean;
};

type AuthProps = {
  onUserChange: (user: User | null) => void;
};

function Auth({ onUserChange }: AuthProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthPanelOpen, setIsAuthPanelOpen] = useState(false);
  const [isRegister, setIsRegister] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [captchaQuestion, setCaptchaQuestion] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");

  function syncCurrentUser(newUser: User | null) {
    setUser(newUser);
    onUserChange(newUser);
  }

  useEffect(() => {
    fetch(`${API_URL}/api/auth/me`, {
      credentials: "include",
    })
      .then((response) => response.json())
      .then((data) => syncCurrentUser(data.user || null))
      .catch(() => syncCurrentUser(null));
  }, []);

  useEffect(() => {
    if (isRegister && isAuthPanelOpen) {
      fetch(`${API_URL}/api/captcha`, {
        credentials: "include",
      })
        .then((response) => response.json())
        .then((data) => setCaptchaQuestion(data.question))
        .catch(() => setMessage("Не удалось загрузить CAPTCHA"));
    }
  }, [isRegister, isAuthPanelOpen]);

  async function submitAuthForm(event: FormEvent) {
    event.preventDefault();
    setMessage("");

    const url = isRegister
      ? `${API_URL}/api/register`
      : `${API_URL}/api/login`;

    const body = isRegister
      ? { name, email, phone, password, captchaAnswer }
      : { email, password };

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Произошла ошибка");
        return;
      }

      syncCurrentUser(data.user);
      setMessage(data.message || "Успешно");
      setPassword("");
      setCaptchaAnswer("");
    } catch {
      setMessage("Не удалось подключиться к серверу");
    }
  }

  async function logout() {
    try {
      const response = await fetch(`${API_URL}/api/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        setMessage("Ошибка выхода из аккаунта");
        return;
      }

      syncCurrentUser(null);
      setMessage("Вы вышли из аккаунта");
      setIsAuthPanelOpen(false);
    } catch {
      setMessage("Ошибка выхода из аккаунта");
    }
  }

  return (
    <div className="profile-container">
      <button
        className="profile-button"
        onClick={() => {
          if (user) {
            window.location.href = "/profile";
          } else {
            setIsAuthPanelOpen(!isAuthPanelOpen);
          }
        }}
        title="Профиль"
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M5 21c0-4 3-7 7-7s7 3 7 7" />
        </svg>
      </button>

      {isAuthPanelOpen && (
        <div className="profile-dropdown">
          {user ? (
            <>
              <div className="profile-heading">
                <div className="profile-avatar">
                  {user.name.charAt(0).toUpperCase()}
                </div>

                <div>
                  <strong>{user.name}</strong>
                  <span>{user.is_admin ? "Администратор" : "Покупатель"}</span>
                </div>
              </div>

              <div className="profile-info">
                <p>
                  <span>Email</span>
                  <strong>{user.email}</strong>
                </p>

                {user.phone && (
                  <p>
                    <span>Телефон</span>
                    <strong>{user.phone}</strong>
                  </p>
                )}

                <p>
                  <span>Статус</span>
                  <strong>
                    {user.is_regular
                      ? "Постоянный покупатель"
                      : "Обычный покупатель"}
                  </strong>
                </p>
              </div>

              <button className="profile-logout" onClick={logout}>
                Выйти из аккаунта
              </button>
            </>
          ) : (
            <>
              <h3>{isRegister ? "Регистрация" : "Вход в аккаунт"}</h3>

              <form onSubmit={submitAuthForm}>
                {isRegister && (
                  <>
                    <input
                      placeholder="Имя"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                    />

                    <input
                      placeholder="Телефон"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                    />
                  </>
                )}

                <input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />

                <input
                  type="password"
                  placeholder="Пароль"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />

                {isRegister && (
                  <>
                    <p className="captcha-question">
                      Решите пример: {captchaQuestion}
                    </p>

                    <input
                      type="number"
                      placeholder="Ответ"
                      value={captchaAnswer}
                      onChange={(event) => setCaptchaAnswer(event.target.value)}
                      required
                    />
                  </>
                )}

                <button className="profile-submit" type="submit">
                  {isRegister ? "Зарегистрироваться" : "Войти"}
                </button>
              </form>

              <button
                className="profile-switch"
                onClick={() => {
                  setIsRegister(!isRegister);
                  setMessage("");
                }}
              >
                {isRegister ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}
              </button>
            </>
          )}

          {message && <p className="profile-message">{message}</p>}
        </div>
      )}
    </div>
  );
}

export default Auth;
