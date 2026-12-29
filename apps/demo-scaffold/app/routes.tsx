import { createBrowserRouter } from 'react-router';
import { crmRoutes } from '@open-kingdom/crm-frontend-feature-crm';
import { AppLayout } from './app-layout';
import { SignedInRoutes } from './components/require-session';
import AboutComponent from './routes/about';
import { Home } from './routes/home';
import Profile from './routes/profile';
import UserManagement from './routes/user-management';
import AcceptInvitationRoute from './routes/accept-invitation';
import GcsDemo from './routes/gcs-demo';
import GmailDemo from './routes/gmail-demo';
import YouTubeDemo from './routes/youtube-demo';
import AppleMusicDemo from './routes/apple-music-demo';
import GoogleAuthDemo from './routes/google-auth-demo';
import PortLeaseDemo from './routes/port-lease-demo';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: AppLayout,
    children: [
      { path: '', Component: Home },
      { path: 'about', Component: AboutComponent },
      { path: 'profile', Component: Profile },
      { path: 'accept-invitation', Component: AcceptInvitationRoute },
      {
        Component: SignedInRoutes,
        children: [
          { path: 'admin/users', Component: UserManagement },
          ...crmRoutes,
        ],
      },
      { path: 'gcs-demo', Component: GcsDemo },
      { path: 'gmail-demo', Component: GmailDemo },
      { path: 'youtube-demo', Component: YouTubeDemo },
      { path: 'apple-music-demo', Component: AppleMusicDemo },
      { path: 'google-auth-demo', Component: GoogleAuthDemo },
      { path: 'port-lease-demo', Component: PortLeaseDemo },
    ],
  },
]);
