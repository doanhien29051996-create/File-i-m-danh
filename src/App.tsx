import React, { useState, useEffect, useMemo } from 'react';
import { 
  UserCheck, 
  Calendar, 
  Users, 
  Mail, 
  MessageSquare, 
  AlertTriangle, 
  Search, 
  Plus, 
  Trash2, 
  Edit, 
  Check, 
  X, 
  Send, 
  History, 
  Settings, 
  BookOpen, 
  Sparkles, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  XCircle, 
  Loader2, 
  RefreshCw, 
  FileText, 
  ChevronRight,
  UserX,
  MailWarning,
  Download,
  Info
} from 'lucide-react';
import { 
  Student, 
  AttendanceRecord, 
  AttendanceStatus, 
  EmailConfig, 
  SentReportLog, 
  ChatMessage 
} from './types';

export default function App() {
  // State variables
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('2026-06-30'); // Default to local date from system metadata
  const [emailConfig, setEmailConfig] = useState<EmailConfig>({
    dailyEmails: [],
    weeklyEmails: [],
    monthlyEmails: []
  });
  const [reportLogs, setReportLogs] = useState<SentReportLog[]>([]);
  
  // UI States
  const [activeTab, setActiveTab] = useState<'attendance' | 'students' | 'reports' | 'chat'>('attendance');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterGender, setFilterGender] = useState<string>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [notifying, setNotifying] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Draft attendance for the selected date (temporary until saved)
  const [draftAttendance, setDraftAttendance] = useState<Record<string, { status: AttendanceStatus; note: string }>>({});

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'chat_init',
      sender: 'assistant',
      text: 'Xin chào thầy cô! Tôi là Trợ lý Quản nhiệm AI. Tôi có thể giúp phân tích tình trạng chuyên cần, tìm học sinh vắng 3 buổi liên tiếp, hay soạn thảo email gửi cho phụ huynh. Thầy cô cần tôi giúp gì hôm nay?',
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);

  // Modal states
  const [isStudentModalOpen, setIsStudentModalOpen] = useState<boolean>(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentForm, setStudentForm] = useState({
    name: '',
    rollNo: '',
    gender: 'male' as 'male' | 'female',
    parentName: '',
    parentEmail: '',
    parentPhone: '',
    note: ''
  });

  const [previewLog, setPreviewLog] = useState<SentReportLog | null>(null);
  const [tempNoteStudentId, setTempNoteStudentId] = useState<string | null>(null);
  const [tempNoteText, setTempNoteText] = useState<string>('');

  // File Import States
  const [isImportPanelOpen, setIsImportPanelOpen] = useState<boolean>(false);
  const [importedStudents, setImportedStudents] = useState<any[]>([]);
  const [importFileName, setImportFileName] = useState<string>('');
  const [importError, setImportError] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Email setup states
  const [emailInputs, setEmailInputs] = useState({
    daily: '',
    weekly: '',
    monthly: ''
  });

  // Fetch initial data
  useEffect(() => {
    fetchInitialData();
  }, []);

  // Whenever selectedDate or attendance changes, update local draft attendance
  useEffect(() => {
    const dailyRecords = attendance.filter(a => a.date === selectedDate);
    const draft: Record<string, { status: AttendanceStatus; note: string }> = {};
    
    // Prepopulate from existing database records
    students.forEach(student => {
      const existing = dailyRecords.find(r => r.studentId === student.id);
      if (existing) {
        draft[student.id] = {
          status: existing.status,
          note: existing.note || ''
        };
      } else {
        // Default to present if no record exists yet
        draft[student.id] = {
          status: 'present',
          note: ''
        };
      }
    });
    setDraftAttendance(draft);
  }, [selectedDate, attendance, students]);

  const fetchInitialData = async () => {
    setIsLoading(true);
    try {
      const [studentsRes, attendanceRes, emailConfigRes, logsRes] = await Promise.all([
        fetch('/api/students'),
        fetch('/api/attendance'),
        fetch('/api/emails/config'),
        fetch('/api/emails/logs')
      ]);

      if (studentsRes.ok) setStudents(await studentsRes.json());
      if (attendanceRes.ok) setAttendance(await attendanceRes.json());
      if (emailConfigRes.ok) {
        const config = await emailConfigRes.json();
        setEmailConfig(config);
        setEmailInputs({
          daily: config.dailyEmails?.join(', ') || '',
          weekly: config.weeklyEmails?.join(', ') || '',
          monthly: config.monthlyEmails?.join(', ') || ''
        });
      }
      if (logsRes.ok) setReportLogs(await logsRes.json());
    } catch (err) {
      console.error("Error fetching data:", err);
      showNotification("Không thể kết nối với máy chủ. Vui lòng tải lại trang.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotifying({ message, type });
    setTimeout(() => {
      setNotifying(null);
    }, 5000);
  };

  // Safe status labels & styles in Vietnamese
  const getStatusLabel = (status: AttendanceStatus) => {
    switch (status) {
      case 'present': return 'Có mặt';
      case 'late': return 'Đi muộn';
      case 'absent_excused': return 'Vắng (Có phép)';
      case 'absent_unexcused': return 'Vắng (Không phép)';
    }
  };

  const getStatusColor = (status: AttendanceStatus) => {
    switch (status) {
      case 'present': return 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100';
      case 'late': return 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100';
      case 'absent_excused': return 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100';
      case 'absent_unexcused': return 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100';
    }
  };

  const getStatusBadge = (status: AttendanceStatus) => {
    switch (status) {
      case 'present': return 'bg-emerald-500 text-white';
      case 'late': return 'bg-amber-500 text-white';
      case 'absent_excused': return 'bg-sky-500 text-white';
      case 'absent_unexcused': return 'bg-rose-500 text-white';
    }
  };

  // Helper to pre-calculate consecutive absences for all students
  const consecutiveAbsences = useMemo(() => {
    const map: Record<string, number> = {};
    const dates = [...new Set(attendance.map(a => a.date))].sort().reverse(); // Decending order (newest first)

    students.forEach(student => {
      let count = 0;
      for (const d of dates) {
        const record = attendance.find(a => a.date === d && a.studentId === student.id);
        if (record && (record.status === 'absent_unexcused' || record.status === 'absent_excused')) {
          count++;
        } else {
          break; // broke chain
        }
      }
      map[student.id] = count;
    });

    return map;
  }, [attendance, students]);

  // Handle single attendance option toggle
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setDraftAttendance(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status
      }
    }));
  };

  // Fast utility: Mark all students present
  const markAllPresent = () => {
    const updated = { ...draftAttendance };
    students.forEach(s => {
      updated[s.id] = {
        ...updated[s.id],
        status: 'present'
      };
    });
    setDraftAttendance(updated);
    showNotification("Đã tạm chọn Có mặt cho tất cả học sinh sĩ số!", "success");
  };

  // Save draft attendance to Backend Database
  const saveAttendance = async () => {
    setActionLoading('saving');
    try {
      const recordsToSave = Object.keys(draftAttendance).map((studentId) => {
        const data = draftAttendance[studentId];
        return {
          studentId,
          status: data.status,
          note: data.note
        };
      });

      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: selectedDate,
          records: recordsToSave
        })
      });

      if (res.ok) {
        const updatedAttendance = await fetch('/api/attendance').then(r => r.json());
        setAttendance(updatedAttendance);
        showNotification(`Đã lưu dữ liệu điểm danh ngày ${selectedDate} thành công!`, "success");
      } else {
        const errData = await res.json();
        showNotification(errData.error || "Không thể lưu điểm danh.", "error");
      }
    } catch (err) {
      showNotification("Đã có lỗi xảy ra khi lưu điểm danh.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  // Save Note Modal operations
  const openNoteDialog = (studentId: string) => {
    setTempNoteStudentId(studentId);
    setTempNoteText(draftAttendance[studentId]?.note || '');
  };

  const saveTempNote = () => {
    if (tempNoteStudentId) {
      setDraftAttendance(prev => ({
        ...prev,
        [tempNoteStudentId]: {
          ...prev[tempNoteStudentId],
          note: tempNoteText
        }
      }));
    }
    setTempNoteStudentId(null);
    setTempNoteText('');
  };

  // Student CRUD
  const handleOpenAddStudent = () => {
    setEditingStudent(null);
    setStudentForm({
      name: '',
      rollNo: '',
      gender: 'male',
      parentName: '',
      parentEmail: '',
      parentPhone: '',
      note: ''
    });
    setIsStudentModalOpen(true);
  };

  const handleOpenEditStudent = (student: Student) => {
    setEditingStudent(student);
    setStudentForm({
      name: student.name,
      rollNo: student.rollNo,
      gender: student.gender,
      parentName: student.parentName,
      parentEmail: student.parentEmail,
      parentPhone: student.parentPhone,
      note: student.note || ''
    });
    setIsStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name || !studentForm.rollNo) {
      showNotification("Vui lòng điền đủ Họ tên và Mã học sinh", "error");
      return;
    }

    setActionLoading('student');
    try {
      const url = editingStudent ? `/api/students/${editingStudent.id}` : '/api/students';
      const method = editingStudent ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(studentForm)
      });

      if (res.ok) {
        showNotification(editingStudent ? "Cập nhật học sinh thành công!" : "Thêm mới học sinh thành công!", "success");
        setIsStudentModalOpen(false);
        const updatedStudents = await fetch('/api/students').then(r => r.json());
        setStudents(updatedStudents);
      } else {
        const err = await res.json();
        showNotification(err.error || "Lỗi xử lý học sinh.", "error");
      }
    } catch (err) {
      showNotification("Lỗi kết nối mạng.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa học sinh này (do chuyển trường, thôi học hoặc lý do khác)? Toàn bộ dữ liệu thông tin và lịch sử điểm danh liên quan của học sinh sẽ bị xóa bỏ hoàn toàn khỏi hệ thống!")) {
      return;
    }

    setActionLoading('delete_student');
    try {
      const res = await fetch(`/api/students/${studentId}`, { method: 'DELETE' });
      if (res.ok) {
        showNotification("Xóa học sinh thành công!", "success");
        setStudents(prev => prev.filter(s => s.id !== studentId));
        // Refresh attendance logs
        const updatedAttendance = await fetch('/api/attendance').then(r => r.json());
        setAttendance(updatedAttendance);
      } else {
        showNotification("Không thể xóa học sinh này.", "error");
      }
    } catch (err) {
      showNotification("Lỗi kết nối mạng.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  // --- Student File Import Logic ---

  // Generate and Download Template Files (CSV & JSON)
  const downloadTemplateCSV = () => {
    const csvContent = "\uFEFF" + [
      "Mã học sinh,Họ và Tên,Giới tính,Họ tên phụ huynh,Email phụ huynh,Số điện thoại,Ghi chú",
      "HS001,Nguyễn Văn A,Nam,Nguyễn Văn B,parent_a@gmail.com,0987654321,Học sinh khá",
      "HS002,Trần Thị B,Nữ,Trần Văn C,parent_b@gmail.com,0912345678,Học sinh tích cực",
      "HS003,Lê Hoàng Nam,Nam,Lê Hoàng D,parent_c@gmail.com,0909090909,Chuyển xe buýt đón"
    ].join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "mau_danh_sach_hoc_sinh.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification("Đã tải tệp mẫu CSV thành công!", "success");
  };

  const downloadTemplateJSON = () => {
    const jsonContent = [
      {
        rollNo: "HS001",
        name: "Nguyễn Văn A",
        gender: "male",
        parentName: "Nguyễn Văn B",
        parentEmail: "parent_a@gmail.com",
        parentPhone: "0987654321",
        note: "Học sinh khá"
      },
      {
        rollNo: "HS002",
        name: "Trần Thị B",
        gender: "female",
        parentName: "Trần Văn C",
        parentEmail: "parent_b@gmail.com",
        parentPhone: "0912345678",
        note: ""
      }
    ];

    const blob = new Blob([JSON.stringify(jsonContent, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "mau_danh_sach_hoc_sinh.json");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification("Đã tải tệp mẫu JSON thành công!", "success");
  };

  // Parse CSV function with smart header mapping
  const parseCSV = (text: string) => {
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);
    if (lines.length < 2) {
      throw new Error("Tệp CSV rỗng hoặc không có dữ liệu dòng.");
    }

    // Header line helper
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    
    // Find index of headers with smart Vietnamese and English keywords
    const getHeaderIdx = (keywords: string[]) => {
      return headers.findIndex(h => keywords.some(kw => h.includes(kw)));
    };

    const rollNoIdx = getHeaderIdx(["mã", "roll", "sbd", "id", "code"]);
    const nameIdx = getHeaderIdx(["tên", "name", "họ", "fullname"]);
    const genderIdx = getHeaderIdx(["giới", "gender", "sex", "nam/nữ"]);
    const parentNameIdx = getHeaderIdx(["phụ huynh", "parent", "cha", "mẹ", "bảo hộ"]);
    const parentEmailIdx = getHeaderIdx(["email", "thư", "mail"]);
    const parentPhoneIdx = getHeaderIdx(["thoại", "phone", "đt", "sđt", "liên hệ"]);
    const noteIdx = getHeaderIdx(["chú", "note", "mô tả"]);

    const results = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => {
        let val = c.trim();
        if (val.startsWith('"') && val.endsWith('"')) {
          val = val.substring(1, val.length - 1);
        }
        return val;
      });

      if (cols.length === 0 || (cols.length === 1 && cols[0] === '')) continue;

      // Extract values with fallback to indices
      const rollNo = rollNoIdx !== -1 ? cols[rollNoIdx] : cols[0];
      const name = nameIdx !== -1 ? cols[nameIdx] : cols[1];
      const rawGender = genderIdx !== -1 ? cols[genderIdx] : cols[2];
      const parentName = parentNameIdx !== -1 ? cols[parentNameIdx] : cols[3];
      const parentEmail = parentEmailIdx !== -1 ? cols[parentEmailIdx] : cols[4];
      const parentPhone = parentPhoneIdx !== -1 ? cols[parentPhoneIdx] : cols[5];
      const note = noteIdx !== -1 ? cols[noteIdx] : cols[6];

      if (!name || !rollNo) continue; // Skip incomplete lines

      // Clean gender
      let gender: 'male' | 'female' = 'male';
      if (rawGender) {
        const lowerG = rawGender.toLowerCase();
        if (lowerG === 'nữ' || lowerG === 'nu' || lowerG === 'female' || lowerG === 'f' || lowerG === 'n') {
          gender = 'female';
        }
      }

      results.push({
        rollNo: rollNo.trim(),
        name: name.trim(),
        gender,
        parentName: (parentName || "").trim(),
        parentEmail: (parentEmail || "").trim(),
        parentPhone: (parentPhone || "").trim(),
        note: (note || "").trim()
      });
    }

    return results;
  };

  const processFile = (file: File) => {
    setImportError('');
    setImportFileName(file.name);
    
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        if (!content) {
          throw new Error("Không thể đọc nội dung tệp tin.");
        }

        let parsedData: any[] = [];
        
        if (file.name.endsWith('.json')) {
          const json = JSON.parse(content);
          if (!Array.isArray(json)) {
            throw new Error("Định dạng JSON phải là một mảng danh sách học sinh.");
          }
          parsedData = json.map(item => ({
            rollNo: item.rollNo || item.roll_no || item.id || "",
            name: item.name || item.fullname || item.fullName || "",
            gender: (item.gender === 'female' || item.gender === 'nữ' || item.gender === 'Nữ') ? 'female' : 'male',
            parentName: item.parentName || item.parent_name || "",
            parentEmail: item.parentEmail || item.parent_email || "",
            parentPhone: item.parentPhone || item.parent_phone || "",
            note: item.note || ""
          }));
        } else if (file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
          parsedData = parseCSV(content);
        } else {
          throw new Error("Định dạng tệp không được hỗ trợ. Hãy tải lên file .csv hoặc .json");
        }

        // Validate minimal fields
        const validData = parsedData.filter(h => h.name && h.rollNo);
        if (validData.length === 0) {
          throw new Error("Không tìm thấy học sinh nào hợp lệ có đầy đủ Mã học sinh và Họ tên.");
        }

        setImportedStudents(validData);
        showNotification(`Đã phân tích tệp tin: Tìm thấy ${validData.length} học sinh sẵn sàng nhập!`, "success");
      } catch (err: any) {
        console.error("Parse file error:", err);
        setImportError(err.message || "Lỗi khi đọc file. Vui lòng kiểm tra lại định dạng tệp tin.");
        setImportedStudents([]);
      }
    };

    reader.readAsText(file);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleConfirmImport = async () => {
    if (importedStudents.length === 0) return;
    
    setActionLoading('bulk_import');
    try {
      const res = await fetch('/api/students/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: importedStudents })
      });

      if (res.ok) {
        const result = await res.json();
        showNotification(result.message, "success");
        
        // Reload students
        const updatedStudents = await fetch('/api/students').then(r => r.json());
        setStudents(updatedStudents);
        
        // Clean state
        setImportedStudents([]);
        setImportFileName('');
        setIsImportPanelOpen(false);
      } else {
        const err = await res.json();
        showNotification(err.error || "Nhập danh sách học sinh thất bại.", "error");
      }
    } catch (err) {
      showNotification("Lỗi kết nối mạng khi tải lên dữ liệu.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelImport = () => {
    setImportedStudents([]);
    setImportFileName('');
    setImportError('');
  };

  // Save Email Config list
  const handleSaveEmailConfig = async () => {
    setActionLoading('emails');
    try {
      const parseEmails = (input: string) => input.split(',').map(e => e.trim()).filter(e => e.includes('@'));
      const dailyEmails = parseEmails(emailInputs.daily);
      const weeklyEmails = parseEmails(emailInputs.weekly);
      const monthlyEmails = parseEmails(emailInputs.monthly);

      const res = await fetch('/api/emails/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dailyEmails, weeklyEmails, monthlyEmails })
      });

      if (res.ok) {
        showNotification("Đã cập nhật cấu hình email nhận báo cáo!", "success");
        setEmailConfig({ dailyEmails, weeklyEmails, monthlyEmails });
      } else {
        showNotification("Lỗi cập nhật email.", "error");
      }
    } catch (err) {
      showNotification("Lỗi kết nối mạng.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  // Trigger Send Report (Daily, Weekly, Monthly)
  const triggerSendReport = async (reportType: 'daily' | 'weekly' | 'monthly') => {
    setActionLoading(`send_${reportType}`);
    try {
      const res = await fetch('/api/emails/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportType, date: selectedDate })
      });

      if (res.ok) {
        const result = await res.json();
        showNotification(result.message, "success");
        // refresh log history list
        const updatedLogs = await fetch('/api/emails/logs').then(r => r.json());
        setReportLogs(updatedLogs);
      } else {
        const err = await res.json();
        showNotification(err.error || "Gửi báo cáo thất bại.", "error");
      }
    } catch (err) {
      showNotification("Đã có lỗi hệ thống hoặc thiếu quyền gửi thư.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  // Chat request with Gemini School Assistant
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMsgText = chatInput.trim();
    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: userMsgText,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMessage]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      // Formulate history format expected by express endpoint
      // { role: "user" | "model", parts: [{ text: string }] }
      const historyPayload = chatMessages.map(msg => ({
        role: msg.sender === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }]
      }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsgText,
          history: historyPayload
        })
      });

      if (res.ok) {
        const data = await res.json();
        const aiMessage: ChatMessage = {
          id: `ai_${Date.now()}`,
          sender: 'assistant',
          text: data.text,
          timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        };
        setChatMessages(prev => [...prev, aiMessage]);
      } else {
        const err = await res.json();
        showNotification(err.error || "Trợ lý AI gặp lỗi xử lý.", "error");
      }
    } catch (err) {
      showNotification("Lỗi truyền tin AI.", "error");
    } finally {
      setIsChatLoading(false);
    }
  };

  // Quick suggestions for teachers to chat
  const handleQuickChatPrompt = (promptText: string) => {
    setChatInput(promptText);
  };

  // Filter and search students for daily list
  const filteredStudents = useMemo(() => {
    return students.filter(student => {
      const matchSearch = student.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          student.rollNo.toLowerCase().includes(searchQuery.toLowerCase());
      const matchGender = filterGender === 'all' || student.gender === filterGender;
      return matchSearch && matchGender;
    });
  }, [students, searchQuery, filterGender]);

  // Statistics for selectedDate
  const dailyStats = useMemo(() => {
    const records = attendance.filter(a => a.date === selectedDate);
    const present = records.filter(a => a.status === 'present').length;
    const late = records.filter(a => a.status === 'late').length;
    const excused = records.filter(a => a.status === 'absent_excused').length;
    const unexcused = records.filter(a => a.status === 'absent_unexcused').length;
    const totalWithData = records.length;
    
    return {
      totalStudents: students.length,
      present,
      late,
      excused,
      unexcused,
      notChecked: Math.max(0, students.length - totalWithData)
    };
  }, [attendance, selectedDate, students]);

  // Find all warning students (absent >= 3 consecutive)
  const dangerStudents = useMemo(() => {
    return students.filter(s => (consecutiveAbsences[s.id] || 0) >= 3);
  }, [students, consecutiveAbsences]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col antialiased">
      
      {/* Toast Notification */}
      {notifying && (
        <div 
          id="toast-notification"
          className={`fixed top-4 right-4 z-50 flex items-center p-4 rounded-xl shadow-lg border transition-all duration-300 max-w-md animate-bounce ${
            notifying.type === 'success' 
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {notifying.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-500 mr-3 flex-shrink-0" />
          )}
          <span className="font-medium text-sm">{notifying.message}</span>
          <button onClick={() => setNotifying(null)} className="ml-4 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modern High-End Top Navigation Panel */}
      <header id="app-header" className="bg-slate-900 text-white shadow-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Logo Title area */}
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-emerald-500 rounded-xl text-slate-950 shadow-inner">
              <UserCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold tracking-wider uppercase text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded-md border border-emerald-900/60">
                  Lớp Quản Nhiệm
                </span>
                <span className="text-[10px] text-slate-400 font-mono">v1.2.0</span>
              </div>
              <h1 className="text-xl font-bold font-display tracking-tight text-white mt-0.5">
                Sổ Điểm Danh Học Sinh Thông Minh
              </h1>
            </div>
          </div>

          {/* Quick Date Control */}
          <div className="flex items-center space-x-3 bg-slate-800/80 px-3.5 py-1.5 rounded-xl border border-slate-700/60 shadow-sm w-full md:w-auto justify-between md:justify-start">
            <div className="flex items-center space-x-2 text-slate-300">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-medium">Chọn ngày điểm danh:</span>
            </div>
            <input 
              type="date" 
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-950 text-emerald-300 text-sm font-semibold focus:outline-none border border-slate-700/80 rounded-lg px-2 py-1 cursor-pointer font-mono shadow-inner"
            />
          </div>

        </div>
      </header>

      {/* Main Container Layout */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        
        {/* Dynamic Critical Banner Alerts for absent students */}
        {dangerStudents.length > 0 && (
          <div id="danger-alert-banner" className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm animate-pulse-subtle">
            <div className="flex items-start space-x-3.5">
              <div className="p-2 bg-rose-500 text-white rounded-xl shadow-md">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-rose-900 text-sm">
                  ⚠️ Cảnh báo khẩn cấp: Có {dangerStudents.length} học sinh vắng quá 3 buổi liên tiếp!
                </h3>
                <p className="text-xs text-rose-700 mt-0.5">
                  Các học sinh sau đây đang nghỉ học dài ngày liên tục: <span className="font-semibold">
                    {dangerStudents.map(s => `${s.name} (${consecutiveAbsences[s.id]} buổi)`).join(', ')}
                  </span>. Hãy liên hệ phụ huynh hoặc gửi báo cáo khẩn cấp ngay.
                </p>
              </div>
            </div>
            <button 
              onClick={() => setActiveTab('reports')}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all flex items-center gap-1 flex-shrink-0"
            >
              <MailWarning className="w-3.5 h-3.5" /> Gửi báo cáo khẩn cấp
            </button>
          </div>
        )}

        {/* Navigation Tabs - Professional Segmented Controls */}
        <div className="flex overflow-x-auto bg-slate-200/60 p-1.5 rounded-2xl border border-slate-300/40 gap-1 scrollbar-none">
          <button
            onClick={() => setActiveTab('attendance')}
            className={`flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all flex-1 whitespace-nowrap ${
              activeTab === 'attendance'
                ? 'bg-white text-slate-900 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Điểm Danh Hàng Ngày</span>
          </button>
          <button
            onClick={() => setActiveTab('students')}
            className={`flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all flex-1 whitespace-nowrap ${
              activeTab === 'students'
                ? 'bg-white text-slate-900 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Học Sinh ({students.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all flex-1 whitespace-nowrap ${
              activeTab === 'reports'
                ? 'bg-white text-slate-900 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
            }`}
          >
            <Mail className="w-4 h-4" />
            <span>Báo Cáo & Gửi Email</span>
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all flex-1 whitespace-nowrap ${
              activeTab === 'chat'
                ? 'bg-white text-slate-900 shadow-sm font-semibold border-emerald-200 border'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <span className="text-emerald-700 font-semibold">Trợ Lý Quản Nhiệm AI</span>
          </button>
        </div>

        {/* ----------------- TAB 1: DAILY ATTENDANCE MARKING ----------------- */}
        {activeTab === 'attendance' && (
          <div className="space-y-6 animate-fadeIn">
            
            {/* Real-time stats widgets */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <span className="text-xs text-slate-500 font-medium">Sĩ số lớp</span>
                <div className="flex items-baseline justify-between mt-2">
                  <span className="text-2xl font-bold font-display text-slate-900">{dailyStats.totalStudents}</span>
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono">học sinh</span>
                </div>
              </div>

              <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100 shadow-sm flex flex-col justify-between">
                <span className="text-xs text-emerald-700 font-medium">Có mặt</span>
                <div className="flex items-baseline justify-between mt-2">
                  <span className="text-2xl font-bold font-display text-emerald-600">{dailyStats.present}</span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-mono">
                    {students.length > 0 ? Math.round((dailyStats.present / students.length) * 100) : 0}%
                  </span>
                </div>
              </div>

              <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-100 shadow-sm flex flex-col justify-between">
                <span className="text-xs text-amber-700 font-medium">Đi muộn</span>
                <div className="flex items-baseline justify-between mt-2">
                  <span className="text-2xl font-bold font-display text-amber-600">{dailyStats.late}</span>
                  <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-mono">lượt</span>
                </div>
              </div>

              <div className="bg-sky-50/50 p-4 rounded-2xl border border-sky-100 shadow-sm flex flex-col justify-between">
                <span className="text-xs text-sky-700 font-medium">Vắng có phép</span>
                <div className="flex items-baseline justify-between mt-2">
                  <span className="text-2xl font-bold font-display text-sky-600">{dailyStats.excused}</span>
                  <span className="text-[10px] bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded font-mono">phép</span>
                </div>
              </div>

              <div className="bg-rose-50/50 p-4 rounded-2xl border border-rose-100 shadow-sm flex flex-col justify-between">
                <span className="text-xs text-rose-700 font-medium">Vắng không phép</span>
                <div className="flex items-baseline justify-between mt-2">
                  <span className="text-2xl font-bold font-display text-rose-600">{dailyStats.unexcused}</span>
                  <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-mono">trốn</span>
                </div>
              </div>

              <div className="bg-slate-100 p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <span className="text-xs text-slate-600 font-medium">Chưa điểm danh</span>
                <div className="flex items-baseline justify-between mt-2">
                  <span className={`text-2xl font-bold font-display ${dailyStats.notChecked > 0 ? 'text-amber-500 animate-pulse' : 'text-slate-400'}`}>
                    {dailyStats.notChecked}
                  </span>
                  <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-mono">còn lại</span>
                </div>
              </div>

            </div>

            {/* Attendance Controller & Quick Filter Toolbar */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row gap-4 items-center justify-between">
              
              {/* Search & filter */}
              <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto flex-grow max-w-2xl">
                <div className="relative flex-grow">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Tìm theo tên học sinh, Mã HS/SBD..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 pr-4 py-2 w-full text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50/50"
                  />
                </div>
                
                <select
                  value={filterGender}
                  onChange={(e) => setFilterGender(e.target.value)}
                  className="px-3 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50/50"
                >
                  <option value="all">Tất cả giới tính</option>
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                </select>
              </div>

              {/* Utility buttons */}
              <div className="flex flex-wrap gap-2.5 w-full lg:w-auto justify-end">
                <button
                  onClick={markAllPresent}
                  className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" /> Đánh dấu Có mặt tất cả sĩ số
                </button>
                <button
                  onClick={saveAttendance}
                  disabled={actionLoading === 'saving'}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  {actionLoading === 'saving' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Lưu điểm danh ngày {selectedDate}
                </button>
              </div>

            </div>

            {/* Students Attendance grid */}
            {filteredStudents.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm">
                <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-base font-semibold text-slate-700">Không tìm thấy học sinh nào</h3>
                <p className="text-xs text-slate-500 mt-1">Vui lòng kiểm tra lại từ khóa tìm kiếm hoặc thêm học sinh mới.</p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 font-semibold text-xs border-bottom border-slate-200 font-mono">
                        <th className="py-3 px-4">Mã số HS</th>
                        <th className="py-3 px-4">Họ và Tên</th>
                        <th className="py-3 px-4 hidden sm:table-cell">Giới tính</th>
                        <th className="py-3 px-4 text-center">Trạng thái điểm danh ngày {selectedDate}</th>
                        <th className="py-3 px-4 text-right">Ghi chú / Cảnh báo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.map((student) => {
                        const currentRecord = draftAttendance[student.id] || { status: 'present', note: '' };
                        const warningCount = consecutiveAbsences[student.id] || 0;
                        const isWarning = warningCount >= 3;

                        return (
                          <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                            
                            {/* Roll number */}
                            <td className="py-3.5 px-4">
                              <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md border border-slate-200">
                                {student.rollNo}
                              </span>
                            </td>

                            {/* Student info */}
                            <td className="py-3.5 px-4">
                              <div>
                                <span className="font-semibold text-slate-800 text-sm block">{student.name}</span>
                                <span className="text-[11px] text-slate-500 sm:hidden block mt-0.5">
                                  {student.gender === 'male' ? 'Nam' : 'Nữ'}
                                </span>
                              </div>
                            </td>

                            {/* Gender */}
                            <td className="py-3.5 px-4 hidden sm:table-cell">
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                student.gender === 'male' ? 'bg-indigo-50 text-indigo-700' : 'bg-pink-50 text-pink-700'
                              }`}>
                                {student.gender === 'male' ? 'Nam' : 'Nữ'}
                              </span>
                            </td>

                            {/* Toggle quick check */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center justify-center gap-1.5 max-w-md mx-auto bg-slate-100/80 p-1 rounded-xl border border-slate-200">
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, 'present')}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex-1 text-center ${
                                    currentRecord.status === 'present'
                                      ? 'bg-emerald-600 text-white shadow-sm'
                                      : 'text-slate-600 hover:text-slate-800 hover:bg-white/40'
                                  }`}
                                >
                                  Có mặt
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, 'late')}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex-1 text-center ${
                                    currentRecord.status === 'late'
                                      ? 'bg-amber-500 text-white shadow-sm'
                                      : 'text-slate-600 hover:text-slate-800 hover:bg-white/40'
                                  }`}
                                >
                                  Muộn
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, 'absent_excused')}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex-1 text-center ${
                                    currentRecord.status === 'absent_excused'
                                      ? 'bg-sky-500 text-white shadow-sm'
                                      : 'text-slate-600 hover:text-slate-800 hover:bg-white/40'
                                  }`}
                                >
                                  Phép
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, 'absent_unexcused')}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex-1 text-center ${
                                    currentRecord.status === 'absent_unexcused'
                                      ? 'bg-rose-500 text-white shadow-sm'
                                      : 'text-slate-600 hover:text-slate-800 hover:bg-white/40'
                                  }`}
                                >
                                  Không
                                </button>
                              </div>
                            </td>

                            {/* Note & warnings */}
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end space-x-2">
                                
                                {isWarning && (
                                  <span className="flex items-center space-x-1 bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold px-2 py-1 rounded-lg animate-pulse">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    <span>Vắng {warningCount} buổi liên tiếp!</span>
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openNoteDialog(student.id)}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1 transition-all ${
                                    currentRecord.note
                                      ? 'bg-slate-100 border-slate-300 text-slate-800 font-semibold'
                                      : 'border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50'
                                  }`}
                                  title={currentRecord.note || "Thêm ghi chú"}
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span className="max-w-[120px] truncate">
                                    {currentRecord.note ? currentRecord.note : 'Thêm lý do'}
                                  </span>
                                </button>

                              </div>
                            </td>

                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Quick Helper Tips Panel */}
            <div className="bg-emerald-50/40 border border-emerald-100 rounded-2xl p-4 flex items-start space-x-3 text-xs text-emerald-800">
              <Info className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
              <div>
                <span className="font-semibold block">Mách nhỏ giáo viên:</span>
                <p className="mt-0.5 leading-relaxed text-emerald-700">
                  Dữ liệu được lưu trữ tự động trên đám mây. Bạn có thể sang tab <span className="font-semibold">Báo Cáo & Gửi Email</span> để cấu hình tự động soạn thư bằng Trí Tuệ Nhân Tạo Gemini gửi ngay kết quả này đến phụ huynh và ban giám hiệu chỉ trong 1 cú click chuột!
                </p>
              </div>
            </div>

          </div>
        )}

        {/* ----------------- TAB 2: STUDENT MANAGEMENT DATABASE ----------------- */}
        {activeTab === 'students' && (
          <div className="space-y-6 animate-fadeIn">
            
            {/* Header of management tab */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 font-display">Danh Sách Sĩ Số Lớp Quản Nhiệm</h2>
                <p className="text-xs text-slate-500 mt-0.5">Thêm, sửa đổi hoặc xóa thông tin học sinh trong phòng và thông tin liên lạc phụ huynh để đồng bộ.</p>
              </div>
              <div className="flex flex-wrap gap-2.5 w-full md:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsImportPanelOpen(!isImportPanelOpen);
                    handleCancelImport();
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
                    isImportPanelOpen 
                      ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' 
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <Download className="w-4 h-4" /> 
                  <span>{isImportPanelOpen ? 'Đóng bảng nhập file' : 'Nhập học sinh từ file'}</span>
                </button>
                <button
                  onClick={handleOpenAddStudent}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Thêm học sinh mới
                </button>
              </div>
            </div>

            {/* COLLAPSIBLE IMPORT FILE PANEL */}
            {isImportPanelOpen && (
              <div id="import-file-panel" className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-md space-y-6 animate-fadeIn">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Tải lên danh sách học sinh hàng loạt</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Hệ thống hỗ trợ tự động phân tích định dạng tệp <strong>CSV (phân cách bằng dấu phẩy)</strong> hoặc <strong>JSON</strong>.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={downloadTemplateCSV}
                      className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-500" /> Tải tệp mẫu CSV
                    </button>
                    <button
                      type="button"
                      onClick={downloadTemplateJSON}
                      className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-500" /> Tải tệp mẫu JSON
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Side: File drag & drop area */}
                  <div className="lg:col-span-5 space-y-4">
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleFileDrop}
                      className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all flex flex-col items-center justify-center min-h-[180px] cursor-pointer ${
                        isDragging 
                          ? 'border-emerald-500 bg-emerald-50/40 scale-98 shadow-inner' 
                          : 'border-slate-300 hover:border-slate-400 bg-slate-50/50 hover:bg-slate-50'
                      }`}
                      onClick={() => document.getElementById('file-import-input')?.click()}
                    >
                      <input
                        id="file-import-input"
                        type="file"
                        accept=".csv,.json,.txt"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                      <div className="p-3 bg-white rounded-full border border-slate-100 shadow-sm mb-3">
                        <Download className="w-6 h-6 text-slate-400" />
                      </div>
                      <p className="text-sm font-semibold text-slate-700">Kéo thả tệp tin hoặc Click để chọn</p>
                      <p className="text-[11px] text-slate-400 mt-1">Hỗ trợ .CSV, .JSON hoặc .TXT</p>

                      {importFileName && (
                        <div className="mt-3.5 px-3 py-1 bg-emerald-50 text-emerald-800 text-xs font-semibold rounded-full inline-flex items-center gap-1.5 border border-emerald-200 max-w-full">
                          <Check className="w-3.5 h-3.5" /> <span className="truncate">{importFileName}</span>
                        </div>
                      )}
                    </div>

                    {importError && (
                      <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                        <span>{importError}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Side: Parsing Preview status */}
                  <div className="lg:col-span-7 flex flex-col justify-between border border-slate-200/80 rounded-2xl p-4 bg-slate-50/50">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider font-mono">Xem trước danh sách</span>
                        <span className="text-xs font-semibold text-slate-500">
                          {importedStudents.length > 0 ? `Đã đọc ${importedStudents.length} dòng` : 'Chờ tải tệp...'}
                        </span>
                      </div>

                      {importedStudents.length === 0 ? (
                        <div className="py-10 text-center text-slate-400 text-xs italic">
                          Chưa có dữ liệu. Vui lòng tải lên hoặc kéo thả tệp mẫu CSV/JSON ở khung bên trái.
                        </div>
                      ) : (
                        <div className="max-h-[220px] overflow-y-auto border border-slate-200 rounded-xl bg-white shadow-inner divide-y divide-slate-100">
                          {importedStudents.map((std, index) => (
                            <div key={index} className="p-2.5 flex items-center justify-between text-xs hover:bg-slate-50">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 border border-slate-200 font-bold">
                                  {std.rollNo}
                                </span>
                                <span className="font-semibold text-slate-800 truncate">{std.name}</span>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                                  std.gender === 'female' ? 'bg-pink-50 text-pink-700' : 'bg-indigo-50 text-indigo-700'
                                }`}>
                                  {std.gender === 'female' ? 'Nữ' : 'Nam'}
                                </span>
                                {std.parentPhone && (
                                  <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">{std.parentPhone}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/60 mt-4">
                      <button
                        type="button"
                        onClick={handleCancelImport}
                        disabled={importedStudents.length === 0}
                        className="px-4 py-2 border border-slate-200 bg-white hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 text-slate-700 text-xs font-semibold rounded-xl transition-all cursor-pointer"
                      >
                        Xóa dữ liệu đọc
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmImport}
                        disabled={importedStudents.length === 0 || actionLoading === 'bulk_import'}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        {actionLoading === 'bulk_import' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Nhập {importedStudents.length} học sinh vào lớp
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Student Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-semibold text-xs border-bottom border-slate-200 font-mono">
                      <th className="py-3 px-4">Mã số HS</th>
                      <th className="py-3 px-4">Họ và Tên</th>
                      <th className="py-3 px-4">Giới tính</th>
                      <th className="py-3 px-4">Phụ huynh bảo hộ</th>
                      <th className="py-3 px-4">Số điện thoại</th>
                      <th className="py-3 px-4">Email liên lạc</th>
                      <th className="py-3 px-4 text-center">Ghi chú</th>
                      <th className="py-3 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((student) => (
                      <tr key={student.id} className="hover:bg-slate-50/40 transition-colors">
                        
                        {/* Roll number */}
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded-md border border-slate-200">
                            {student.rollNo}
                          </span>
                        </td>

                        {/* Student Name */}
                        <td className="py-3.5 px-4 font-semibold text-slate-800 text-sm">
                          {student.name}
                        </td>

                        {/* Gender */}
                        <td className="py-3.5 px-4">
                          <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                            student.gender === 'male' ? 'bg-indigo-50 text-indigo-700' : 'bg-pink-50 text-pink-700'
                          }`}>
                            {student.gender === 'male' ? 'Nam' : 'Nữ'}
                          </span>
                        </td>

                        {/* Parent Name */}
                        <td className="py-3.5 px-4 text-slate-700 text-xs font-medium">
                          {student.parentName || <span className="text-slate-300 italic">Chưa nhập</span>}
                        </td>

                        {/* Parent Phone */}
                        <td className="py-3.5 px-4 text-slate-600 text-xs font-mono">
                          {student.parentPhone || <span className="text-slate-300 italic">Chưa nhập</span>}
                        </td>

                        {/* Parent Email */}
                        <td className="py-3.5 px-4 text-slate-600 text-xs">
                          {student.parentEmail || <span className="text-slate-300 italic">Chưa nhập</span>}
                        </td>

                        {/* Custom notes */}
                        <td className="py-3.5 px-4 text-xs text-slate-500 max-w-[150px] truncate text-center">
                          {student.note || <span className="text-slate-200">-</span>}
                        </td>

                        {/* Operations */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleOpenEditStudent(student)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 hover:border-slate-300 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-xs"
                              title="Sửa thông tin học sinh"
                            >
                              <Edit className="w-3.5 h-3.5 text-slate-500" />
                              <span>Sửa</span>
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(student.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-rose-200 hover:border-rose-300 text-rose-700 bg-rose-50/50 hover:bg-rose-50 text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-xs"
                              title="Xóa học sinh khi chuyển trường / thôi học"
                            >
                              <UserX className="w-3.5 h-3.5 text-rose-500" />
                              <span>Chuyển trường (Xóa)</span>
                            </button>
                          </div>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ----------------- TAB 3: REPORTS & EMAIL CONFIG / LOGS ----------------- */}
        {activeTab === 'reports' && (
          <div className="space-y-6 animate-fadeIn">
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Trigger reports section */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* Visual Report Sender */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 font-display">Lập & Tự Động Gửi Báo Cáo Chuyên Cần</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Báo cáo chứa thông tin thống kê sĩ số chi tiết, học sinh vắng, và đặc biệt tự động phân tích cảnh báo vắng quá 3 buổi học bằng AI.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    
                    {/* Daily trigger */}
                    <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 flex flex-col justify-between hover:border-slate-300 transition-all">
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">Báo cáo hàng ngày</span>
                        <h3 className="text-sm font-bold text-slate-800 mt-1">Gửi Báo Cáo Ngày</h3>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">Gửi kết quả điểm danh ngày {selectedDate} tới người quản lý.</p>
                      </div>
                      <div className="mt-4">
                        <div className="text-[11px] text-slate-500 mb-2 truncate">
                          Đến: {emailConfig.dailyEmails.length > 0 ? `${emailConfig.dailyEmails.length} địa chỉ` : 'Chưa thiết lập'}
                        </div>
                        <button
                          onClick={() => triggerSendReport('daily')}
                          disabled={actionLoading === 'send_daily'}
                          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-1 cursor-pointer"
                        >
                          {actionLoading === 'send_daily' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          Gửi báo cáo Ngày
                        </button>
                      </div>
                    </div>

                    {/* Weekly trigger */}
                    <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 flex flex-col justify-between hover:border-slate-300 transition-all">
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">Tổng kết hàng tuần</span>
                        <h3 className="text-sm font-bold text-slate-800 mt-1">Gửi Báo Cáo Tuần</h3>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">Tổng hợp chuyên cần tuần này và các ca học sinh vắng liên tiếp.</p>
                      </div>
                      <div className="mt-4">
                        <div className="text-[11px] text-slate-500 mb-2 truncate">
                          Đến: {emailConfig.weeklyEmails.length > 0 ? `${emailConfig.weeklyEmails.length} địa chỉ` : 'Chưa thiết lập'}
                        </div>
                        <button
                          onClick={() => triggerSendReport('weekly')}
                          disabled={actionLoading === 'send_weekly'}
                          className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-semibold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-1 cursor-pointer"
                        >
                          {actionLoading === 'send_weekly' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          Gửi báo cáo Tuần
                        </button>
                      </div>
                    </div>

                    {/* Monthly trigger */}
                    <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 flex flex-col justify-between hover:border-slate-300 transition-all">
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">Thống kê hàng tháng</span>
                        <h3 className="text-sm font-bold text-slate-800 mt-1">Gửi Báo Cáo Tháng</h3>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">Xuất báo cáo chi tiết biểu mẫu gửi Sở/Nhà trường lưu trữ.</p>
                      </div>
                      <div className="mt-4">
                        <div className="text-[11px] text-slate-500 mb-2 truncate">
                          Đến: {emailConfig.monthlyEmails.length > 0 ? `${emailConfig.monthlyEmails.length} địa chỉ` : 'Chưa thiết lập'}
                        </div>
                        <button
                          onClick={() => triggerSendReport('monthly')}
                          disabled={actionLoading === 'send_monthly'}
                          className="w-full py-2 bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white font-semibold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-1 cursor-pointer"
                        >
                          {actionLoading === 'send_monthly' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          Gửi báo cáo Tháng
                        </button>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Email Sent Dispatch History Logs */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 font-display">Lịch Sử Gửi Báo Cáo Email</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Danh sách báo cáo HTML đã gửi đi và trạng thái phản hồi từ hệ thống.</p>
                  </div>

                  {reportLogs.length === 0 ? (
                    <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-slate-400 text-xs">
                      <History className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      Chưa có lịch sử gửi báo cáo nào được ghi nhận.
                    </div>
                  ) : (
                    <div className="space-y-3.5 max-h-[400px] overflow-y-auto pr-1">
                      {reportLogs.slice().reverse().map((log) => (
                        <div key={log.id} className="border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-all">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full font-mono ${
                                log.reportType === 'daily' ? 'bg-emerald-50 text-emerald-700' : log.reportType === 'weekly' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-700'
                              }`}>
                                {log.reportType === 'daily' ? 'Hàng ngày' : log.reportType === 'weekly' ? 'Hàng tuần' : 'Hàng tháng'}
                              </span>
                              <span className="text-xs font-semibold text-slate-800">{log.subject}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              <span className="font-medium">Người nhận:</span> {log.recipients.join(', ')}
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 font-mono">
                              <Clock className="w-3.5 h-3.5" />
                              {new Date(log.sentAt).toLocaleString('vi-VN')}
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                              Thành công
                            </span>
                            <button
                              onClick={() => setPreviewLog(log)}
                              className="px-3 py-1.5 text-xs text-slate-600 border border-slate-200 bg-white hover:bg-slate-50 font-medium rounded-lg transition-all"
                            >
                              Xem nội dung
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

              {/* Email config list inputs */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 h-fit">
                
                <div className="flex items-center space-x-2 text-slate-900 border-b border-slate-100 pb-3">
                  <Settings className="w-5 h-5 text-slate-500" />
                  <h2 className="text-sm font-bold font-display">Cài Đặt Email Người Nhận</h2>
                </div>

                <div className="space-y-4">
                  
                  {/* Daily configuration */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span>Báo cáo Ngày (Daily Report)</span>
                      <span className="text-[10px] text-slate-400 font-normal">Ngăn cách bởi dấu phẩy</span>
                    </label>
                    <textarea
                      rows={2}
                      value={emailInputs.daily}
                      onChange={(e) => setEmailInputs(prev => ({ ...prev, daily: e.target.value }))}
                      placeholder="hieutruong@truonghoc.edu.vn, giamsat@school.com"
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50/50"
                    />
                  </div>

                  {/* Weekly configuration */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span>Báo cáo Tuần (Weekly Report)</span>
                      <span className="text-[10px] text-slate-400 font-normal">Ngăn cách bởi dấu phẩy</span>
                    </label>
                    <textarea
                      rows={2}
                      value={emailInputs.weekly}
                      onChange={(e) => setEmailInputs(prev => ({ ...prev, weekly: e.target.value }))}
                      placeholder="giamhieu@truonghoc.edu.vn, vanphong@school.com"
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
                    />
                  </div>

                  {/* Monthly configuration */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span>Báo cáo Tháng (Monthly Report)</span>
                      <span className="text-[10px] text-slate-400 font-normal">Ngăn cách bởi dấu phẩy</span>
                    </label>
                    <textarea
                      rows={2}
                      value={emailInputs.monthly}
                      onChange={(e) => setEmailInputs(prev => ({ ...prev, monthly: e.target.value }))}
                      placeholder="phongdaotao@truonghoc.edu.vn, so_gd@tiengiang.gov.vn"
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-700 bg-slate-50/50"
                    />
                  </div>

                  <button
                    onClick={handleSaveEmailConfig}
                    disabled={actionLoading === 'emails'}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold rounded-xl text-xs shadow-md transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {actionLoading === 'emails' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    Lưu danh sách email nhận báo cáo
                  </button>

                </div>

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-[11px] text-slate-500 leading-relaxed">
                  💡 Các email trên sẽ nhận được tệp thư điện tử HTML có biểu đồ điểm danh tuyệt đẹp được biên soạn riêng biệt cho từng báo cáo định kỳ.
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ----------------- TAB 4: GEMINI AI SCHOOL ASSISTANT ----------------- */}
        {activeTab === 'chat' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[600px] animate-fadeIn">
            
            {/* Sidebar quick insights */}
            <div className="lg:col-span-1 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-500" />
                  Gợi Ý Hỏi Trợ Lý AI
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">Bấm một gợi ý bất kì dưới đây để yêu cầu Gemini trợ giúp nhanh chóng:</p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => handleQuickChatPrompt("Những ai đang bị cảnh báo vắng học liên tiếp từ 3 buổi trở lên và đề xuất hành động cụ thể?")}
                  className="p-2.5 text-left border border-slate-100 hover:border-emerald-300 bg-slate-50/50 hover:bg-emerald-50 rounded-xl text-[11px] font-medium text-slate-700 hover:text-emerald-800 transition-all text-ellipsis overflow-hidden"
                >
                  🔍 Tìm học sinh vắng 3+ buổi và hướng xử lý
                </button>
                
                <button
                  onClick={() => handleQuickChatPrompt("Soạn một bức thư mẫu ấm áp gửi phụ huynh của học sinh bị vắng nhiều để khuyến khích hợp tác.")}
                  className="p-2.5 text-left border border-slate-100 hover:border-emerald-300 bg-slate-50/50 hover:bg-emerald-50 rounded-xl text-[11px] font-medium text-slate-700 hover:text-emerald-800 transition-all text-ellipsis overflow-hidden"
                >
                  ✍️ Soạn thư gửi phụ huynh học sinh vắng học
                </button>

                <button
                  onClick={() => handleQuickChatPrompt("Tư vấn biện pháp giảm tình trạng đi muộn vào sáng thứ Hai cho cả lớp.")}
                  className="p-2.5 text-left border border-slate-100 hover:border-emerald-300 bg-slate-50/50 hover:bg-emerald-50 rounded-xl text-[11px] font-medium text-slate-700 hover:text-emerald-800 transition-all text-ellipsis overflow-hidden"
                >
                  💡 Mẹo hay khắc phục đi muộn đầu tuần
                </button>

                <button
                  onClick={() => handleQuickChatPrompt("Phân tích dữ liệu học sinh lớp hiện tại và đề xuất giáo án quản nhiệm hiệu quả.")}
                  className="p-2.5 text-left border border-slate-100 hover:border-emerald-300 bg-slate-50/50 hover:bg-emerald-50 rounded-xl text-[11px] font-medium text-slate-700 hover:text-emerald-800 transition-all text-ellipsis overflow-hidden"
                >
                  📊 Phân tích đặc điểm sĩ số và đề xuất riêng
                </button>
              </div>

              <div className="mt-auto pt-4 border-t border-slate-100 text-[10px] text-slate-400 text-center font-mono">
                Powered by Gemini 3.5 Flash
              </div>
            </div>

            {/* Core chat space */}
            <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden h-full">
              
              {/* Chat head */}
              <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center space-x-2.5">
                  <div className="p-1.5 bg-emerald-500 rounded-lg text-slate-950">
                    <Sparkles className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">Trợ Lý Quản Nhiệm Học Đường</h3>
                    <span className="text-[10px] text-emerald-400">Trực tuyến • Sẵn sàng hỗ trợ sư phạm</span>
                  </div>
                </div>
                <button 
                  onClick={() => setChatMessages([
                    {
                      id: `init_${Date.now()}`,
                      sender: 'assistant',
                      text: 'Tôi đã sẵn sàng nhận câu hỏi mới của thầy cô rồi nhé!',
                      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                    }
                  ])}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1 font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Xóa chat cũ
                </button>
              </div>

              {/* Chat Messages thread */}
              <div className="flex-grow overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/50">
                {chatMessages.map((msg) => (
                  <div 
                    key={msg.id} 
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[85%] rounded-2xl p-4 shadow-sm text-sm ${
                      msg.sender === 'user'
                        ? 'bg-emerald-600 text-white rounded-br-none'
                        : 'bg-white text-slate-800 rounded-bl-none border border-slate-200'
                    }`}>
                      
                      {/* Formatted body text (handles simple newlines) */}
                      <p className="whitespace-pre-line leading-relaxed text-xs sm:text-sm">
                        {msg.text}
                      </p>

                      <span className={`text-[9px] block mt-1.5 font-mono ${
                        msg.sender === 'user' ? 'text-emerald-100 text-right' : 'text-slate-400'
                      }`}>
                        {msg.timestamp}
                      </span>
                    </div>
                  </div>
                ))}

                {isChatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white text-slate-800 rounded-2xl rounded-bl-none border border-slate-200 p-4 shadow-sm flex items-center space-x-2">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                      <span className="text-xs text-slate-500">Gemini đang biên soạn tư vấn...</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Message Input box */}
              <form onSubmit={handleSendChatMessage} className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Hỏi về học sinh vắng, nhờ soạn thư, đề xuất biện pháp..."
                  className="flex-grow text-sm py-2.5 px-4 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50/50"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || isChatLoading}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl shadow-md font-semibold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi</span>
                </button>
              </form>

            </div>

          </div>
        )}

      </main>

      {/* ----------------- MODAL: STUDENT ADD/EDIT FORM ----------------- */}
      {isStudentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 animate-scaleUp">
            
            {/* Modal header */}
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base font-display">
                {editingStudent ? `Cập nhật học sinh: ${editingStudent.name}` : 'Thêm Học Sinh Mới'}
              </h3>
              <button onClick={() => setIsStudentModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal form */}
            <form onSubmit={handleSaveStudent} className="p-6 space-y-4">
              
              <div className="grid grid-cols-2 gap-4">
                
                {/* Roll no */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Mã học sinh / SBD *</label>
                  <input
                    type="text"
                    required
                    placeholder="HS001, v.v."
                    value={studentForm.rollNo}
                    onChange={(e) => setStudentForm(prev => ({ ...prev, rollNo: e.target.value }))}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Gender */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Giới tính</label>
                  <select
                    value={studentForm.gender}
                    onChange={(e) => setStudentForm(prev => ({ ...prev, gender: e.target.value as 'male' | 'female' }))}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="male">Nam</option>
                    <option value="female">Nữ</option>
                  </select>
                </div>

              </div>

              {/* Fullname */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Họ và Tên học sinh *</label>
                <input
                  type="text"
                  required
                  placeholder="Nhập họ và tên đầy đủ"
                  value={studentForm.name}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Parent details */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Thông tin phụ huynh liên lạc khẩn cấp</span>
                
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Tên phụ huynh / người giám hộ</label>
                  <input
                    type="text"
                    placeholder="Nguyễn Văn Hùng, v.v."
                    value={studentForm.parentName}
                    onChange={(e) => setStudentForm(prev => ({ ...prev, parentName: e.target.value }))}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Số điện thoại liên hệ</label>
                    <input
                      type="tel"
                      placeholder="0912xxxxxx"
                      value={studentForm.parentPhone}
                      onChange={(e) => setStudentForm(prev => ({ ...prev, parentPhone: e.target.value }))}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Email nhận kết quả</label>
                    <input
                      type="email"
                      placeholder="parent@gmail.com"
                      value={studentForm.parentEmail}
                      onChange={(e) => setStudentForm(prev => ({ ...prev, parentEmail: e.target.value }))}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                </div>

              </div>

              {/* Special Note */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Đặc điểm / Ghi chú đặc biệt học sinh</label>
                <textarea
                  rows={2}
                  placeholder="Lớp trưởng, sức khỏe yếu cần chăm sóc, hay đi muộn, v.v."
                  value={studentForm.note}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Form buttons */}
              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsStudentModalOpen(false)}
                  className="px-4 py-2 text-xs border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl transition-all font-semibold"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={actionLoading === 'student'}
                  className="px-5 py-2 text-xs bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white rounded-xl shadow-md transition-all font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {actionLoading === 'student' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Lưu học sinh
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ----------------- DIALOG: QUICK ATTENDANCE NOTE ----------------- */}
      {tempNoteStudentId !== null && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full overflow-hidden shadow-xl border border-slate-200 animate-scaleUp p-5 space-y-4">
            
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">Thêm lý do vắng / đi muộn</h3>
              <button onClick={() => setTempNoteStudentId(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-slate-500">
              Ghi chú nhanh lý do vắng học của học sinh (ví dụ: hỏng xe đạp, ốm sốt có giấy khám, đi trễ lý do cá nhân, v.v.) để đưa vào báo cáo tổng hợp.
            </p>

            <textarea
              rows={3}
              value={tempNoteText}
              onChange={(e) => setTempNoteText(e.target.value)}
              placeholder="Nhập lý do chi tiết..."
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setTempNoteStudentId(null)}
                className="px-3 py-1.5 text-xs text-slate-600 border border-slate-200 bg-white rounded-lg hover:bg-slate-50 transition-all font-semibold"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={saveTempNote}
                className="px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white rounded-lg shadow-sm transition-all font-semibold"
              >
                Xác nhận
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ----------------- DIALOG: EMAIL PREVIEW ----------------- */}
      {previewLog !== null && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-2xl w-full h-[90vh] overflow-hidden shadow-2xl border border-slate-200 flex flex-col animate-scaleUp">
            
            {/* Preview head */}
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="font-bold text-sm font-display">Chi Tiết Bản Thư Báo Cáo Chuyên Cần</h3>
                <span className="text-[10px] text-slate-400">Gửi lúc: {new Date(previewLog.sentAt).toLocaleString('vi-VN')}</span>
              </div>
              <button onClick={() => setPreviewLog(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Recipients summary */}
            <div className="bg-slate-100 p-4 border-b border-slate-200 text-xs text-slate-600 flex-shrink-0 space-y-1">
              <div><span className="font-bold">Tiêu đề:</span> {previewLog.subject}</div>
              <div><span className="font-bold">Người nhận:</span> {previewLog.recipients.join(', ')}</div>
            </div>

            {/* Email HTML viewer frame */}
            <div className="flex-grow overflow-y-auto p-6 bg-slate-50">
              <div 
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs prose max-w-none text-xs sm:text-sm"
                dangerouslySetInnerHTML={{ __html: previewLog.content }} 
              />
            </div>

            {/* Preview footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-100 flex items-center justify-end flex-shrink-0">
              <button
                onClick={() => setPreviewLog(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
              >
                Đóng xem thử
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Footer copyright */}
      <footer className="bg-slate-900 text-slate-400 text-xs py-6 mt-auto border-t border-slate-800 text-center">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            &copy; 2026 Sổ Điểm Danh Học Sinh Thông Minh. Phát triển cho Giáo viên Quản nhiệm Việt Nam.
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-[11px] text-slate-500 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
              Lớp 12A1 • Sĩ số: {students.length}
            </span>
          </div>
        </div>
      </footer>

    </div>
  );
}
