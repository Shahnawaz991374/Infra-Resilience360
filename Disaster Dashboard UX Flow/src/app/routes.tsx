import { createBrowserRouter } from 'react-router';
import Dashboard from './pages/Dashboard';
import DisasterDetail from './pages/DisasterDetail';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Dashboard,
  },
  {
    path: '/disaster/:id',
    Component: DisasterDetail,
  },
  {
    path: '*',
    Component: Dashboard,
  },
]);
