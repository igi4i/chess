import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { shop } from './config'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { TrainersPage } from './pages/TrainersPage'
import { TrainerPage } from './pages/TrainerPage'
import { WorldChampionshipPage } from './pages/WorldChampionshipPage'
import { MatchPage } from './pages/MatchPage'
import { EnginePlayPage } from './pages/EnginePlayPage'
import { BuyPage } from './pages/BuyPage'
import { CartPage } from './pages/CartPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { ContactsPage } from './pages/ContactsPage'
import { NotFoundPage } from './pages/NotFoundPage'

/**
 * HashRouter выбран сознательно: прототип должен открываться
 * на любом статическом хостинге и даже из файла, без настройки rewrite-правил.
 * При переезде на серверный рендеринг достаточно заменить на BrowserRouter.
 */
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="trainers" element={<TrainersPage />} />
          <Route path="trainers/:slug" element={<TrainerPage />} />
          <Route path="world-championship" element={<WorldChampionshipPage />} />
          <Route path="world-championship/:slug" element={<MatchPage />} />
          <Route path="engine-play" element={<EnginePlayPage />} />
          <Route path="buy" element={<BuyPage />} />
          <Route path="cart" element={shop.enabled ? <CartPage /> : <Navigate to="/buy" replace />} />
          <Route path="checkout" element={shop.enabled ? <CheckoutPage /> : <Navigate to="/buy" replace />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
