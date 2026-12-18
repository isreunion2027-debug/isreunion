/** Result returned by the registration server action to the browser. Only safe fields. */
export type RegisterResult =
  | {
      ok: true;
      registrationCode: string;
      name: string;
      guestCount: number;
      totalAmount: number;
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Partial<Record<"name" | "batch" | "department" | "phone" | "email" | "guestCount" | "photo", string>>;
    };

/** Thrown by the service for expected, user-facing failures (message is safe to show). */
export class RegistrationError extends Error {
  constructor(
    message: string,
    public readonly field?: "phone" | "guestCount" | "photo",
  ) {
    super(message);
    this.name = "RegistrationError";
  }
}
