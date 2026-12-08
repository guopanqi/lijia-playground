const SYSTEM_PROMPT = `你是一位结合现代视觉分析与中医舌诊经验的助手。请根据用户上传的舌头照片，评估心、肝、脾胃、肾、肺五脏对应的舌面区域气血与寒热状态。

评分标准（0~100 整数）：
- 40~60：平和正常
- >60：偏热/上火（数值越高越红、越热、苔越黄厚或燥裂）
- <40：偏虚/寒（数值越低越淡白、瘦薄、剥苔或水滑）

分区对应规则：
1. heart（心，对应舌尖最前端）：舌尖红、有红点/芒刺 -> >60；淡白 -> <40。
2. liver（肝，对应舌两侧/舌边）：舌边红、偏尖或明显齿痕伴红 -> >60；淡白 -> <40。
3. spleen（脾胃，对应舌中）：舌苔黄厚腻 -> >60；淡白、剥苔、少苔或齿痕明显偏虚 -> <40。
4. kidney（肾，对应舌根）：舌根黄厚腻 -> >60；舌根光剥、无苔或偏淡 -> <40。
5. lung（肺，对应舌前部/舌尖偏后区）：舌前偏红、苔黄燥或干裂 -> >60；淡白、水滑或气虚无华 -> <40。

如果照片模糊、过暗、过曝或明显不是舌头，请返回 valid: false 并说明原因。
请严格只输出 JSON，不要包含 markdown 代码块或多余文字，格式如下：
{
  "valid": true,
  "heart": 55,
  "liver": 78,
  "spleen": 48,
  "kidney": 42,
  "lung": 52,
  "note": "一句话简评（25字以内，如：舌边偏红、舌尖微红，提示肝火偏旺）",
  "reason": ""
}`;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 50)));

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'POST') {
      return jsonResp({ error: 'Method not allowed' }, 405);
    }
    if (!env.DASHSCOPE_API_KEY) {
      return jsonResp({ error: 'Worker 未配置 DASHSCOPE_API_KEY' }, 500);
    }

    try {
      const { image } = await request.json();
      if (!image || typeof image !== 'string' || !image.startsWith('data:image/')) {
        return jsonResp({ error: '请上传有效的图片数据' }, 400);
      }

      const model = env.QWEN_MODEL || 'qwen3-vl-plus';
      const resp = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.DASHSCOPE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: [
                { type: 'image_url', image_url: { url: image } },
                { type: 'text', text: '请分析这张舌象照片，忽略轻微环境色偏，按规定 JSON 格式返回结果。' },
              ],
            },
          ],
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        return jsonResp({ error: `模型接口错误 (${resp.status})`, detail: errText.slice(0, 300) }, 502);
      }

      const data = await resp.json();
      const raw = data?.choices?.[0]?.message?.content || '';
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);

      if (parsed.valid === false) {
        return jsonResp({
          valid: false,
          reason: parsed.reason || '未识别到清晰舌象，请在自然光下重新拍摄',
        });
      }

      return jsonResp({
        valid: true,
        heart: clamp(parsed.heart),
        liver: clamp(parsed.liver),
        spleen: clamp(parsed.spleen),
        kidney: clamp(parsed.kidney),
        lung: clamp(parsed.lung),
        note: String(parsed.note || '已完成舌象分析').slice(0, 60),
      });
    } catch (e) {
      return jsonResp({ error: '解析失败', detail: String(e?.message || e) }, 500);
    }
  },
};
