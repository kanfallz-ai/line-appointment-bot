const express = require('express');
const line = require('@line/bot-sdk');
const app = express();

const config = {
    channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
    channelSecret: process.env.CHANNEL_SECRET,
};

const client = new line.Client(config);

app.post('/webhook', line.middleware(config), (req, res) => {
    Promise.all(req.body.events.map(handleEvent))
        .then(() => res.json({}))
        .catch(err => { console.error(err); res.status(500).end(); });
});

async function handleEvent(event) {
    // 1. กรอง: เฉพาะ User ของคุณ และเฉพาะในกลุ่มนัดหมายผู้บริหาร
    const MY_USER_ID = 'YOUR_LINE_USER_ID'; // ใส่ ID ของคุณ
    const TARGET_GROUP_ID = 'YOUR_GROUP_ID'; // ใส่ ID กลุ่มนัดหมาย

    if (event.type !== 'message' || event.source.groupId !== TARGET_GROUP_ID || event.source.userId !== MY_USER_ID) {
        return Promise.resolve(null);
    }

    // 2. ถ้าเป็นรูปภาพ -> วิเคราะห์ด้วย AI (ใส่ logic เรียก API ของผมที่นี่)
    if (event.message.type === 'image') {
        // ... ส่งรูปไปสรุป ...
        // 3. ส่งผลลัพธ์ผ่าน Push Message ไปแชทส่วนตัวของคุณ
        return client.pushMessage(MY_USER_ID, { type: 'text', text: 'สรุปนัดหมาย: [ข้อมูลจากรูป]' });
    }
}

app.listen(process.env.PORT || 3000);
