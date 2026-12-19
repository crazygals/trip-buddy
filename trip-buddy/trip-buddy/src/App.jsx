import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { isConfigured } from './lib/supabase';
import { FullSpinner } from './components/ui';
import AuthPage from './pages/AuthPage';
import TripsPage from './pages/TripsPage';
import JoinPage from './pages/JoinPage';
import SetupNeeded from './pages/SetupNeeded';
import TripLayout from './components/TripLayout';
import Home from './pages/Home';
import Itinerary from './pages/Itinerary';
import Expenses from './pages/Expenses';
import Packing from './pages/Packing';
import MoodBoard from './pages/MoodBoard';
import More from './pages/More';
import Reminders from './pages/Reminders';
import Converter from './pages/Converter';
import Settings from './pages/Settings';
import Polls from './pages/Polls';
import Documents from './pages/Documents';
import Recap from './pages/Recap';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  if (!isConfigured) return <SetupNeeded />;
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="/" element={<RequireAuth><TripsPage /></RequireAuth>} />
      <Route path="/join/:code" element={<RequireAuth><JoinPage /></RequireAuth>} />
      <Route path="/trip/:tripId" element={<RequireAuth><TripLayout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="plan" element={<Itinerary />} />
        <Route path="money" element={<Expenses />} />
        <Route path="pack" element={<Packing />} />
        <Route path="mood" element={<MoodBoard />} />
        <Route path="more" element={<More />} />
        <Route path="reminders" element={<Reminders />} />
        <Route path="convert" element={<Converter />} />
        <Route path="settings" element={<Settings />} />
        <Route path="polls" element={<Polls />} />
        <Route path="docs" element={<Documents />} />
        <Route path="recap" element={<Recap />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
