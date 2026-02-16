/**
 * Request Helpers
 * ===============
 * HTTP request utilities for integration testing.
 */

import { Hono } from 'hono';

/**
 * Request options
 */
export interface RequestOptions {
  token?: string;
  apiKey?: string;
  tenantId?: string;
  headers?: Record<string, string>;
  body?: unknown;
}

/**
 * Test request helper class
 */
export class TestRequest {
  constructor(private app: Hono) {}

  /**
   * Make a GET request
   */
  async get(path: string, options?: RequestOptions): Promise<Response> {
    return this.request('GET', path, options);
  }

  /**
   * Make a POST request
   */
  async post(path: string, body?: unknown, options?: RequestOptions): Promise<Response> {
    return this.request('POST', path, { ...options, body });
  }

  /**
   * Make a PUT request
   */
  async put(path: string, body?: unknown, options?: RequestOptions): Promise<Response> {
    return this.request('PUT', path, { ...options, body });
  }

  /**
   * Make a PATCH request
   */
  async patch(path: string, body?: unknown, options?: RequestOptions): Promise<Response> {
    return this.request('PATCH', path, { ...options, body });
  }

  /**
   * Make a DELETE request
   */
  async delete(path: string, options?: RequestOptions): Promise<Response> {
    return this.request('DELETE', path, options);
  }

  /**
   * Internal request method
   */
  private async request(
    method: string,
    path: string,
    options?: RequestOptions
  ): Promise<Response> {
    const headers = new Headers(options?.headers);

    // Add authorization header
    if (options?.token) {
      headers.set('Authorization', `Bearer ${options.token}`);
    }

    // Add API key header
    if (options?.apiKey) {
      headers.set('X-API-Key', options.apiKey);
    }

    // Add tenant ID header
    if (options?.tenantId) {
      headers.set('X-Tenant-ID', options.tenantId);
    }

    // Add content type for requests with body
    if (options?.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const init: RequestInit = {
      method,
      headers,
    };

    // Add body if present
    if (options?.body) {
      init.body = JSON.stringify(options.body);
    }

    return this.app.request(path, init);
  }
}

/**
 * Parse JSON response with error handling
 */
export async function parseJsonResponse<T = unknown>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Failed to parse JSON response: ${text}`);
  }
}

/**
 * Assert response status and return parsed body
 */
export async function expectStatus<T = unknown>(
  response: Response,
  expectedStatus: number
): Promise<T> {
  if (response.status !== expectedStatus) {
    const body = await response.text();
    throw new Error(
      `Expected status ${expectedStatus} but got ${response.status}: ${body}`
    );
  }
  return parseJsonResponse<T>(response);
}
