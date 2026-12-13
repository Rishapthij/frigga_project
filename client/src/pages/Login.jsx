import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiErrorMessage } from '../services/api.js';

export default function Login() {
  const { signIn } = useAuth();
  const { state } = useLocation();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const email = fields.get('email').trim();
    const password = fields.get('password');

    if (!email || !password.trim()) {
      setError('Enter your email and password.');
      return;
    }
    if (form.elements.email.validity.typeMismatch) {
      setError('Enter a valid email address.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await signIn({ email, password });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to sign in right now. Try again shortly.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="page-card auth-card">
      <h1>Sign in to LabFix</h1>
      {state?.registered && <p className="auth-success" role="status">Student account created. Sign in to continue.</p>}
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="login-email">Email</label>
        <input id="login-email" name="email" type="email" autoComplete="username" defaultValue={state?.email} required />
        <label htmlFor="login-password">Password</label>
        <input id="login-password" name="password" type="password" autoComplete="current-password" required />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="auth-footer">New student? <Link to="/register">Create an account</Link></p>
    </section>
  );
}
