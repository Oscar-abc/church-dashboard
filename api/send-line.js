export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const { message, district } = req.body || {};

  // 支援依牧區分別指定群組 ID，若未分別設定則共用 LINE_GROUP_ID
  const districtGroupMap = {
    '成人牧區': process.env.LINE_GROUP_ID_ADULT,
    '青年牧區': process.env.LINE_GROUP_ID_YOUTH,
    '兒童牧區': process.env.LINE_GROUP_ID_CHILDREN,
  };
  const targetId = (district && districtGroupMap[district]) || process.env.LINE_GROUP_ID;

  if (!token || !targetId) {
    return res.status(503).json({
      ok: false,
      notConfigured: true,
      message: '尚未在 Vercel 設定 LINE 官方帳號環境變數（LINE_CHANNEL_ACCESS_TOKEN 與 LINE_GROUP_ID）。請先使用「開啟 LINE 分享」或完成官方帳號設定。',
    });
  }

  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ ok: false, message: '訊息內容不可為空。' });
  }

  try {
    const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        to: targetId.trim(),
        messages: [
          {
            type: 'text',
            text: message.trim().slice(0, 4900),
          },
        ],
      }),
    });

    if (!lineRes.ok) {
      const errText = await lineRes.text();
      console.error('LINE Push API 錯誤:', lineRes.status, errText);
      return res.status(502).json({
        ok: false,
        message: `LINE 推播失敗（HTTP ${lineRes.status}），請檢查 Token、群組 ID 與官方帳號是否已加入該群組。`,
      });
    }

    return res.status(200).json({ ok: true, message: '已成功透過 LINE 官方帳號推播至群組！' });
  } catch (error) {
    console.error('發送 LINE 推播例外錯誤:', error);
    return res.status(500).json({ ok: false, message: '伺服器連線 LINE 失敗，請稍後再試。' });
  }
}
