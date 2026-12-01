import * as XLSX from 'xlsx';
import { AppStateData, DsaTrack } from '../types';
import { getLocalDateString } from './dateUtils';

export function exportProgressToExcel(data: AppStateData, dsaTracks: DsaTrack[]) {
  const wb = XLSX.utils.book_new();

  // 1. Daily Activity Log Sheet (Timestamped Date, Day, Time + Manual Extra Learning)
  const sortedDailyLogs = [...(data.dailyLogs || [])].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const activityRows = sortedDailyLogs.map((log) => ({
    Date: log.date,
    Day: log.day,
    Time: log.time,
    Area: log.area,
    'Activity Type': log.type,
    Action: log.action,
    'Title / Topic': log.title,
    'Source / Section': log.subtitle || '',
    Link: log.link || '',
    Notes: log.notes || '',
    'Entry Mode': log.isManual ? 'Manual (Extra)' : 'Auto-Tracked',
    'ISO Timestamp': log.timestamp,
  }));

  const wsActivity =
    activityRows.length > 0
      ? XLSX.utils.json_to_sheet(activityRows)
      : XLSX.utils.aoa_to_sheet([
          [
            'Date',
            'Day',
            'Time',
            'Area',
            'Activity Type',
            'Action',
            'Title / Topic',
            'Source / Section',
            'Link',
            'Notes',
            'Entry Mode',
            'ISO Timestamp',
          ],
        ]);
  wsActivity['!cols'] = [
    { wch: 12 },
    { wch: 12 },
    { wch: 11 },
    { wch: 16 },
    { wch: 18 },
    { wch: 26 },
    { wch: 38 },
    { wch: 28 },
    { wch: 36 },
    { wch: 32 },
    { wch: 15 },
    { wch: 25 },
  ];
  XLSX.utils.book_append_sheet(wb, wsActivity, 'Daily Activity Log');

  // 2. DSA Practice Sheet
  const dsaRows: Array<{
    Track: string;
    Section: string;
    Subsection: string;
    'Problem / Topic': string;
    Type: string;
    Difficulty: string;
    Status: string;
    'Completed Date': string;
    'Started Date': string;
    'Practice Link': string;
    'Video Link': string;
    'Article Link': string;
    Notes: string;
  }> = [];

  dsaTracks.forEach((track) => {
    track.sections.forEach((sec) => {
      sec.subsections.forEach((sub) => {
        sub.items.forEach((item) => {
          const override = data.dsaItems[item.id];
          const status = override?.status || item.status || 'pending';
          const notes = override?.notes || item.notes || '';
          const completedAt = override?.completedAt || (item.status === 'completed' ? (item.completedAt || 'Excel Progress') : '');
          const startedAt = override?.startedAt || item.startedAt || '';

          dsaRows.push({
            Track: track.title,
            Section: sec.title,
            Subsection: sub.title,
            'Problem / Topic': item.title,
            Type: item.links.isTheory ? 'Theory / Concept' : 'Problem Solving',
            Difficulty: item.difficulty || 'Medium',
            Status: status.toUpperCase(),
            'Completed Date': completedAt,
            'Started Date': startedAt,
            'Practice Link': item.links.practice || '',
            'Video Link': item.links.video || '',
            'Article Link': item.links.article || '',
            Notes: notes,
          });
        });
      });
    });
  });

  const wsDsa = XLSX.utils.json_to_sheet(dsaRows);
  XLSX.utils.book_append_sheet(wb, wsDsa, 'DSA Problems');

  // 3. Development Roadmap Sheet
  const devMilestones = Object.values(data.milestones || {})
    .filter((m) => m.areaId === 'development')
    .sort((a, b) => a.order - b.order);

  const devRows: Array<{
    Milestone: string;
    Concept: string;
    Completed: string;
    'Completed Date': string;
    'Tech Stack': string;
  }> = [];

  devMilestones.forEach((m) => {
    m.concepts.forEach((c) => {
      devRows.push({
        Milestone: `M${m.order}: ${m.title}`,
        Concept: c.label,
        Completed: c.done ? 'YES' : 'NO',
        'Completed Date': c.completedAt || (c.done ? 'Completed' : ''),
        'Tech Stack': m.stack.join(', '),
      });
    });
  });

  const wsDev = XLSX.utils.json_to_sheet(devRows);
  XLSX.utils.book_append_sheet(wb, wsDev, 'Development');

  // 4. AI & Tools Sheet
  const aiMilestones = Object.values(data.milestones || {})
    .filter((m) => m.areaId === 'ai-tools')
    .sort((a, b) => a.order - b.order);

  const aiRows: Array<{
    Milestone: string;
    Concept: string;
    Completed: string;
    'Completed Date': string;
    'Tech Stack': string;
  }> = [];

  aiMilestones.forEach((m) => {
    m.concepts.forEach((c) => {
      aiRows.push({
        Milestone: `M${m.order}: ${m.title}`,
        Concept: c.label,
        Completed: c.done ? 'YES' : 'NO',
        'Completed Date': c.completedAt || (c.done ? 'Completed' : ''),
        'Tech Stack': m.stack.join(', '),
      });
    });
  });

  const wsAi = XLSX.utils.json_to_sheet(aiRows);
  XLSX.utils.book_append_sheet(wb, wsAi, 'AI Tools');

  // 5. Study Sessions Sheet
  const sessions = data.studySessions || [];
  const sessionRows = sessions.map((s) => ({
    Date: s.date,
    Category: s.category,
    Minutes: s.minutes,
    Hours: (s.minutes / 60).toFixed(2),
    Note: s.note || '',
    'Logged At': s.createdAt || '',
  }));
  const wsStudy = XLSX.utils.json_to_sheet(sessionRows);
  XLSX.utils.book_append_sheet(wb, wsStudy, 'Study Hours');

  // 6. CS Fundamentals Sheet
  const csTopics = data.csFundTopics || [];
  const csRows = csTopics.map((t) => ({
    Category: t.category,
    Topic: t.title,
    Completed: t.completed ? 'YES' : 'NO',
    'Completed Date': t.completedAt || (t.completed ? 'Completed' : ''),
    Notes: t.notes || '',
  }));
  const wsCs = XLSX.utils.json_to_sheet(csRows);
  XLSX.utils.book_append_sheet(wb, wsCs, 'CS Fundamentals');

  // 7. Internship Applications Sheet
  const apps = data.applications || [];
  const appRows = apps.map((a) => ({
    Company: a.company,
    Role: a.role,
    Status: a.status,
    'Applied Date': a.appliedDate,
    Location: a.location || '',
    Notes: a.notes || '',
  }));
  const wsApps = XLSX.utils.json_to_sheet(appRows);
  XLSX.utils.book_append_sheet(wb, wsApps, 'Job Applications');

  const today = getLocalDateString();
  XLSX.writeFile(wb, `placement-prep-tracker-${today}.xlsx`);
}

