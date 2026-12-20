import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import styles from './AuthForm.module.css';

function validate({ name, email, password }) {
  const errors = {};
  if (name.trim().length < 2 || name.trim().length > 50) {
    errors.name = 'Name must be between 2 and 50 characters';
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    errors.email = 'Enter a valid email address';
  }
  if (password.length < 8 || password.length > 72) {
    errors.password = 'Password must be between 8 and 72 characters';
  }
  return errors;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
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
      await register(form.name, form.email, form.password);
      navigate('/carts', { replace: true });
    } catch (error) {
      setServerError(error);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={`${styles.container} ${styles.register}`}>
      <h1>Create Account</h1>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <label className={styles.visuallyHidden} htmlFor="name">
          Username
        </label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          placeholder="Username"
          value={form.name}
          onChange={handleChange}
        />
        {fieldErrors.name && <p className={styles.error}>{fieldErrors.name}</p>}
        {serverError?.details?.find?.((d) => d.path?.[0] === 'name') && (
          <p className={styles.error}>Invalid name</p>
        )}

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
        {serverError?.code === 'EMAIL_TAKEN' && (
          <p className={styles.error}>{serverError.message}</p>
        )}

        <label className={styles.visuallyHidden} htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="Password"
          value={form.password}
          onChange={handleChange}
        />
        {fieldErrors.password && <p className={styles.error}>{fieldErrors.password}</p>}

        {serverError && serverError.code !== 'EMAIL_TAKEN' && (
          <p className={styles.error}>{serverError.message}</p>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign Up'}
        </button>
      </form>
      <p className={styles.footer}>
        <Link to="/login">Back to Login</Link>
      </p>
    </div>
  );
}
