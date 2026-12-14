import { lazy } from 'react'
import {
  createBrowserRouter,
  RouterProvider,
  type RouteObject,
} from 'react-router-dom'
import { MainLayout } from '@/components/layout/MainLayout'
import { CartProvider } from '@/features/cart/context/CartContext'

const HomePage = lazy(() => import('@/pages/HomePage'))
const ProductListingPage = lazy(() => import('@/features/products/pages/ProductListingPage'))
const CartPage = lazy(() => import('@/features/cart/pages/CartPage'))
const CheckoutPage = lazy(() => import('@/features/checkout/pages/CheckoutPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

const DEV_ROUTES: RouteObject[] = []

if (import.meta.env.DEV) {
  const DevFlagsPage = lazy(
    () => import('@/features/dev-tools/pages/DevFlagsPage'),
  )

  DEV_ROUTES.push({ path: 'dev/flags', element: <DevFlagsPage /> })
}

const router = createBrowserRouter([
  {
    element: (
      <CartProvider>
        <MainLayout />
      </CartProvider>
    ),
    children: [
      { index: true, element: <HomePage /> },
      { path: 'products', element: <ProductListingPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      ...DEV_ROUTES,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
