import { isClerkAPIResponseError } from '@clerk/expo';

export function clerkMessage(error: unknown): string {
  if (isClerkAPIResponseError(error)) {
    return error.errors[0]?.longMessage ?? error.errors[0]?.message ?? 'Clerk rejected the request';
  }
  if (error && typeof error === 'object' && 'longMessage' in error) {
    const value = (error as { longMessage?: string }).longMessage;
    if (value) return value;
  }
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}
