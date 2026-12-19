import {requestGrant} from './access.js';
import { PublicRTCCall } from '../vendor/mosslive/public-rtc.js';
import { store } from '../core/store.js';
import { TOOL_SCHEMAS } from './tools.js';

const voice = '6c3152b1-1d4f-4e49-ade3-09f447712fec'; // 暖暖
const coach = patch => store.merge('coach', patch);

export class MossAgent {
  constructor(tools) {
    this.tools = tools;
  }

  async connect({ instructions, scenario }) {
    if (this.session) return;
    const s = this.session = { abort: new AbortController(), seen: new Set(), pending: new Set() };
    const signal = s.abort.signal;
    store.set({ userSpeech: { visible: false }, coach: { status: 'connecting', subtitle: '正在连接教练…' } });
    try {
      s.audio = new AudioContext();
      await s.audio.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (signal.aborted) return stream.getTracks().forEach(track => track.stop());
      s.stream = stream;
      stream.getAudioTracks()[0].onended = () => {
        if (!signal.aborted) this.disconnect('麦克风已断开');
      };
      const res = await requestGrant(signal);
      if (!res.ok) throw Error(res.status === 404 || res.status === 405 || res.status === 501
        ? '请从健身搭子的语音服务打开此页面' : await res.text());
      const call = await PublicRTCCall.connect('https://api.mosi.cn', await res.json(), {
        stream, audioContext: s.audio, signal, memory_scope: 'session', delegation: 'none',
        session: {
          instructions, scenario, reply_language: 'zh',
          tools: TOOL_SCHEMAS.map(tool => ({ type: 'function', ...tool })),
        },
        onEvent: event => {
          if (!signal.aborted) this.receive(s, event);
        },
        onState: state => {
          if (signal.aborted) return;
          if (s.call && (state === 'ended' || state === 'disconnected')) this.disconnect('通话已断开，轻触搭子重新连接');
          if (state === 'recovering') coach({ status: 'connecting' });
          if (state === 'active' && s.call) coach({ status: 'listening' });
        },
      });
      if (signal.aborted) return call.hangup();
      s.call = call;
      coach({ status: 'listening', subtitle: '我在听，今天想怎么练？' });
      call.sendEvent({ action: 'change_voice', voice_name: voice });
    } catch (error) {
      if (signal.aborted) return;
      const errors = {
        NotAllowedError: '请允许使用麦克风，再轻触搭子',
        NotFoundError: '找不到麦克风，请检查输入设备',
        NotReadableError: '麦克风暂时不可用',
      };
      this.disconnect(errors[error.name] || error.message || '连接失败，请重试');
    }
  }

  disconnect(error) {
    const s = this.session;
    if (!s) return;
    this.session = null;
    s.stream?.getTracks().forEach(track => track.stop());
    if (s.call) s.call.hangup().catch(() => {});
    s.abort.abort();
    s.audio?.close();
    store.set({ instruction: '', userSpeech: { visible: false }, coach: {
      status: error ? 'error' : 'idle', subtitle: error || '通话已结束',
    } });
  }

  async receive(s, { action, data = {} }) {
    switch (action) {
      case 'input.speech.started':
        clearTimeout(s.hideText);
        s.turn = null;
        store.set({ userSpeech: { text: '…', visible: true, interim: true } });
        break;
      case 'input.completed':
        if (!data.turn && store.get().userSpeech.interim) store.set({ userSpeech: { visible: false } });
        break;
      case 'input.transcript.updated':
      case 'input.transcript.done':
      case 'input.transcript.revised':
        if (action.endsWith('revised') && s.turn !== data.turn) break;
        s.turn = data.turn;
        clearTimeout(s.hideText);
        if (!action.endsWith('updated')) {
          s.hideText = setTimeout(() => {
            if (!s.abort.signal.aborted) store.merge('userSpeech', { visible: false });
          }, 4500);
        }
        store.set({ userSpeech: { text: data.text, visible: !!data.text, interim: action.endsWith('updated') } });
        break;
      case 'output.transcript.updated':
      case 'output.transcript.done':
        if (data.text && (!s.run || !data.run_id || s.run === data.run_id)) coach({ subtitle: data.text });
        break;
      case 'response.audio.started':
        s.run = data.run_id;
        coach({ status: 'speaking' });
        break;
      case 'response.audio.stop':
      case 'response.interrupted':
      case 'response.ended':
        if (!data.run_id || data.run_id === s.run) {
          s.run = null;
          coach({ status: 'listening' });
        }
        break;
      case 'response.function_call_arguments.done': {
        const id = data.call_id;
        if (!id || s.seen.has(id)) break;
        s.seen.add(id);
        s.pending.add(id);
        let result;
        try {
          result = await this.tools.run(data.name, JSON.parse(data.arguments || '{}'));
        } catch { result = { ok: false, error: '工具参数无效' }; }
        if (s.abort.signal.aborted) return;
        s.call.sendEvent({ action: 'conversation.item.create', item: {
          type: 'function_call_output', call_id: id, output: JSON.stringify(result),
        } });
        break;
      }
      case 'conversation.item.created': {
        const id = data.item?.call_id;
        if (s.pending.delete(id)) s.call.sendEvent({ action: 'response.create', response: { call_ids: [id] } });
        break;
      }
      case 'error':
        coach({ subtitle: data.error?.message || data.message || '教练暂时无法回应，请再试一次' });
        break;
    }
  }
}
