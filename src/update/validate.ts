// @ts-nocheck
import { API_NAME, GITHUB_UPDATE_CONFIG } from '../config/app.ts';
import { compareSemver } from './version.ts';
    function validateRemoteScriptPayload(scriptObj, expectedVersion) {
        if (!scriptObj || typeof scriptObj !== 'object' || Array.isArray(scriptObj)) {
            throw new Error('远程脚本格式无效（非 JSON 对象）');
        }
        if (scriptObj.type !== 'script') {
            throw new Error('远程脚本 type 字段异常');
        }
        if (scriptObj.id !== GITHUB_UPDATE_CONFIG.scriptId) {
            throw new Error('远程脚本 ID 不匹配');
        }
        if (typeof scriptObj.content !== 'string' || scriptObj.content.length < 2000 || !scriptObj.content.includes(API_NAME)) {
            throw new Error('远程脚本正文不完整或已损坏');
        }
        const verMatch = scriptObj.content.match(/\bconst\s+VERSION\s*=\s*['"]([^'"]+)['"]/);
        if (!verMatch || compareSemver(verMatch[1], expectedVersion) !== 0) {
            throw new Error('远程脚本源码版本号与 manifest.json 不一致');
        }
        return true;
    }

export { validateRemoteScriptPayload };
