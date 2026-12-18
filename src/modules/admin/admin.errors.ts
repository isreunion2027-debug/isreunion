/** An expected admin-side failure whose message is safe to show to the admin as-is. */
export class AdminError extends Error {
  constructor(
    message: string,
    public readonly field?: string,
  ) {
    super(message);
    this.name = "AdminError";
  }
}
