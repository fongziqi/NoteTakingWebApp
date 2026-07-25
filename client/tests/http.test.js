import { describe, it, expect, vi, afterEach } from 'vitest';
import { http, HttpError } from '@/api/http.js';

const jsonResponse = (status, body) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('http', () => {
  it('sends credentials and returns the parsed body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await http.get('/health');

    expect(result).toEqual({ status: 'ok' });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/health');
    expect(options.credentials).toBe('include');
  });

  it('serialises a JSON body on POST', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, { id: 1 }));
    vi.stubGlobal('fetch', fetchMock);

    await http.post('/notes', { title: 'Hello' });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual({ title: 'Hello' });
  });

  it('returns null for 204 responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(http.delete('/notes/1')).resolves.toBeNull();
  });

  it("normalises the server's error shape into an HttpError", async () => {
    // A Response body can only be read once, so each call gets a fresh one.
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        jsonResponse(422, {
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Bad title',
            details: { title: 'required' },
          },
        }),
      ),
    );

    await expect(http.post('/notes', {})).rejects.toThrowError(HttpError);

    const error = await http.post('/notes', {}).catch((caught) => caught);
    expect(error.status).toBe(422);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.message).toBe('Bad title');
    expect(error.details).toEqual({ title: 'required' });
  });
});
