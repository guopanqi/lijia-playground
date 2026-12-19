// 全局事件总线。模块之间只通过事件和 store 通信，不直接互相调用内部状态。
// 事件清单见 docs/03-V1-技术方案.md「事件总线」。

const handlers = new Map();

export const bus = {
  /** 订阅事件，返回取消订阅函数。type 为 '*' 时接收所有事件。 */
  on(type, fn) {
    if (!handlers.has(type)) handlers.set(type, new Set());
    handlers.get(type).add(fn);
    return () => handlers.get(type)?.delete(fn);
  },

  once(type, fn) {
    const off = this.on(type, (p) => { off(); fn(p); });
    return off;
  },

  emit(type, payload = {}) {
    for (const fn of handlers.get(type) || []) {
      try { fn(payload, type); } catch (e) { console.error(`[bus] ${type} handler error`, e); }
    }
    for (const fn of handlers.get('*') || []) {
      try { fn(payload, type); } catch (e) { console.error('[bus] * handler error', e); }
    }
  },
};
