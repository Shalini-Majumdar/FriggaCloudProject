import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import styles from './AuthForm.module.css';

function validate({ email, password }) {
  const errors = {};
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    errors.email = 'Enter a valid email address';
  }
  if (password.length === 0) {
    errors.password = 'Password is required';
  }
  return errors;
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validate(form);
    setFieldErrors(errors);
    setServerError(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await login(form.email, form.password);
      navigate('/carts', { replace: true });
    } catch (error) {
      setServerError(error);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.container}>
      <h1>Welcome back</h1>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <label className={styles.visuallyHidden} htmlFor="email">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Email address"
          value={form.email}
          onChange={handleChange}
        />
        {fieldErrors.email && <p className={styles.error}>{fieldErrors.email}</p>}

        <label className={styles.visuallyHidden} htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Password"
          value={form.password}
          onChange={handleChange}
        />
        {fieldErrors.password && <p className={styles.error}>{fieldErrors.password}</p>}

        {serverError && <p className={styles.error}>{serverError.message}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log In'}
        </button>
      </form>
      <p className={styles.footer}>
        Don’t have an account? <Link to="/register">Sign Up!</Link>
      </p>
    </div>
  );
}
