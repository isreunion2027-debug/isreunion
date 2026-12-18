/**
 * Contract for an automated payment gateway (SSLCommerz, bKash Checkout API) — for a later phase.
 *
 * Today all payments are MANUAL: the member submits a Transaction ID and an admin verifies it.
 * When a gateway is added, implement this interface in `sslcommerz.ts` / `bkash.ts`:
 * - `initiate` creates a checkout session for an amount the SERVER read from the database,
 * - `verify` asks the gateway's own validation API whether the transaction really succeeded
 *   (never trust a browser redirect or an unauthenticated callback),
 * - webhook handlers record each event in `payment_events` (unique provider + eventId) for idempotency.
 */
export type GatewayInitiateInput = {
  paymentId: string;
  registrationCode: string;
  amount: number; // Taka, from the database
  customer: { name: string; phone: string; email?: string };
  successUrl: string;
  failUrl: string;
  cancelUrl: string;
};

export type GatewayVerifyResult =
  | { status: "PAID"; amount: number; currency: "BDT"; gatewayRef: string; raw: unknown }
  | { status: "FAILED" | "CANCELLED" | "PENDING"; raw: unknown };

export interface PaymentGateway {
  readonly provider: "SSLCOMMERZ" | "BKASH";
  initiate(input: GatewayInitiateInput): Promise<{ redirectUrl: string; gatewayRef: string }>;
  verify(gatewayRef: string): Promise<GatewayVerifyResult>;
}
