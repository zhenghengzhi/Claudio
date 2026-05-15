const Anthropic = require('@anthropic-ai/sdk');

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey === 'sk-ant-xxx') {
    return null;
  }
  return new Anthropic({ apiKey });
}

async function ask(prompt) {
  const client = getClient();

  if (!client) {
    return {
      say: 'Claude 大脑尚未配置。请在 Settings 中设置 API Key。',
      play: null,
      reason: '',
      sequence: []
    };
  }

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      temperature: 0.8,
      messages: [{ role: 'user', content: prompt }]
    });

    const text = response.content
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('');

    // Parse JSON — may be wrapped in ```json blocks
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { say: '我暂时无法思考...', play: null, reason: '', sequence: [] };
    }

    const parsed = JSON.parse(jsonMatch[0]);
    return {
      say: parsed.say || '',
      play: parsed.play || null,
      reason: parsed.reason || '',
      sequence: parsed.sequence || []
    };
  } catch (err) {
    console.error('Claude API error:', err.message);
    return { say: '抱歉，DJ 暂时掉线了...', play: null, reason: '', sequence: [] };
  }
}

module.exports = { ask };
