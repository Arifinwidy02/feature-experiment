import { Lock, ShoppingBag, Zap } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type SyntheticEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { track } from '@/services/analytics.service'
import { useCartActions, useCartState } from '@/features/cart/hooks/useCart'
import { OrderConfirmation } from '../components/OrderConfirmation'
import { OrderSummary } from '../components/OrderSummary'
import { generateOrderId } from '../lib/orderId'
import { EMPTY_CHECKOUT_FORM, validateCheckoutForm } from '../lib/validation'
import type { CheckoutFormErrors, CheckoutFormValues, PlacedOrder } from '../types/checkout'

export default function CheckoutPage() {
  const { items, subtotal, shipping, total, itemCount } = useCartState()
  const { clearCart } = useCartActions()
  const showNewCheckout = useFeatureFlag('new-checkout-experience').enabled
  const [values, setValues] = useState<CheckoutFormValues>(EMPTY_CHECKOUT_FORM)
  const [errors, setErrors] = useState<CheckoutFormErrors>({})
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null)
  const checkoutStartedRef = useRef(false)
  const placingOrderRef = useRef(false)

  // Fire once per checkout visit; the ref also blocks duplicates in StrictMode.
  useEffect(() => {
    if (items.length === 0 || placedOrder || checkoutStartedRef.current) return

    checkoutStartedRef.current = true
    track('checkout_started', {
      itemCount,
      total,
      checkoutExperience: showNewCheckout ? 'express' : 'classic',
    })
  }, [items.length, itemCount, total, placedOrder, showNewCheckout])

  // Shown even though the cart is now empty.
  if (placedOrder) return <OrderConfirmation order={placedOrder} />

  if (items.length === 0) {
    return (
      <div>
        <h1 className="mb-8 text-3xl font-semibold tracking-tight text-ink">Checkout</h1>
        <EmptyState
          icon={<ShoppingBag aria-hidden className="size-6" />}
          title="Nothing to check out"
          description="Your cart is empty. Add a product first, then come back here."
          action={<ButtonLink to="/products">Browse products</ButtonLink>}
        />
      </div>
    )
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target.name as keyof CheckoutFormValues
    const value = event.target.value
    setValues((current) => ({ ...current, [field]: value }))
    // Clear the error for a field as soon as the user edits it.
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
  }

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (placingOrderRef.current) return

    const nextErrors = validateCheckoutForm(values)
    setErrors(nextErrors)

    const firstInvalid = (Object.keys(nextErrors) as (keyof CheckoutFormValues)[])[0]
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus()
      return
    }

    placingOrderRef.current = true
    const orderId = generateOrderId()

    track('purchase_completed', { orderId, itemCount, total })

    setPlacedOrder({
      orderId,
      email: values.email.trim(),
      items,
      totals: { itemCount, subtotal, shipping, total },
    })
    clearCart()
  }

  const fieldProps = (name: keyof CheckoutFormValues) => ({
    id: name,
    name,
    value: values[name],
    error: errors[name],
    onChange: handleChange,
    required: true,
  })

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {showNewCheckout ? 'Express checkout' : 'Checkout'}
        </h1>
        {showNewCheckout && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
            <Zap aria-hidden className="size-3.5" />
            Express
          </span>
        )}
      </div>

      {showNewCheckout && (
        <section
          aria-labelledby="express-checkout-heading"
          className="mb-6 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 sm:p-5"
        >
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white"
          >
            <Zap className="size-5" />
          </span>
          <div>
            <h2
              id="express-checkout-heading"
              className="text-sm font-semibold text-ink"
            >
              Faster checkout is on
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              One streamlined step for your details, with the order summary
              always in view.
            </p>
          </div>
        </section>
      )}

      <div className="grid items-start gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_24rem]">
        <form id="checkout-form" onSubmit={handleSubmit} noValidate className="space-y-6">
          <fieldset className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <legend className="float-left mb-4 w-full text-lg font-semibold text-ink">
              Customer information
            </legend>
            <div className="clear-both grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input label="Full name" autoComplete="name" {...fieldProps('fullName')} />
              </div>
              <Input label="Email" type="email" autoComplete="email" placeholder="email@example.com" {...fieldProps('email')} />
              <Input label="Phone number" type="tel" autoComplete="tel" {...fieldProps('phone')} />
            </div>
          </fieldset>

          <fieldset className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <legend className="float-left mb-4 w-full text-lg font-semibold text-ink">
              Shipping information
            </legend>
            <div className="clear-both grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input label="Address" autoComplete="street-address" {...fieldProps('address')} />
              </div>
              <Input label="City" autoComplete="address-level2" {...fieldProps('city')} />
              <Input label="Postal code" autoComplete="postal-code" {...fieldProps('postalCode')} />
            </div>
          </fieldset>

          {/* Submit lives in the form so the label/copy can be swapped in one place later. */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <ButtonLink to="/cart" variant="ghost">
              Back to cart
            </ButtonLink>
            <Button type="submit" size="lg">
              {showNewCheckout ? (
                <>
                  <Lock aria-hidden className="size-4" />
                  Complete secure order
                </>
              ) : (
                'Place order'
              )}
            </Button>
          </div>
          <p className="text-sm text-slate-600">
            {showNewCheckout ? 'Express checkout demo: ' : 'Demo checkout: '}
            no payment is collected and your details are not stored.
          </p>
        </form>

        <div className="lg:sticky lg:top-24">
          <OrderSummary items={items} totals={{ itemCount, subtotal, shipping, total }} />
        </div>
      </div>
    </div>
  )
}
