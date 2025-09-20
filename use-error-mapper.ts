import { ref } from 'vue';

export type UIError = {
  code?: string;
  message: string;
  field?: string;
  at?: string;
  cause?: unknown;
  timestamp: number;
};

export type ErrorMapper = (err: unknown) => UIError | null;

export function useErrorMapper(
  mapError: ErrorMapper,
  opts?: { dedupe?: boolean; capacity?: number },
) {
  const errors = ref<UIError[]>([]);

  const push = (err: unknown, context?: Partial<UIError>) => {
    const mapped = mapError(err);
    if (!mapped) return;

    const item: UIError = {
      ...mapped,
      ...context,
      cause: err,
      timestamp: Date.now(),
    };

    if (opts?.dedupe) {
      const exists = errors.value.some(
        (e: any) => e.message === item.message && e.field === item.field,
      );
      if (exists) return;
    }

    errors.value.unshift(item);
    if (opts?.capacity && errors.value.length > opts.capacity) {
      errors.value.length = opts.capacity;
    }
  };

  const clear = (predicate?: (e: UIError) => boolean) => {
    errors.value = predicate ? errors.value.filter((e) => !predicate(e)) : [];
  };

  type Wrap = {
    <T>(fn: () => T, context?: Partial<UIError>): T;
    <T>(fn: () => Promise<T>, context?: Partial<UIError>): Promise<T>;
  };

  const withErrorHandling: Wrap = ((fn: any, context?: Partial<UIError>) => {
    try {
      const result = fn();

      if (result && typeof (result as any).then === 'function') {
        return (result as Promise<unknown>).catch((err) => {
          push(err, context);
          throw err;
        });
      }

      return result;
    } catch (err) {
      push(err, context);
      throw err;
    }
  }) as Wrap;


  return {
    errors, withErrorHandling, push, clear,
  };
}
