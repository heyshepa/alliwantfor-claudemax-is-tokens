import { createBrowserRouter } from 'react-router'
import { Layout } from '@/components/Layout'
import { RequireAuth } from '@/components/AuthProvider'
import { HomePage } from '@/pages/HomePage'
import { AuthPage } from '@/pages/AuthPage'
import { FamiliesPage } from '@/pages/FamiliesPage'
import { JoinPage } from '@/pages/JoinPage'
import { FamilyPage } from '@/pages/FamilyPage'
import { RiddleEditorPage } from '@/pages/RiddleEditorPage'
import { QuestPage } from '@/pages/QuestPage'
import { NotificationsPage } from '@/pages/NotificationsPage'
import { AdminPage } from '@/pages/AdminPage'
import { PoleNordPage } from '@/pages/PoleNordPage'
import { BlackjackPage } from '@/pages/BlackjackPage'
import { RadarPage } from '@/pages/RadarPage'
import { CreditsPage } from '@/pages/CreditsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const auth = (el: React.ReactNode) => <RequireAuth>{el}</RequireAuth>

// Une route par page. Ajouter une page = créer src/pages/XxxPage.tsx puis une ligne ici.
export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/connexion', element: <AuthPage mode="login" /> },
      { path: '/inscription', element: <AuthPage mode="register" /> },
      { path: '/familles', element: auth(<FamiliesPage />) },
      { path: '/rejoindre/:code', element: auth(<JoinPage />) },
      { path: '/familles/:id', element: auth(<FamilyPage />) },
      { path: '/familles/:id/mon-enigme', element: auth(<RiddleEditorPage />) },
      { path: '/familles/:id/enigme', element: auth(<QuestPage />) },
      { path: '/notifications', element: auth(<NotificationsPage />) },
      { path: '/atelier', element: auth(<AdminPage />) },
      { path: '/pole-nord', element: <PoleNordPage /> },
      { path: '/casino', element: <BlackjackPage /> },
      { path: '/radar', element: <RadarPage /> },
      { path: '/credits', element: <CreditsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
