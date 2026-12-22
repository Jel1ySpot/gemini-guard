// @ts-nocheck
import { status } from '../api/status.ts';
    function streamError(code) {
        const error = new Error('流式传输异常：' + code);
        error.code = code;
        return error;
    }

    function providerError(payload, code = 'upstream_stream_error') {
        const source = payload?.error;
        const detail = source && typeof source === 'object' ? source : payload;
        const message = typeof source === 'string' ? source : detail?.message ?? payload?.message;
        const error = streamError(code);
        error.upstream = {};
        for (const [key, value] of Object.entries({ message, type: detail?.type, code: detail?.code, status: detail?.status })) {
            if (typeof value === 'string' || typeof value === 'number') error.upstream[key] = String(value).slice(0, 1024);
        }
        if (error.upstream.message) error.message = '上游返回错误：' + error.upstream.message;
        return error;
    }

    function failureDetails(error) {
        return {
            error: error?.code || error?.message || String(error),
            errorMessage: String(error?.message || error).slice(0, 1024),
            ...(error?.upstream ? { upstreamError: { ...error.upstream } } : {}),
            ...(error?.cause?.code ? { causeCode: String(error.cause.code).slice(0, 128) } : {}),
        };
    }

export { streamError, providerError, failureDetails };
