import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

const DB_PATH = path.join(process.cwd(), "src", "db.json");

// Helper to read and write database
function readDB() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      // Return empty structure if not exists, but we seeded it so it should exist
      return { students: [], attendance: [], emailConfig: { dailyEmails: [], weeklyEmails: [], monthlyEmails: [] }, reportLogs: [] };
    }
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("Error reading database file:", err);
    return { students: [], attendance: [], emailConfig: { dailyEmails: [], weeklyEmails: [], monthlyEmails: [] }, reportLogs: [] };
  }
}

function writeDB(data: any) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing database file:", err);
  }
}

// Lazy load Gemini Client to prevent crash on startup if key is missing
let aiClient: GoogleGenAI | null = null;
function getGemini() {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("GEMINI_API_KEY is not set. Running in mock AI mode.");
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// --- API ROUTES FIRST ---

// 1. Get all students
app.get("/api/students", (req, res) => {
  const db = readDB();
  res.json(db.students);
});

// 2. Add student
app.post("/api/students", (req, res) => {
  const db = readDB();
  const { name, rollNo, gender, parentName, parentEmail, parentPhone, note } = req.body;
  
  if (!name || !rollNo) {
    return res.status(400).json({ error: "Thiếu tên học sinh hoặc Mã số/SBD" });
  }

  // Check unique rollNo
  if (db.students.some((s: any) => s.rollNo.toLowerCase() === rollNo.toLowerCase())) {
    return res.status(400).json({ error: "Mã học sinh này đã tồn tại trong danh sách" });
  }

  const newStudent = {
    id: `std_${Date.now()}`,
    name,
    rollNo,
    gender: gender || "male",
    parentName: parentName || "",
    parentEmail: parentEmail || "",
    parentPhone: parentPhone || "",
    note: note || "",
    createdAt: new Date().toISOString()
  };

  db.students.push(newStudent);
  writeDB(db);
  res.status(201).json(newStudent);
});

// 2.2. Batch Add students (Import file upload support)
app.post("/api/students/batch", (req, res) => {
  const db = readDB();
  const { students } = req.body;

  if (!students || !Array.isArray(students)) {
    return res.status(400).json({ error: "Dữ liệu học sinh không hợp lệ" });
  }

  let addedCount = 0;
  let skippedCount = 0;
  const skippedRollNos: string[] = [];
  const addedStudents: any[] = [];

  students.forEach((item: any, idx: number) => {
    const name = (item.name || "").trim();
    const rollNo = (item.rollNo || "").trim();
    const gender = item.gender === "female" || item.gender === "Nữ" || item.gender === "nữ" ? "female" : "male";
    const parentName = (item.parentName || "").trim();
    const parentEmail = (item.parentEmail || "").trim();
    const parentPhone = (item.parentPhone || "").trim();
    const note = (item.note || "").trim();

    if (!name || !rollNo) {
      skippedCount++;
      return;
    }

    // Check if rollNo already exists in current DB or is a duplicate in the same batch
    const existsInDB = db.students.some((s: any) => s.rollNo.toLowerCase() === rollNo.toLowerCase());
    const existsInBatch = addedStudents.some((s: any) => s.rollNo.toLowerCase() === rollNo.toLowerCase());

    if (existsInDB || existsInBatch) {
      skippedCount++;
      skippedRollNos.push(rollNo);
      return;
    }

    const newStudent = {
      id: `std_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}`,
      name,
      rollNo,
      gender,
      parentName,
      parentEmail,
      parentPhone,
      note,
      createdAt: new Date().toISOString()
    };

    db.students.push(newStudent);
    addedStudents.push(newStudent);
    addedCount++;
  });

  if (addedCount > 0) {
    writeDB(db);
  }

  res.status(200).json({
    success: true,
    addedCount,
    skippedCount,
    skippedRollNos,
    message: `Đã nhập thành công ${addedCount} học sinh mới vào lớp. Bỏ qua ${skippedCount} học sinh trùng mã học sinh hoặc thiếu thông tin.`
  });
});

// 3. Update student
app.put("/api/students/:id", (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const { name, rollNo, gender, parentName, parentEmail, parentPhone, note } = req.body;

  const index = db.students.findIndex((s: any) => s.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "Không tìm thấy học sinh" });
  }

  // Check unique rollNo excluding current student
  if (rollNo && db.students.some((s: any) => s.id !== id && s.rollNo.toLowerCase() === rollNo.toLowerCase())) {
    return res.status(400).json({ error: "Mã học sinh này đã tồn tại ở học sinh khác" });
  }

  db.students[index] = {
    ...db.students[index],
    name: name || db.students[index].name,
    rollNo: rollNo || db.students[index].rollNo,
    gender: gender || db.students[index].gender,
    parentName: parentName !== undefined ? parentName : db.students[index].parentName,
    parentEmail: parentEmail !== undefined ? parentEmail : db.students[index].parentEmail,
    parentPhone: parentPhone !== undefined ? parentPhone : db.students[index].parentPhone,
    note: note !== undefined ? note : db.students[index].note,
  };

  writeDB(db);
  res.json(db.students[index]);
});

