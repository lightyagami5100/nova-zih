export type RequestModel = {
  params?: object;
  headers?: object;
  signal?: AbortSignal;
};

export type RequestWithBodyModel = RequestModel & {
  body?: object | FormData;
};

import { API_TIMEOUT_DURATION } from '@/utils/app/const';

export const useFetch = () => {
  const handleFetch = async (
    url: string,
    request: any,
    signal?: AbortSignal,
  ) => {
    const requestUrl = request?.params ? `${url}${request.params}` : url;

    const requestBody = request?.body
      ? request.body instanceof FormData
        ? { ...request, body: request.body }
        : { ...request, body: JSON.stringify(request.body) }
      : request;

    const headers = {
      ...(request?.headers
        ? request.headers
        : request?.body && request.body instanceof FormData
          ? {}
          : { 'Content-type': 'application/json' }),
    };

    const retryCount = (request as any)?.retryCount ?? 0; // Default 0 retries
    let attempt = 0;

    while (attempt <= retryCount) {
      // Create a timeout signal if one wasn't provided
      let timeoutSignal = signal;
      let timeoutId: NodeJS.Timeout | undefined;

      if (!timeoutSignal) {
        const controller = new AbortController();
        timeoutSignal = controller.signal;
        timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_DURATION);
      }

      try {
        return await fetch(requestUrl, { ...requestBody, headers, signal: timeoutSignal })
          .then((response) => {
            if (!response.ok) throw response;

            const contentType = response.headers.get('content-type');
            const contentDisposition = response.headers.get('content-disposition');

            const result =
              contentType &&
                (contentType?.indexOf('application/json') !== -1 ||
                  contentType?.indexOf('text/plain') !== -1)
                ? response.json()
                : contentDisposition?.indexOf('attachment') !== -1
                  ? response.blob()
                  : response;

            return result;
          })
          .catch(async (err) => {
            const contentType = err.headers?.get?.('content-type');

            const errResult =
              contentType && contentType?.indexOf('application/problem+json') !== -1
                ? await err.json()
                : err;

            throw errResult;
          });
      } catch (error: any) {
        attempt++;
        // Specific retryable errors (Network error, 503 Service Unavailable, 504 Gateway Timeout)
        const isRetryable = !signal?.aborted && (
          error?.name === 'AbortError' || // Timeout often means 'busy'
          error?.status === 503 ||
          error?.status === 504 ||
          error instanceof TypeError // Network error (fetch failed)
        );

        if (attempt <= retryCount && isRetryable) {
          const delay = Math.min(1000 * (2 ** (attempt - 1)), 10000); // Exponential backoff max 10s
          console.warn(`[Fetch] Attempt ${attempt} failed. Retrying in ${delay}ms...`, error);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw error;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    }
  };

  return {
    get: async <T>(url: string, request?: RequestModel): Promise<T> => {
      return handleFetch(url, { ...request, method: 'get' });
    },
    post: async <T>(
      url: string,
      request?: RequestWithBodyModel,
    ): Promise<T> => {
      return handleFetch(url, { ...request, method: 'post' });
    },
    put: async <T>(url: string, request?: RequestWithBodyModel): Promise<T> => {
      return handleFetch(url, { ...request, method: 'put' });
    },
    patch: async <T>(
      url: string,
      request?: RequestWithBodyModel,
    ): Promise<T> => {
      return handleFetch(url, { ...request, method: 'patch' });
    },
    delete: async <T>(url: string, request?: RequestModel): Promise<T> => {
      return handleFetch(url, { ...request, method: 'delete' });
    },
  };
};
