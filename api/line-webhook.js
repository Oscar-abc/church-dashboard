import crypto from 'crypto';

export default async function handler(req, res) {
  // LINE Developers 按「Verify」檢查 Webhook 時，直接回傳 200 OK
  if (req.method === 'GET') {
    return res.status(200).send('LINE Webhook OK');
  }
  if (req.method !== 'POST') {
    return res.status(405).send('Method Not Allowed');
  }

  const secret = process.env.LINE_CHANNEL_SECRET;
  const signature = req.headers['x-line-signature'];
  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});

  if (secret && signature) {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('base64');
    if (signature !== expected) {
      console.warn('LINE Webhook 簽章驗證不符');
    }
  }

  const events = req.body?.events || [];
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;

  for (const event of events) {
    const source = event.source || {};
    const sourceId = source.groupId || source.roomId || source.userId || '';
    const sourceType = source.type || 'unknown';

    if (sourceId) {
      console.log(`[LINE Webhook] type=${event.type}, sourceType=${sourceType}, id=${sourceId}`);
    }

    // 在群組或聊天室輸入「查詢群組ID」或「/id」時，自動回覆該群組 ID 方便貼回 Vercel
    const userText = event.type === 'message' && event.message?.type === 'text'
      ? event.message.text.trim()
      : '';

    const shouldReplyId =
      event.replyToken &&
      token &&
      (userText === '查詢群組ID' || userText.toLowerCase() === '/id');

    if (shouldReplyId && sourceId) {
      const label = sourceType === 'group' ? '群組 ID（Group ID）' : '聊天 ID';
      try {
        await fetch('https://api.line.me/v2/bot/message/reply', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            replyToken: event.replyToken,
            messages: [
              {
                type: 'text',
                text: `✅ 台中行道會服事小幫手\n此聊天室的 ${label} 為：\n${sourceId}\n\n請將這串代碼貼到 Vercel 環境變數 LINE_GROUP_ID 即可開啟一鍵自動推播！`,
              },
            ],
          }),
        });
      } catch (err) {
        console.error('回覆群組 ID 失敗:', err);
      }
    }
  }

  return res.status(200).json({ ok: true });
}
