import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../services/api.js';

export default function Register() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = fields.get('name').trim();
    const email = fields.get('email').trim();
    const password = fields.get('password');

    if (!name || !email || !password.trim()) {
      setError('Enter your name, email, and password.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (Array.from(password).length < 8 || new TextEncoder().encode(password).length > 72) {
      setError('Use at least 8 characters and at most 72 UTF-8 bytes for your password.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await api.post('/auth/register', { name, email, password });
      navigate('/login', { replace: true, state: { registered: true, email } });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to create your account right now. Try again shortly.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="page-card auth-card">
      <h1>Student registration</h1>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="register-name">Name</label>
        <input id="register-name" name="name" autoComplete="name" required />
        <label htmlFor="register-email">Email</label>
        <input id="register-email" name="email" type="email" autoComplete="email" required />
        <label htmlFor="register-password">Password</label>
        <input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          aria-describedby="password-hint"
          required
        />
        <p id="password-hint" className="field-hint">Use at least 8 characters.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create student account'}
        </button>
      </form>
      <p className="auth-footer">Already registered? <Link to="/login">Sign in</Link></p>
    </section>
  );
}
