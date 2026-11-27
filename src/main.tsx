import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Shell } from './components/Shell.tsx';
import { GreenhouseView } from './views/GreenhouseView.tsx';
import { PersonView } from './views/PersonView.tsx';
import { WateringView } from './views/WateringView.tsx';
import { CirclesView } from './views/CirclesView.tsx';
import { SettingsView } from './views/SettingsView.tsx';
import { LabView } from './views/LabView.tsx';
import './styles.css';

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 5_000, refetchOnWindowFocus: true } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Shell>
          <Routes>
            <Route path="/" element={<GreenhouseView />} />
            <Route path="/person/:id" element={<PersonView />} />
            <Route path="/watering" element={<WateringView />} />
            <Route path="/circles" element={<CirclesView />} />
            <Route path="/settings" element={<SettingsView />} />
            <Route path="/lab" element={<LabView />} />
          </Routes>
        </Shell>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
