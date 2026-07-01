export type AttendanceStatus = 'present' | 'absent_excused' | 'absent_unexcused' | 'late';

export interface Student {
  id: string;
  name: string;
  rollNo: string;
  gender: 'male' | 'female';
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  note?: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string; // YYYY-MM-DD_studentId
  date: string; // YYYY-MM-DD
  studentId: string;
  status: AttendanceStatus;
  note?: string;
  updatedAt: string;
}

export interface EmailConfig {
  dailyEmails: string[];
  weeklyEmails: string[];
  monthlyEmails: string[];
}

export interface SentReportLog {
  id: string;
  sentAt: string;
  reportType: 'daily' | 'weekly' | 'monthly';
  recipients: string[];
  subject: string;
  content: string; // HTML representation
  status: 'success' | 'failed';
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface AttendanceSummary {
  date: string;
  total: number;
  present: number;
  absentExcused: number;
  absentUnexcused: number;
  late: number;
}
