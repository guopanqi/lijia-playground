import { analyze } from './analyze.mjs';

const MAX_BODY_BYTES = 1024 * 1024;

export function tongueHandler(env, requestUpstream = fetch) {
  let activeRequests = 0;
  return async (req, res, send) => {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST, OPTIONS');
      return send(405, { error: '请求方法不受支持' });
    }
    if (req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return send(415, { error: '请发送 JSON 图片数据' });
    }
    if (!env.DASHSCOPE_API_KEY) return send(503, { error: '辨识服务暂时不可用' });
    if (activeRequests >= 4) return send(429, { error: '辨识服务繁忙，请稍后重试' });

    activeRequests++;
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          res.setHeader('Connection', 'close');
          return send(413, { error: '图片数据过大' });
        }
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const { status, data } = await analyze(body?.image, env, requestUpstream);
      return send(status, data);
    } catch (error) {
      if (!res.destroyed) return send(400, { error: '无法读取 JSON 图片数据' });
    } finally {
      activeRequests--;
    }
  };
}
