import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  it('renders the platform title', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BrowserRouter>
          <LoginPage />
        </BrowserRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Platform Control Tower/i)).toBeInTheDocument();
  });
});