export function exportProgressToCsv(data: AppStateData, dsaTracks: DsaTrack[]) {
  const rows: Array<{
    Area: string;
    Section: string;
    'Item / Problem': string;
    Type: string;
    Status: string;
    Date: string;
    Day: string;
    Time: string;
    'Completed / Started Info': string;
    'Practice / Video Link': string;
    'Details / Notes': string;
  }> = [];

  // Daily Activity Log entries (newest first)
  [...(data.dailyLogs || [])]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .forEach((log) => {
      rows.push({
        Area: `Activity Log (${log.area})`,
        Section: log.subtitle || log.action,
        'Item / Problem': log.title,
        Type: log.isManual ? `Extra (${log.type})` : log.type,
        Status: log.action,
        Date: log.date,
        Day: log.day,
        Time: log.time,
        'Completed / Started Info': log.timestamp,
        'Practice / Video Link': log.link || '',
        'Details / Notes': log.notes || '',
      });
    });

  // DSA items
  dsaTracks.forEach((track) => {
    track.sections.forEach((sec) => {
      sec.subsections.forEach((sub) => {
        sub.items.forEach((item) => {
          const override = data.dsaItems[item.id];
          const status = override?.status || item.status || 'pending';
          const completedAt = override?.completedAt || (item.status === 'completed' ? (item.completedAt || 'Excel Progress') : '');
          const startedAt = override?.startedAt || item.startedAt || '';
          const effectiveDate = completedAt && completedAt.includes('T') ? completedAt.split('T')[0] : '';
          rows.push({
            Area: 'DSA',
            Section: `${sec.title} > ${sub.title}`,
            'Item / Problem': item.title,
            Type: item.links.isTheory ? 'Theory' : 'Problem',
            Status: status.toUpperCase(),
            Date: effectiveDate,
            Day: '',
            Time: '',
            'Completed / Started Info': completedAt || startedAt,
            'Practice / Video Link': item.links.practice || item.links.video || item.links.article || '',
            'Details / Notes': override?.notes || item.notes || '',
          });
        });
      });
    });
  });

  // Development
  Object.values(data.milestones || {})
    .filter((m) => m.areaId === 'development')
    .forEach((m) => {
      m.concepts.forEach((c) => {
        rows.push({
          Area: 'Development',
          Section: `Milestone ${m.order}: ${m.title}`,
          'Item / Problem': c.label,
          Type: 'Concept',
          Status: c.done ? 'COMPLETED' : 'PENDING',
          Date: c.completedAt ? c.completedAt.split('T')[0] : '',
          Day: '',
          Time: '',
          'Completed / Started Info': c.completedAt || (c.done ? 'Completed' : ''),
          'Practice / Video Link': '',
          'Details / Notes': m.stack.join(', '),
        });
      });
    });

  // AI Tools
  Object.values(data.milestones || {})
    .filter((m) => m.areaId === 'ai-tools')
    .forEach((m) => {
      m.concepts.forEach((c) => {
        rows.push({
          Area: 'AI Tools',
          Section: `Milestone ${m.order}: ${m.title}`,
          'Item / Problem': c.label,
          Type: 'Concept',
          Status: c.done ? 'COMPLETED' : 'PENDING',
          Date: c.completedAt ? c.completedAt.split('T')[0] : '',
          Day: '',
          Time: '',
          'Completed / Started Info': c.completedAt || (c.done ? 'Completed' : ''),
          'Practice / Video Link': '',
          'Details / Notes': m.stack.join(', '),
        });
      });
    });

  // Study hours summary
  (data.studySessions || []).forEach((s) => {
    rows.push({
      Area: 'Study Session',
      Section: s.date,
      'Item / Problem': `${s.category} (${s.minutes} mins)`,
      Type: 'Focus Session',
      Status: 'LOGGED',
      Date: s.date,
      Day: '',
      Time: '',
      'Completed / Started Info': s.createdAt || '',
      'Practice / Video Link': '',
      'Details / Notes': s.note || '',
    });
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const csvOutput = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const today = getLocalDateString();
  a.download = `placement-prep-tracker-${today}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
