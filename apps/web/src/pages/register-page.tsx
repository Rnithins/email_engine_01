import { useMutation } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/client';
import { AuthShell } from '../components/auth/auth-shell';
import { useAuthStore } from '../store/auth-store';

function getRegistrationErrorMessage(error: unknown) {
  if (!error || typeof error !== 'object') {
    return 'Registration failed. The API may be unavailable.';
  }

  const networkError = error as {
    code?: string;
    message?: string;
    request?: unknown;
    response?: {
      data?: {
        message?: string | string[];
        error?: {
          message?: string | string[];
        };
      };
    };
  };

  if (!('response' in networkError) || !networkError.response) {
    if (networkError.request) {
      return 'Unable to reach the API. Make sure the local backend is running on http://127.0.0.1:4000.';
    }

    if (typeof networkError.message === 'string' && networkError.message.trim()) {
      return networkError.message;
    }

    return 'Registration failed. The API may be unavailable.';
  }

  const response = networkError.response;

  const message = response?.data?.error?.message ?? response?.data?.message;

  if (Array.isArray(message)) {
    return message.join(', ');
  }

  if (typeof message === 'string' && message.trim()) {
    return message;
  }

  return 'Registration failed. The API may be unavailable.';
}

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: (response) => {
      setError('');
      setSession(response.data);
      navigate('/');
    },
    onError: (mutationError) => setError(getRegistrationErrorMessage(mutationError)),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      email: String(form.get('email')),
      password: String(form.get('password')),
      firstName: String(form.get('firstName')),
      lastName: String(form.get('lastName')),
    });
  };

  return (
    <AuthShell
      eyebrow="Operator Onboarding"
      title="Create access"
      description="Set up a secure operator account with a clean onboarding flow and immediate access to the dashboard."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-sea transition hover:text-ink dark:hover:text-white">
            Back to sign in
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <input
          name="firstName"
          placeholder="First name"
          autoComplete="given-name"
          required
          className="glass-input w-full"
        />
        <input
          name="lastName"
          placeholder="Last name"
          autoComplete="family-name"
          required
          className="glass-input w-full"
        />
        <input
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          required
          className="glass-input w-full"
        />
        <div className="space-y-2">
          <input
            name="password"
            type="password"
            placeholder="Password"
            autoComplete="new-password"
            required
            minLength={10}
            className="glass-input w-full"
          />
          <p className="text-xs text-ash/70 dark:text-white/56">Use at least 10 characters.</p>
        </div>
        {error ? <p className="text-sm text-rose-500">{error}</p> : null}
        <button type="submit" className="gradient-button w-full py-3.5">
          {mutation.isPending ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
