import '@mantine/core/styles.css';
import './theme/inter.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { PageRouter } from './mode/PageRouter';
import { PageProvider } from './theme/PageProvider';

const container = document.querySelector('#root');
if (container === null) {
  throw new Error('index.html is missing the #root mount point');
}

createRoot(container).render(
  <StrictMode>
    <PageProvider>
      <PageRouter />
    </PageProvider>
  </StrictMode>,
);
