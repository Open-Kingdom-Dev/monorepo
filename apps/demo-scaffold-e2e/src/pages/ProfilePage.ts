import { Page } from '@playwright/test';

export class ProfilePage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/profile');
  }

  async login(email: string, password: string) {
    await this.page.getByLabel('Email').fill(email);
    await this.page.getByLabel('Password').fill(password);
    await this.page.getByRole('button', { name: 'Login' }).click();
  }

  getLoginHeading() {
    return this.page.getByRole('heading', { name: 'Login' });
  }

  getProfileHeading() {
    return this.page.getByRole('heading', { name: 'Profile' });
  }
}
