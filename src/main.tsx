import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import App from './app/App';
import './styles/tokens.css';
import './styles/global.css';
import './styles/components.css';
import './styles/validation-page.css';
import './styles/client.css';
import './styles/merchant.css';
import './styles/platform.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
