import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { AppUpdater } from './updates/AppUpdater';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* 표지가 옮겨 가려면 화면이 바로 바뀌어야 한다(components/pageMotion.ts) */}
    <BrowserRouter useTransitions={false}>
      <App />
      <AppUpdater />
    </BrowserRouter>
  </StrictMode>,
);
