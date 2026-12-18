-- Enable Xendit Payment Gateway on public.payment_orders
ALTER TABLE public.payment_orders
  DROP CONSTRAINT IF EXISTS payment_orders_gateway_check;

ALTER TABLE public.payment_orders
  ADD CONSTRAINT payment_orders_gateway_check
  CHECK (gateway = ANY (ARRAY['xendit'::text, 'midtrans'::text, 'stripe'::text, 'sandbox'::text]));
