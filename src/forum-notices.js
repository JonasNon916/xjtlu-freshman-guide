const academicCalendar = 'https://www.xjtlu.edu.cn/wp-content/uploads/2026/08/ACADEMIC-CALENDAR-2026-27-FOR-STUDENT-XJTLU.pdf';

export const notices = [{
  postId: 'exam-timetable-2026',
  title: '考前核对个人考试安排',
  audience: '有考试的大一学生',
  labelDate: '12.28 前',
  date: '2026-12-28',
  visibleFrom: '2026-12-01T00:00:00+08:00',
  visibleUntil: '2026-12-28T00:00:00+08:00',
}];

export const noticePosts = [{
  id: 'exam-timetable-2026',
  kind: 'wiki',
  title: '期末考试时间在哪里核对？',
  summary: '在 e-Bridge 查个人考试时间表。2026–27 学年第一学期期末考试时段从 12 月 28 日开始，个人场次以系统安排为准。',
  board: '规则与重要节点',
  campus: '通用',
  nature: '官方规则',
  year: 2026,
  author: { id: 'academic-dates', label: '教学节点维护组' },
  date: null,
  verifiedAt: '2026-12-07',
  scope: '本学期有考试的大一学生',
  guide: {
    keywords: ['期末', '考试时间', '考试日历', '考场', 'e-Bridge', 'exam timetable'],
    steps: ['登录 e-Bridge。', '打开个人考试时间表。', '逐门核对课程、日期、时间和地点。'],
    done: '你已核对自己的每门考试安排，并知道在哪里查看更新。',
    help: '显示缺失或有冲突时，向教务办公室确认。',
    source: { label: '西浦 2026–27 学年教学日历', url: academicCalendar },
    more: '12 月 28 日是校历的期末考试时段起始日，也是本指南建议的核对时间点。个人考试安排以 e-Bridge 为准。',
  },
  replies: [],
  bestReplyId: null,
  votes: 0,
}];
