import { useState } from 'react';
import { useAuthControllerLoginMutation } from '@open-kingdom/shared-frontend-data-access-api-client';
import {
  Button,
  Input,
  Label,
  Card,
  CardContent,
} from '@open-kingdom/shared-frontend-ui-primitives';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [login, { isLoading, error }] = useAuthControllerLoginMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Sets the session cookie and refetches the current user
      await login({ loginDto: { email, password } }).unwrap();
    } catch {
      // Error state handled by RTK Query
    }
  };

  return (
    <Card className="max-w-md mx-auto mt-8">
      <CardContent className="p-6">
        <h1 className="text-2xl font-bold mb-4 text-foreground">Login</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email" className="mb-1">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gmail.com"
              required
            />
          </div>
          <div>
            <Label htmlFor="password" className="mb-1">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="admin"
              required
            />
          </div>
          {error && (
            <p className="text-destructive text-sm">Invalid credentials</p>
          )}
          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? 'Logging in...' : 'Login'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