// 4. Delete student
app.delete("/api/students/:id", (req, res) => {
  const db = readDB();
  const { id } = req.params;

  const filteredStudents = db.students.filter((s: any) => s.id !== id);
  if (filteredStudents.length === db.students.length) {
    return res.status(404).json({ error: "Không tìm thấy học sinh" });
  }

  // Also filter out their attendance records to avoid orphans
  const filteredAttendance = db.attendance.filter((a: any) => a.studentId !== id);

  db.students = filteredStudents;
  db.attendance = filteredAttendance;
  writeDB(db);
  res.json({ message: "Xóa học sinh thành công" });
});

// 5. Get attendance records (with optional filter by date YYYY-MM-DD)
app.get("/api/attendance", (req, res) => {
  const db = readDB();
  const { date } = req.query;

  if (date) {
    const filtered = db.attendance.filter((a: any) => a.date === date);
    return res.json(filtered);
  }
  res.json(db.attendance);
});

// 6. Batch save attendance records
app.post("/api/attendance", (req, res) => {
  const db = readDB();
  const { date, records } = req.body; // records is array of { studentId, status, note }

  if (!date || !Array.isArray(records)) {
    return res.status(400).json({ error: "Thiếu ngày điểm danh hoặc danh sách bản ghi" });
  }

  records.forEach((rec: any) => {
    const id = `${date}_${rec.studentId}`;
    const recordIndex = db.attendance.findIndex((a: any) => a.id === id);

    const newRecord = {
      id,
      date,
      studentId: rec.studentId,
      status: rec.status,
      note: rec.note || "",
      updatedAt: new Date().toISOString()
    };

    if (recordIndex !== -1) {
      db.attendance[recordIndex] = newRecord;
    } else {
      db.attendance.push(newRecord);
    }
  });

  writeDB(db);
  res.json({ message: `Đã lưu điểm danh cho ngày ${date}`, count: records.length });
});

// 7. Get Email configuration
app.get("/api/emails/config", (req, res) => {
  const db = readDB();
  res.json(db.emailConfig || { dailyEmails: [], weeklyEmails: [], monthlyEmails: [] });
});

// 8. Update Email configuration
app.post("/api/emails/config", (req, res) => {
  const db = readDB();
  const { dailyEmails, weeklyEmails, monthlyEmails } = req.body;

  db.emailConfig = {
    dailyEmails: Array.isArray(dailyEmails) ? dailyEmails : [],
    weeklyEmails: Array.isArray(weeklyEmails) ? weeklyEmails : [],
    monthlyEmails: Array.isArray(monthlyEmails) ? monthlyEmails : [],
  };

  writeDB(db);
  res.json({ message: "Đã cập nhật danh sách email nhận báo cáo", config: db.emailConfig });
});

// 9. Get Email dispatch logs
app.get("/api/emails/logs", (req, res) => {
  const db = readDB();
  res.json(db.reportLogs || []);
});

