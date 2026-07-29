import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import RouterApp from './RouterApp.jsx'
import { DashboardProvider } from './context/DashboardContext.jsx'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <DashboardProvider>
        <RouterApp />
      </DashboardProvider>
    </QueryClientProvider>
  </StrictMode>,
)
