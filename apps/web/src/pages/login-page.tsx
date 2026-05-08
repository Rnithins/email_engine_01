import { useMutation } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/client';
import { AuthShell } from '../components/auth/auth-shell';
import { useAuthStore } from '../store/auth-store';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (response) => {
      setSession(response.data);
      navigate('/');
    },
    onError: () => setError('Invalid credentials or unavailable API.'),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      email: String(form.get('email')),
      password: String(form.get('password')),
    });
  };

  return (
    <AuthShell
      eyebrow="Secure Access"
      title="Sign in"
      description="Authenticate to monitor uploads, contacts, campaigns, queues, and realtime delivery health."
      footer={
        <>
          No account?{' '}
          <Link to="/register" className="font-semibold text-sea transition hover:text-ink dark:hover:text-white">
            Register here
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <input
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          required
          className="glass-input w-full"
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          required
          className="glass-input w-full"
        />
        {error ? <p className="text-sm text-rose-500">{error}</p> : null}
        <button type="submit" className="gradient-button w-full py-3.5">
          {mutation.isPending ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}
