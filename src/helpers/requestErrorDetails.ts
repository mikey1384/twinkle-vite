// The shared request error shape ({status, message, code, ...}) drops the
// response's `details`. Some actionable errors need them — e.g. the Auction
// House's 409 ASK_AVAILABLE quotes the cheaper listing to confirm — so this
// runs the normal error handling and re-attaches `details` when present.
export function withErrorDetails(
  error: any,
  handleError: (error: unknown) => Promise<never>
): Promise<never> {
  const details = error?.response?.data?.details;
  return handleError(error).catch((normalized: any) =>
    Promise.reject(
      details && typeof details === 'object'
        ? { ...normalized, details }
        : normalized
    )
  );
}