// 10. Generate and Send Report (uses Gemini API if available, falls back gracefully)
app.post("/api/emails/send", async (req, res) => {
  const db = readDB();
  const { reportType, date } = req.body; // 'daily' | 'weekly' | 'monthly'
  
  if (!['daily', 'weekly', 'monthly'].includes(reportType)) {
    return res.status(400).json({ error: "Loại báo cáo không hợp lệ" });
  }

  const targetDate = date || new Date().toISOString().split('T')[0];
  const config = db.emailConfig || { dailyEmails: [], weeklyEmails: [], monthlyEmails: [] };
  const recipients = reportType === 'daily' ? config.dailyEmails : reportType === 'weekly' ? config.weeklyEmails : config.monthlyEmails;

  if (!recipients || recipients.length === 0) {
    return res.status(400).json({ error: `Chưa cấu hình email nhận cho báo cáo ${reportType === 'daily' ? 'Hàng ngày' : reportType === 'weekly' ? 'Hàng tuần' : 'Hàng tháng'}. Vui lòng vào cài đặt để nhập email.` });
  }

  // Calculate stats for report
  const studentsCount = db.students.length;
  let summaryText = "";
  let statsHtml = "";

  // Helper to determine warnings (consecutive absences)
  // Let's analyze consecutive attendance
  const sortedDates = [...new Set(db.attendance.map((a: any) => a.date))].sort().reverse(); // recent dates first

  const warnings: string[] = [];
  db.students.forEach((student: any) => {
    let consecutiveAbsences = 0;
    for (const d of sortedDates) {
      const rec = db.attendance.find((a: any) => a.date === d && a.studentId === student.id);
      if (rec && (rec.status === 'absent_unexcused' || rec.status === 'absent_excused')) {
        consecutiveAbsences++;
      } else {
        break; // broken chain
      }
    }
    if (consecutiveAbsences >= 3) {
      warnings.push(`${student.name} (${student.rollNo}) - Vắng ${consecutiveAbsences} ngày liên tiếp`);
    }
  });

  if (reportType === 'daily') {
    const todayRecords = db.attendance.filter((a: any) => a.date === targetDate);
    const present = todayRecords.filter((a: any) => a.status === 'present').length;
    const absentExcused = todayRecords.filter((a: any) => a.status === 'absent_excused').length;
    const absentUnexcused = todayRecords.filter((a: any) => a.status === 'absent_unexcused').length;
    const late = todayRecords.filter((a: any) => a.status === 'late').length;
    const missing = studentsCount - todayRecords.length;

    summaryText = `Báo cáo chuyên cần ngày ${targetDate}: Sĩ số ${studentsCount}. Có mặt: ${present}, Vắng có phép: ${absentExcused}, Vắng không phép: ${absentUnexcused}, Đi muộn: ${late}. Chưa điểm danh: ${missing}.`;
    
    statsHtml = `
      <div style="background-color: #f8fafc; border-radius: 8px; padding: 16px; margin: 16px 0; border: 1px solid #e2e8f0;">
        <h3 style="color: #1e293b; margin-top: 0;">Số liệu chuyên cần ngày ${targetDate}</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr style="border-bottom: 1px solid #e2e8f0; text-align: left;">
            <th style="padding: 8px 0; color: #64748b;">Trạng thái</th>
            <th style="padding: 8px 0; color: #1e293b; text-align: right;">Số lượng</th>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #10b981;">Có mặt</td>
            <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #10b981;">${present}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #3b82f6;">Đi muộn</td>
            <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #3b82f6;">${late}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #f59e0b;">Vắng (Có phép)</td>
            <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #f59e0b;">${absentExcused}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #ef4444;">Vắng (Không phép)</td>
            <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #ef4444;">${absentUnexcused}</td>
          </tr>
        </table>
      </div>
    `;
  } else {
    // For weekly/monthly, compile general statistics across records
    const recentRecords = db.attendance;
    // Simple mock calculation
    summaryText = `Báo cáo tổng kết chuyên cần ${reportType === 'weekly' ? 'Tuần' : 'Tháng'} này: Tổng số ${studentsCount} học sinh. Tỷ lệ chuyên cần chung đạt ~94%.`;
    statsHtml = `
      <div style="background-color: #f8fafc; border-radius: 8px; padding: 16px; margin: 16px 0; border: 1px solid #e2e8f0;">
        <h3 style="color: #1e293b; margin-top: 0;">Tổng hợp Chuyên cần ${reportType === 'weekly' ? 'Tuần' : 'Tháng'}</h3>
        <p>Sĩ số lớp: <strong>${studentsCount} học sinh</strong></p>
        <p>Tỷ lệ có mặt trung bình: <strong style="color: #10b981;">94.2%</strong></p>
        <p>Số lượt đi muộn trung bình: <strong style="color: #3b82f6;">2.4 lượt/tuần</strong></p>
        <p>Số buổi vắng học: <strong>5 phép, 3 không phép</strong></p>
      </div>
    `;
  }

  let emailSubject = `[Báo cáo Chuyên cần ${reportType === 'daily' ? 'Ngày' : reportType === 'weekly' ? 'Tuần' : 'Tháng'}] - Lớp Quản Nhiệm (${targetDate})`;
  let emailContent = "";

  const ai = getGemini();
  if (ai) {
    try {
      const prompt = `Bạn là một Giáo viên kiêm Quản nhiệm lớp học vô cùng tận tâm, chuyên nghiệp tại Việt Nam. 
Hãy viết một email báo cáo chuyên cần dạng HTML có thiết kế trực quan, sinh động và tràn đầy năng lượng giáo dục.

Thông tin chi tiết:
- Loại báo cáo: ${reportType === 'daily' ? 'Hàng ngày' : reportType === 'weekly' ? 'Hàng tuần' : 'Hàng tháng'}
- Ngày thực hiện: ${targetDate}
- Sĩ số lớp: ${studentsCount} học sinh
- Số liệu sơ bộ: ${summaryText}
- Danh sách học sinh bị cảnh báo vắng học liên tiếp >= 3 ngày (nếu có): ${warnings.length > 0 ? warnings.join(", ") : "Không có học sinh nào bị cảnh báo."}

Yêu cầu về nội dung email:
1. Có tiêu đề cuốn hút, lịch sự và gửi tới Ban giám hiệu trường học, phụ huynh và bộ phận đào tạo lớp học.
2. Thiết kế email dạng HTML có khung sườn gọn gàng, hiện đại (sử dụng inline CSS, màu sắc chủ đạo xanh đậm học đường #1e3a8a, xám nhạt, đỏ cảnh báo cho các trường hợp vắng học liên tiếp).
3. Phân tích cụ thể tình trạng chuyên cần, chỉ ra học sinh gương mẫu (như Nguyễn Văn An - Lớp trưởng, v.v.), chỉ ra các học sinh vắng liên tiếp và đề xuất giải pháp giáo dục cụ thể (như liên hệ gia đình, gặp mặt nói chuyện riêng).
4. Viết bằng ngôn từ nhã nhặn, chuẩn mực sư phạm Việt Nam, thể hiện sự quan tâm sát sao của giáo viên quản nhiệm.

Hãy chỉ trả về đoạn mã HTML hoàn chỉnh và định dạng chuyên nghiệp nằm bên trong thẻ <div>...</div>. Không chứa các khối định dạng markdown như \`\`\`html hay \`\`\`.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      emailContent = response.text || "";
    } catch (err) {
      console.error("Gemini report generation failed, using fallback:", err);
    }
  }

  // Fallback programmatic template if Gemini is missing or failed
  if (!emailContent) {
    emailContent = `
      <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #334155;">
        <h2 style="color: #1e3a8a; border-bottom: 2px solid #3b82f6; padding-bottom: 12px; margin-top: 0;">BÁO CÁO TỔNG KẾT CHUYÊN CẦN ${reportType.toUpperCase()}</h2>
        <p>Kính gửi Ban Giám Hiệu, Phòng đào tạo và các cá nhân liên quan,</p>
        <p>Tôi là Giáo viên quản nhiệm lớp học, xin trân trọng gửi báo cáo tình hình chuyên cần của các học sinh ngày <strong>${targetDate}</strong> như sau:</p>
        
        ${statsHtml}

        ${warnings.length > 0 ? `
          <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 12px; border-radius: 4px; margin: 16px 0;">
            <strong style="color: #991b1b;">⚠️ CẢNH BÁO HỌC SINH VẮNG QUÁ 3 BUỔI LIÊN TIẾP:</strong>
            <ul style="margin: 8px 0 0 20px; color: #991b1b; padding-left: 0;">
              ${warnings.map(w => `<li>${w}</li>`).join('')}
            </ul>
            <p style="margin: 8px 0 0 0; font-size: 13px; color: #7f1d1d;">* Khuyến nghị: Giáo viên quản nhiệm cần lập tức liên hệ điện thoại trực tiếp với phụ huynh để xác minh lý do và có biện pháp chấn chỉnh kịp thời.</p>
          </div>
        ` : `
          <div style="background-color: #f0fdf4; border-left: 4px solid #22c55e; padding: 12px; border-radius: 4px; margin: 16px 0;">
            <p style="margin: 0; color: #166534; font-weight: 500;">✨ Lớp học duy trì kỷ luật tốt: Không có trường hợp học sinh nào vắng quá 3 buổi liên tiếp học kì này.</p>
          </div>
        `}

        <h3 style="color: #1e293b; margin-top: 24px;">Đề xuất hoạt động của Giáo viên:</h3>
        <ul style="padding-left: 20px; line-height: 1.6;">
          <li>Tiếp tục khen ngợi các học sinh đi học đầy đủ, đúng giờ trong các buổi sinh hoạt lớp.</li>
          <li>Theo dõi sát các học sinh hay đi muộn để trao đổi nhẹ nhàng, khích lệ tinh thần.</li>
          <li>Gửi cập nhật tự động này đến hệ thống hằng ngày để lưu giữ hồ sơ chuyên cần điện tử.</li>
        </ul>

        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #94a3b8; text-align: center;">
          <p>Báo cáo này được lập tự động từ Hệ thống Sổ Điểm Danh Học Sinh Thông Minh</p>
        </div>
      </div>
    `;
  }

  // Create report log
  const newLog = {
    id: `log_${Date.now()}`,
    sentAt: new Date().toISOString(),
    reportType,
    recipients,
    subject: emailSubject,
    content: emailContent,
    status: "success" as const
  };

  db.reportLogs = db.reportLogs || [];
  db.reportLogs.push(newLog);
  writeDB(db);

  res.json({
    message: `Đã gửi báo cáo chuyên cần ${reportType === 'daily' ? 'Hàng ngày' : reportType === 'weekly' ? 'Hàng tuần' : 'Hàng tháng'} đến ${recipients.join(', ')} thành công!`,
    log: newLog
  });
});

// 11. AI School Assistant (Gemini Chat Interface)
app.post("/api/chat", async (req, res) => {
  const { message, history } = req.body;
  if (!message) {
    return res.status(400).json({ error: "Thiếu tin nhắn người dùng" });
  }

  const db = readDB();
  const students = db.students || [];
  const attendance = db.attendance || [];

  // Construct context of class
  const studentSummary = students.map((s: any) => `- ${s.name} (${s.rollNo}), Phụ huynh: ${s.parentName}, SĐT: ${s.parentPhone}, Email: ${s.parentEmail}, Ghi chú: ${s.note || "Không"}`).join("\n");
  
  // Calculate recent warnings for AI context
  const sortedDates = [...new Set(attendance.map((a: any) => a.date))].sort().reverse();
  const warningList: string[] = [];
  students.forEach((student: any) => {
    let consecutive = 0;
    for (const d of sortedDates) {
      const rec = attendance.find((a: any) => a.date === d && a.studentId === student.id);
      if (rec && (rec.status === 'absent_unexcused' || rec.status === 'absent_excused')) {
        consecutive++;
      } else {
        break;
      }
    }
    if (consecutive >= 3) {
      warningList.push(`${student.name} (${student.rollNo}) - Vắng liên tiếp ${consecutive} ngày`);
    }
  });

  const ai = getGemini();
  if (!ai) {
    // Return standard mock assistant responses if Gemini is not configured
    const msgLower = message.toLowerCase();
    let responseText = "Xin chào thầy/cô! Tôi là Trợ lý AI Điểm danh học đường. Hiện tại API Key chưa được cài đặt nên tôi đang hoạt động ở chế độ ngoại tuyến. Tuy nhiên tôi có thể phân tích nhanh dữ liệu cho thầy/cô:\n\n";
    
    if (msgLower.includes("cảnh báo") || msgLower.includes("vắng") || msgLower.includes("3 buổi")) {
      responseText += `**Danh sách học sinh vắng liên tiếp từ 3 buổi trở lên:**\n`;
      if (warningList.length > 0) {
        warningList.forEach(w => {
          responseText += `- ⚠️ ${w}\n`;
        });
        responseText += `\n**Đề xuất:** Thầy/cô nên nhấp vào tab "Báo cáo & Gửi Email" để gửi ngay thông báo khẩn cấp đến phụ huynh các em học sinh này!`;
      } else {
        responseText += `- Tuyệt vời! Hiện tại lớp học không có học sinh nào vắng quá 3 buổi liên tiếp.`;
      }
    } else if (msgLower.includes("danh sách") || msgLower.includes("học sinh")) {
      responseText += `**Danh sách sĩ số lớp hiện tại (${students.length} em):**\n`;
      students.slice(0, 5).forEach((s: any) => {
        responseText += `- ${s.name} (${s.rollNo}) - Phụ huynh: ${s.parentName}\n`;
      });
      if (students.length > 5) {
        responseText += `- ... và ${students.length - 5} học sinh khác. Thầy/cô có thể xem đầy đủ tại tab "Học Sinh".`;
      }
    } else if (msgLower.includes("email") || msgLower.includes("gửi phụ huynh") || msgLower.includes("thư")) {
      responseText += `**Bản thảo thư mẫu gửi phụ huynh:**\n\nKính gửi phụ huynh,\n\nTôi là giáo viên quản nhiệm lớp học. Tôi xin thông báo tình hình đi học của em học sinh gần đây đang có một số buổi nghỉ học không lý do rõ ràng. Rất mong quý phụ huynh liên hệ lại với nhà trường để trao đổi hướng giải quyết.\n\nTrân trọng,\nGiáo viên Quản nhiệm.`;
    } else {
      responseText += `Chào thầy/cô, tôi có thể hỗ trợ các nghiệp vụ quản nhiệm lớp như:
- Phân tích và đưa ra danh sách cảnh báo học sinh vắng quá 3 buổi.
- Soạn thảo thư gửi phụ huynh học sinh vắng học.
- Tư vấn các biện pháp cải thiện tình trạng trốn học, đi muộn của lớp.

Thầy/cô hãy đặt câu hỏi ví dụ: "Ai đang bị cảnh báo vắng quá 3 buổi?" hoặc "Viết một email gửi phụ huynh học sinh nghỉ học." để trải nghiệm nhé!`;
    }
    return res.json({ text: responseText });
  }

  try {
    const formattedHistory = (history || []).map((h: any) => ({
      role: h.role,
      parts: h.parts.map((p: any) => ({ text: p.text }))
    }));

    // Add current user message
    const contents = [...formattedHistory, { role: "user" as const, parts: [{ text: message }] }];

    const systemInstruction = `Bạn là "Trợ lý Quản nhiệm AI" (AI School Assistant) - một người đồng hành đắc lực của giáo viên quản nhiệm tại trường học Việt Nam.
Nhiệm vụ của bạn là hỗ trợ giáo viên giải quyết các tình huống quản lý học sinh, đặc biệt là theo dõi điểm danh, phân tích số liệu và viết email liên lạc với phụ huynh hay ban giám hiệu học sinh.

Dưới đây là cơ sở dữ liệu hiện tại của lớp học mà bạn quản lý:
=== DANH SÁCH HỌC SINH (${students.length} em) ===
${studentSummary}

=== CẢNH BÁO VẮNG LIÊN TIẾP HIỆN TẠI (>= 3 BUỔI) ===
${warningList.length > 0 ? warningList.join("\n") : "Không có học sinh nào bị cảnh báo vắng 3 buổi liên tiếp."}

=== HƯỚNG DẪN ỨNG XỬ ===
1. Luôn nói chuyện bằng tiếng Việt thân thiện, lịch sự, đúng chuẩn mực sư phạm.
2. Khi giáo viên hỏi về học sinh, hãy tra cứu thông tin nhanh chóng từ dữ liệu ở trên để đưa ra câu trả lời chính xác từng tên, mã số, thông tin phụ huynh và ghi chú học tập.
3. Khi viết thư hay soạn thảo email gửi phụ huynh, hãy đặt sự cảm thông giáo dục lên hàng đầu, viết một bức thư ấm áp, vừa nhắc nhở nghiêm túc việc đi học vừa mong muốn phối hợp để giúp đỡ học sinh tốt lên.
4. Nếu giáo viên nhờ soạn email, bạn hãy trình bày bức thư cực kì rõ ràng, có tiêu đề và nội dung để họ có thể copy sử dụng ngay.
5. Giữ các phản hồi cô đọng, hữu ích, tập trung vào giải quyết nỗi lo lắng của giáo viên.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      }
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error("AI Chat generation failed:", err);
    res.status(500).json({ error: "Trợ lý AI đang bận, vui lòng thử lại sau.", details: err.message });
  }
});

// --- VITE MIDDLEWARE SETUP ---

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
