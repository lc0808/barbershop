import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { WakingNotice } from '../components/layout/WakingNotice';
import { AgendaPage } from '../features/admin/AgendaPage';
import { ManageHubPage } from '../features/admin/ManageHub';
import { FaqPage } from '../features/admin/FaqPage';
import { GalleryPage } from '../features/admin/GalleryPage';
import { SettingsPage } from '../features/admin/SettingsPage';
import { ProfessionalsPage } from '../features/admin/ProfessionalsPage';
import { StaffPage } from '../features/admin/StaffPage';
import { ServicesPage } from '../features/admin/ServicesPage';
import { HoursPage } from '../features/admin/HoursPage';
import { LoginPage } from '../features/admin/LoginPage';
import { TimeOffPage } from '../features/admin/TimeOffPage';
import { RequireSession } from '../features/admin/RequireSession';
import { BookingPage } from '../features/booking/BookingPage';
import { DetailsStep } from '../features/booking/DetailsStep';
import { ProfessionalStep } from '../features/booking/ProfessionalStep';
import { ReschedulePage } from '../features/booking/ReschedulePage';
import { ServicesStep } from '../features/booking/ServicesStep';
import { TimeStep } from '../features/booking/TimeStep';
import { HomePage } from '../features/home/HomePage';
import { NotFoundPage } from '../features/NotFoundPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '/agendar', element: <Navigate to="/agendar/servicos" replace /> },
  { path: '/agendar/servicos', element: <ServicesStep /> },
  { path: '/agendar/profissional', element: <ProfessionalStep /> },
  { path: '/agendar/horario', element: <TimeStep /> },
  { path: '/agendar/dados', element: <DetailsStep /> },
  { path: '/agendamento/:token', element: <BookingPage /> },
  { path: '/agendamento/:token/remarcar', element: <ReschedulePage /> },
  { path: '/painel/entrar', element: <LoginPage /> },
  { path: '/painel', element: <RequireSession>{(user) => <AgendaPage user={user} />}</RequireSession> },
  {
    path: '/painel/folgas',
    element: <RequireSession>{(user) => <TimeOffPage user={user} />}</RequireSession>,
  },
  {
    path: '/painel/horarios',
    element: <RequireSession>{(user) => <HoursPage user={user} />}</RequireSession>,
  },
  {
    path: '/painel/servicos',
    element: <RequireSession>{(user) => <ServicesPage user={user} />}</RequireSession>,
  },
  {
    path: '/painel/profissionais',
    element: <RequireSession>{(user) => <ProfessionalsPage user={user} />}</RequireSession>,
  },
  {
    path: '/painel/equipe',
    element: <RequireSession>{(user) => <StaffPage user={user} />}</RequireSession>,
  },
  {
    path: '/painel/perguntas',
    element: <RequireSession>{(user) => <FaqPage user={user} />}</RequireSession>,
  },
  {
    path: '/painel/galeria',
    element: <RequireSession>{(user) => <GalleryPage user={user} />}</RequireSession>,
  },
  {
    path: '/painel/configuracoes',
    element: <RequireSession>{(user) => <SettingsPage user={user} />}</RequireSession>,
  },
  {
    path: '/painel/mais',
    element: <RequireSession>{(user) => <ManageHubPage user={user} />}</RequireSession>,
  },
  { path: '*', element: <NotFoundPage /> },
]);

/** Raiz da aplicação: cache de dados e rotas. */
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WakingNotice />
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
