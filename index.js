const express = require('express');
const line = require('@line/bot-sdk');
const axios = require('axios');
const FormData = require('form-data');
require('dotenv').config();

const app = express();

// ===== Config =====
const config = {
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
  channelSecret: process.env.CHANNEL_SECRET,
};

const MY_USER_ID = process.env.MY_USER_ID;           // Uxxxx (คุณ)
const TARGET_GROUP_ID = process.env.TARGET_GROUP_ID; // Cxxxx (กลุ่มผู้บริหาร)
const REPORT_GROUP_ID = process.env.REPORT_GROUP_ID; // Cxxxx (กลุ่ม 2 คน: คุณ+บอท)  <-- เพิ่มตัวนี้

const client = new line.Client(config);

// ===== Debug Env =====
console.log('🔍 DEBUG CHANNEL_ACCESS_TOKEN:', process.env.CHANNEL_ACCESS_TOKEN ? 'LOADED ✅' : 'MISSING ❌');
console.log('🔍 DEBUG CHANNEL_SECRET:', process.env.CHANNEL_SECRET ? 'LOADED ✅' : 'MISSING ❌');
console.log('🔍 DEBUG MY_USER_ID:', MY_USER_ID || 'MISSING ❌');
console.log('🔍 DEBUG TARGET_GROUP_ID:', TARGET_GROUP_ID || 'MISSING ❌');
console.log('🔍 DEBUG REPORT_GROUP_ID:', REPORT_GROUP_ID || 'MISSING ❌');

// ===== Health Check =====
app.get('/health', (req, res) => res.send('OK'));

// ===== Webhook =====
app.post('/webhook', line.middleware(config), async (req, res) => {
  try {
    const events = req.body.events;
    if (!events || events.length === 0) return res.send('OK');

    await Promise.all(events.map(handleEvent));
    res.send('OK');
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).send('Error');
  }
});

// ===== Handle Event =====
async function handleEvent(event) {
  if (event.type !== 'message' || event.message.type !== 'image') return;
  if (event.source.type !== 'group') return;
  if (event.source.groupId !== TARGET_GROUP_ID) return;
  if (event.source.userId !== MY_USER_ID) return; // จับเฉพาะคุณ

  const messageId = event.message.id;
  console.log(`📸 Received image from ${event.source.userId} in group ${event.source.groupId}`);

  try {
    // 1. ดาวน์โหลดรูปจาก LINE
    const imageBuffer = await downloadImage(messageId);
    
    // 2. วิเคราะห์ด้วย freellmapi (Vision)
    const summary = await analyzeWithFreellm(imageBuffer);
    
    // 3. ส่งสรุปไปกลุ่ม 2 คน (REPORT_GROUP_ID)
    await sendSummaryToReportGroup(summary);
    
  } catch (err) {
    console.error('Handle event error:', err);
  }
}

// ===== Download Image =====
async function downloadImage(messageId) {
  const response = await axios.get(
    `https://api-data.line.me/v2/bot/message/${messageId}/content`,
    {
      headers: { Authorization: `Bearer ${config.channelAccessToken}` },
      responseType: 'arraybuffer',
    }
  );
  return Buffer.from(response.data);
}

// ===== Analyze with freellmapi =====
async function // ใส่ URL ngrok ของคุณ (เติม /v1/chat/completions ต่อท้าย)
const FREELLM_ENDPOINT = 'https://messiest-blaise-trite.ngrok-free.dev/v1/chat/completions';

async function analyzeWithFreellm(imageBuffer) {
  const base64 = imageBuffer.toString('base64');
  const mimeType = 'image/jpeg';

  const prompt = `วิเคราะห์รูปภาพนี้เป็นเอกสารนัดหมาย/การประชุม ดึงข้อมูลสำคัญออกมาเป็นภาษาไทย ตามรูปแบบนี้:

1. เรื่อง/หัวข้อ :
2. วันที่ :
3. เวลา :
4. สถานที่ :
5. รายละเอียด/วาระ :
6. ผู้เกี่ยวข้อง/ผู้เข้าร่วม :
7. หมายเหตุ/สิ่งที่ต้องเตรียม :

ถ้าข้อมูลไหนไม่มี ให้เขียน "ไม่ระบุ" ให้คำตอบสั้น กระชับ`;

  try {
    const response = await axios.post(
      FREELLM_ENDPOINT,
      {
        model: 'freellmapi/auto',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } }
            ]
          }
        ],
        max_tokens: 1000,
        temperature: 0.1
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 60000
      }
    );

    return response.data.choices[0].message.content.trim();
  } catch (err) {
    console.error('freellmapi error:', err.message);
    return '❌ ไม่สามารถวิเคราะห์รูปภาพได้ (AI Error)';
  }
}

// ===== Send Summary to Report Group (กลุ่ม 2 คน) =====
async function sendSummaryToReportGroup(summary) {
  if (!REPORT_GROUP_ID) {
    console.error('REPORT_GROUP_ID not configured');
    return;
  }

  const message = {
    type: 'text',
    text: `📋 สรุปนัดหมายจากรูปภาพ\n\n${summary}\n\n---\n🕐 ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`
  };

  try {
    await client.pushMessage(REPORT_GROUP_ID, message);
    console.log('✅ Summary sent to report group');
  } catch (err) {
    console.error('Push to report group failed:', err.message);
  }
}

// ===== Start Server =====
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
