/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {XH} from '@xh/hoist/core';
import {Exception} from '@xh/hoist/exception';
import {FetchService} from '@xh/hoist/svc';
import {hoistCore, initTestAppAsync, server, xhUrl} from '@xh/hoist/test-support';
import {LocalDate, MINUTES, SECONDS} from '@xh/hoist/utils/datetime';
import {http, HttpResponse} from 'msw';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * How FetchService puts requests on the wire and manages their lifecycle. Every server call an app
 * makes goes through this code, and hoist-core binds its controller params to exactly this
 * encoding - a change here still type-checks, but breaks apps at runtime.
 */
describe('FetchService', () => {
    beforeAll(async () => {
        await initTestAppAsync();
        hoistCore.clearRequests();
    });

    describe('urls', () => {
        it('prefixes relative urls with XH.baseUrl', async () => {
            const sent = serve(xhUrl('test/data'));
            await XH.fetchJson({url: 'test/data'});
            expect(sent[0].url.pathname).toBe('/api/test/data');
        });

        it('leaves root-relative and absolute urls unchanged', async () => {
            const rootRelative = serve('/static/manifest.json'),
                absolute = serve('https://api.example.com/rates');

            await XH.fetchJson({url: '/static/manifest.json'});
            await XH.fetchJson({url: 'https://api.example.com/rates'});

            expect(rootRelative).toHaveLength(1);
            expect(absolute).toHaveLength(1);
        });
    });

    describe('params', () => {
        it('sends params on the query string of a GET when no method is given', async () => {
            // The way PrefService loads prefs - hoist-core reads clientUsername from its params.
            await XH.fetchJson({url: 'xh/getPrefs', params: {clientUsername: 'jdoe'}});

            const [req] = hoistCore.requestsTo('xh/getPrefs');
            expect(req.method).toBe('GET');
            expect(req.query).toEqual({clientUsername: 'jdoe'});
            expect(req.form).toEqual({});
        });

        it('sends params for a POST as a form-encoded body', async () => {
            const sent = serve(xhUrl('test/login'));
            await XH.fetch({url: 'test/login', method: 'POST', params: {username: 'jdoe'}});

            const [req] = sent;
            expect(req.url.search).toBe('');
            expect(req.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
            expect(req.body).toBe('username=jdoe');
        });

        it.each(['postJson', 'putJson'] as const)(
            '%s sends a JSON body, with params on the query string',
            async method => {
                // The way user-state calls such as xh/setPrefs identify the user to hoist-core.
                const sent = serve(xhUrl('test/state'));
                await XH[method]({
                    url: 'test/state',
                    params: {clientUsername: 'jdoe'},
                    body: {theme: 'dark'}
                });

                const [req] = sent;
                expect(req.url.search).toBe('?clientUsername=jdoe');
                expect(req.headers.get('Content-Type')).toBe('application/json');
                expect(req.headers.get('Accept')).toBe('application/json');
                expect(JSON.parse(req.body)).toEqual({theme: 'dark'});
            }
        );

        // Fixed in 89.0.0 - a PUT sent its form body as text/plain, so the server ignored it.
        it('sends params for a PUT as a form-encoded body', async () => {
            const sent = serve(xhUrl('test/items/1'));
            await XH.fetch({url: 'test/items/1', method: 'PUT', params: {name: 'Widget'}});

            const [req] = sent;
            expect(req.body).toBe('name=Widget');
            expect(req.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
        });
    });

    describe('param encoding', () => {
        it.each([
            ['repeats array values under one key', {ids: [1, 2]}, 'ids=1&ids=2'],
            [
                'flattens nested objects with dot notation',
                {filter: {field: 'region', value: 'EMEA'}},
                'filter.field=region&filter.value=EMEA'
            ],
            [
                'sends Dates as epoch milliseconds',
                {asOf: new Date('2026-10-04T14:30:00Z')},
                'asOf=1791124200000'
            ],
            ['sends LocalDates as YYYY-MM-DD', {day: LocalDate.get('2026-10-04')}, 'day=2026-10-04']
        ])('%s', async (_, params, expected) => {
            const sent = serve(xhUrl('test/positions'));
            await XH.getJson({url: 'test/positions', params});
            expect(sent[0].url.search).toBe(`?${expected}`);
        });
    });

    describe('headers', () => {
        it('resolves async default headers for each request, based on its options', async () => {
            // The pattern OAuth apps install from their AuthModel - the token must not leak to
            // other hosts.
            const svc = new FetchService(),
                getIdTokenAsync = () => Promise.resolve('id-token');
            onTestFinished(() => svc.destroy());
            svc.addDefaultHeaders(async opts => {
                if (opts.url.startsWith('http')) return null;
                return {Authorization: `Bearer ${await getIdTokenAsync()}`};
            });

            const hoistCall = serve(xhUrl('test/data')),
                externalCall = serve('https://api.example.com/rates');
            await svc.fetchJson({url: 'test/data'});
            await svc.fetchJson({url: 'https://api.example.com/rates'});

            expect(hoistCall[0].headers.get('Authorization')).toBe('Bearer id-token');
            expect(externalCall[0].headers.get('Authorization')).toBeNull();
        });

        it('drops a header set to null, letting fetch set a multipart Content-Type', async () => {
            // The way GridExportService uploads its FormData.
            const sent = serve(xhUrl('test/upload')),
                body = new FormData();
            body.append('params', JSON.stringify({filename: 'trades'}));

            await XH.fetch({
                url: 'test/upload',
                method: 'POST',
                body,
                headers: {'Content-Type': null}
            });

            expect(sent[0].headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
        });

        it('generates a correlation id per request when enabled in defaults, unless a request opts out', async () => {
            const {defaults} = FetchService,
                {autoGenCorrelationIds} = defaults;
            defaults.autoGenCorrelationIds = true;
            onTestFinished(() => {
                defaults.autoGenCorrelationIds = autoGenCorrelationIds;
            });

            const sent = serve(xhUrl('test/data'));
            await XH.fetchJson({url: 'test/data'});
            await XH.fetchJson({url: 'test/data', correlationId: false});

            expect(sent[0].headers.get('X-Correlation-ID')).toBeTruthy();
            expect(sent[1].headers.get('X-Correlation-ID')).toBeNull();
        });
    });

    describe('responses', () => {
        it('resolves JSON calls to null for a 204 No Content response', async () => {
            // hoist-core's renderSuccess() and REST deletes respond this way.
            serve(xhUrl('test/items/1'), () => new HttpResponse(null, {status: 204}));
            expect(await XH.deleteJson({url: 'test/items/1'})).toBeNull();
        });

        it.each([201, 202])(
            'resolves JSON calls to null for an empty %i response',
            async status => {
                serve(xhUrl('test/jobs'), () => new HttpResponse(null, {status}));
                expect(await XH.postJson({url: 'test/jobs', body: {}})).toBeNull();
            }
        );

        it.each([201, 202])('decodes the JSON body of a %i response', async status => {
            serve(xhUrl('test/jobs'), () => HttpResponse.json({jobId: 7}, {status}));
            expect(await XH.postJson({url: 'test/jobs', body: {}})).toEqual({jobId: 7});
        });

        it('returns the raw Response from a JSON call with asJson: false', async () => {
            const sent = serve(xhUrl('test/jobs'), () => HttpResponse.text('Accepted'));
            const response = await XH.postJson({url: 'test/jobs', body: {id: 1}, asJson: false});

            expect(await response.text()).toBe('Accepted');
            expect(JSON.parse(sent[0].body)).toEqual({id: 1});
            expect(sent[0].headers.get('Accept')).not.toBe('application/json');
        });
    });

    describe('timeout', () => {
        it('rejects with a Fetch Timeout after 30 seconds by default, and aborts the request', async () => {
            let notifyArrival: () => void;
            const arrived = new Promise<void>(resolve => (notifyArrival = resolve)),
                signals = spyFetchSignals('test/report');
            serve(xhUrl('test/report'), () => {
                notifyArrival();
                return hang();
            });

            vi.useFakeTimers();
            const result = XH.fetchJson({url: 'test/report'}),
                assertion = expect(result).rejects.toMatchObject({
                    name: 'Fetch Timeout',
                    message: "Timed out after 30secs loading 'test/report'",
                    isTimeout: true,
                    isFetchTimeout: true
                });

            await arrived;
            await vi.advanceTimersByTimeAsync(30 * SECONDS);
            await assertion;
            expect(signals[0].aborted).toBe(true);
        });

        it('never times out when timeout is null', async () => {
            // GridExportService turns the timeout off for exports, which can run for minutes.
            let release: () => void;
            const released = new Promise<void>(resolve => (release = resolve));
            serve(xhUrl('test/export'), async () => {
                await released;
                return HttpResponse.json({rows: 50000});
            });

            vi.useFakeTimers();
            const result = XH.fetchJson({url: 'test/export', timeout: null});
            await vi.advanceTimersByTimeAsync(5 * MINUTES);
            release();

            expect(await result).toEqual({rows: 50000});
        });
    });

    describe('autoAbortKey', () => {
        it('aborts the pending request each time a new one is made with the same key', async () => {
            // The type-ahead search pattern - a slow response to an earlier query must never land
            // after the latest one.
            let notifyArrival: () => void;
            const nextArrival = () => new Promise<void>(resolve => (notifyArrival = resolve)),
                signals = spyFetchSignals('test/search'),
                search = (q: string) =>
                    XH.getJson({url: 'test/search', params: {q}, autoAbortKey: 'search'});
            serve(xhUrl('test/search'), req => {
                notifyArrival();
                const q = req.url.searchParams.get('q');
                return q === 'abc' ? HttpResponse.json({q}) : hang();
            });

            let arrived = nextArrival();
            const a = search('a');
            await arrived;

            arrived = nextArrival();
            const ab = search('ab');
            await expect(a).rejects.toMatchObject({
                name: 'Fetch Aborted',
                isFetchAborted: true,
                isRoutine: true
            });
            await arrived;

            // The first request's cleanup must not release the key held by the second.
            const abAborted = expect(ab).rejects.toMatchObject({isFetchAborted: true});
            expect(await search('abc')).toEqual({q: 'abc'});
            await abAborted;
            expect(signals.map(it => it.aborted)).toEqual([true, true, false]);
        });

        it('stays registered while a stream is read, so abort() stops it', async () => {
            serve(xhUrl('test/stream'), () => openStream());
            const {lines} = XH.fetchNdjson({url: 'test/stream', autoAbortKey: 'chat'});
            expect(await lines.next()).toEqual({done: false, value: {id: 1}});

            expect(XH.fetchService.abort('chat')).toBe(true);
            await expect(lines.next()).rejects.toMatchObject({isFetchAborted: true});
        });

        it('aborts a stream still being read when a new request uses the same key', async () => {
            serve(xhUrl('test/stream'), () => openStream());
            const first = XH.fetchNdjson({url: 'test/stream', autoAbortKey: 'chat'}).lines;
            await first.next();

            const second = XH.fetchNdjson({url: 'test/stream', autoAbortKey: 'chat'}).lines;
            await expect(first.next()).rejects.toMatchObject({isFetchAborted: true});
            expect(await second.next()).toEqual({done: false, value: {id: 1}});
            XH.fetchService.abort('chat');
            await second.next().catch(() => {});
        });
    });

    describe('fetchOpts.signal', () => {
        it('aborts the request when the caller aborts it', async () => {
            serve(xhUrl('test/report'), () => hang());
            const controller = new AbortController(),
                result = XH.fetchJson({url: 'test/report', fetchOpts: {signal: controller.signal}});

            controller.abort();
            await expect(result).rejects.toMatchObject({name: 'Fetch Aborted'});
        });

        it('leaves the timeout able to abort the request', async () => {
            let notifyArrival: () => void;
            const arrived = new Promise<void>(resolve => (notifyArrival = resolve)),
                signals = spyFetchSignals('test/report'),
                controller = new AbortController();
            serve(xhUrl('test/report'), () => {
                notifyArrival();
                return hang();
            });

            vi.useFakeTimers();
            const result = XH.fetchJson({
                    url: 'test/report',
                    fetchOpts: {signal: controller.signal}
                }),
                assertion = expect(result).rejects.toMatchObject({isFetchTimeout: true});

            await arrived;
            await vi.advanceTimersByTimeAsync(30 * SECONDS);
            await assertion;
            expect(signals[0].aborted).toBe(true);
            expect(controller.signal.aborted).toBe(false);
        });

        it('reports an abort with a custom reason as Fetch Aborted', async () => {
            serve(xhUrl('test/report'), () => hang());
            serve(xhUrl('test/stream'), () => openStream());
            const request = new AbortController(),
                stream = new AbortController(),
                result = XH.fetchJson({url: 'test/report', fetchOpts: {signal: request.signal}}),
                {lines} = XH.fetchNdjson({url: 'test/stream', fetchOpts: {signal: stream.signal}});
            await lines.next();

            request.abort('User stopped');
            stream.abort('User stopped');
            await expect(result).rejects.toMatchObject({isFetchAborted: true});
            await expect(lines.next()).rejects.toMatchObject({isFetchAborted: true});
        });

        it('wraps an abort reason that is a Hoist exception as the cause', async () => {
            serve(xhUrl('test/report'), () => hang());
            serve(xhUrl('test/stream'), () => openStream());
            const reason = Exception.create({name: 'Chat Stopped', message: 'Stopped by user'}),
                request = new AbortController(),
                stream = new AbortController(),
                result = XH.fetchJson({url: 'test/report', fetchOpts: {signal: request.signal}}),
                {lines} = XH.fetchNdjson({url: 'test/stream', fetchOpts: {signal: stream.signal}});
            await lines.next();

            request.abort(reason);
            stream.abort(reason);
            await expect(result).rejects.toMatchObject({isFetchAborted: true, cause: reason});
            await expect(lines.next()).rejects.toMatchObject({isFetchAborted: true, cause: reason});
        });

        it('aborts a stream mid-read', async () => {
            serve(xhUrl('test/stream'), () => openStream());
            const controller = new AbortController(),
                {lines} = XH.fetchNdjson({
                    url: 'test/stream',
                    fetchOpts: {signal: controller.signal}
                });
            await lines.next();

            controller.abort();
            await expect(lines.next()).rejects.toMatchObject({isFetchAborted: true});
        });
    });

    describe('fetchNdjson', () => {
        it('cancels the response body when the consumer stops reading early', async () => {
            const cancel = vi.fn();
            serve(xhUrl('test/stream'), () => openStream(cancel));
            const {lines} = XH.fetchNdjson({url: 'test/stream'});
            await lines.next();

            await lines.return(undefined);
            await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
        });
    });
});

//------------------------
// Helpers
//------------------------
/** A request as received by a handler from {@link serve}. */
interface SentRequest {
    url: URL;
    headers: Headers;
    body: string;
}

/**
 * Serve `url` for the current test, recording each request received. Used for endpoints that
 * the fake hoist-core does not provide.
 */
function serve(
    url: string,
    respond: (req: SentRequest) => Response | Promise<Response> = () => HttpResponse.json({})
): SentRequest[] {
    const ret: SentRequest[] = [];
    server.use(
        http.all(url, async ({request}) => {
            const req = {
                url: new URL(request.url),
                headers: request.headers,
                body: await request.text()
            };
            ret.push(req);
            return respond(req);
        })
    );
    return ret;
}

/**
 * The abort signal that FetchService passes to `fetch()` for each request to `path`, in order. Specs
 * check the abort that FetchService controls here, not how MSW passes it on to a handler.
 */
function spyFetchSignals(path: string): AbortSignal[] {
    const ret: AbortSignal[] = [],
        fetch = globalThis.fetch;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        if (String(input).includes(path)) ret.push(init?.signal);
        return fetch(input, init);
    });
    return ret;
}

/** A response that never arrives. */
function hang(): Promise<Response> {
    return new Promise(() => {});
}

/** An NDJSON response that sends one record, then stays open. */
function openStream(cancel?: () => void): Response {
    const body = new ReadableStream({
        start: c => c.enqueue(new TextEncoder().encode('{"id":1}\n')),
        cancel
    });
    return new HttpResponse(body, {headers: {'Content-Type': 'application/x-ndjson'}});
}
