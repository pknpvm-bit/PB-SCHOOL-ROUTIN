import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DAYS_OF_WEEK,
  SHORT_DAY_LABELS,
  formatTime12Hour,
  generateClassLabels,
  generateSectionLabels,
  getTiffinTimeRange,
} from '../constants/schoolConstants';
import type {
  DailyAbsence,
  DailyOverrideState,
  DailyProxy,
  DayOfWeek,
  RoutineSlot,
  SchoolProfile,
  Teacher,
} from '../types/school';

export type PdfExportMode =
  | 'class'
  | 'teacher'
  | 'master-class'
  | 'master-teacher'
  | 'daily-sheet';

async function saveOrShareBlobFile(params: {
  filename: string;
  base64Data?: string;
  utf8Text?: string;
  mimeType: string;
  title: string;
}): Promise<'shared' | 'downloaded'> {
  const { filename, base64Data, utf8Text, mimeType, title } = params;

  if (Capacitor.isNativePlatform()) {
    try {
      const writeResult = await Filesystem.writeFile({
        path: filename,
        data: base64Data ?? utf8Text ?? '',
        directory: Directory.Cache,
        encoding: base64Data ? undefined : Encoding.UTF8,
      });
      await Share.share({
        title,
        text: `${title} — PB School Routine`,
        url: writeResult.uri,
        dialogTitle: title,
      });
      return 'shared';
    } catch (err) {
      console.error('Native Capacitor file share failed, falling back to browser download:', err);
    }
  }

  let blob: Blob;
  if (base64Data) {
    const binaryStr = atob(base64Data);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    blob = new Blob([bytes], { type: mimeType });
  } else {
    blob = new Blob([utf8Text ?? ''], { type: mimeType });
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}

export async function saveOrShareBackupJson(
  jsonText: string,
  schoolName: string
): Promise<'shared' | 'downloaded'> {
  const safeName = (schoolName || 'PB_School').replace(/[^a-zA-Z0-9]+/g, '_');
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `${safeName}_Backup_${datePart}.json`;
  return saveOrShareBlobFile({
    filename,
    utf8Text: jsonText,
    mimeType: 'application/json',
    title: 'PB School Routine Offline Backup',
  });
}

export function buildVariedTeacherProxyMessage(params: {
  profile: SchoolProfile;
  teacher: Teacher;
  proxy: DailyProxy;
  dayName: DayOfWeek;
  dateLabel: string;
  routineSlots: RoutineSlot[];
  proxiesToday: DailyProxy[];
  dailyOverride?: DailyOverrideState;
  variantIndex: number;
}): string {
  const {
    profile,
    teacher,
    proxy,
    dayName,
    dateLabel,
    routineSlots,
    proxiesToday,
    dailyOverride,
    variantIndex,
  } = params;

  const offSet = new Set(dailyOverride?.offClasses ?? []);
  const closesAfterTiffin =
    Boolean(dailyOverride?.closesAfterTiffin) && profile.tiffinAfterPeriod > 0;

  const timingMap = new Map(
    profile.periodTimings.map((pt) => [
      pt.periodNumber,
      `${formatTime12Hour(pt.startTime)}–${formatTime12Hour(pt.endTime)}`,
    ])
  );

  const regularToday = routineSlots
    .filter(
      (s) =>
        s.day === dayName &&
        s.teacherId === teacher.id &&
        !offSet.has(`${s.classLabel}-${s.section}`) &&
        (!closesAfterTiffin || s.periodNumber <= profile.tiffinAfterPeriod)
    )
    .sort((a, b) => a.periodNumber - b.periodNumber);

  const otherProxies = proxiesToday
    .filter(
      (p) =>
        p.substituteTeacherId === teacher.id &&
        !(
          p.periodNumber === proxy.periodNumber &&
          p.classLabel === proxy.classLabel &&
          p.section === proxy.section
        )
    )
    .sort((a, b) => a.periodNumber - b.periodNumber);

  const existingList: string[] = [
    ...regularToday.map(
      (s) => `P${s.periodNumber} (${s.classLabel}-${s.section} ${s.subject})`
    ),
    ...otherProxies.map(
      (p) => `P${p.periodNumber} (${p.classLabel}-${p.section} ${p.subject} [Proxy])`
    ),
  ];

  const existingSummary =
    existingList.length > 0 ? existingList.join(', ') : 'No other scheduled classes today';

  const proxyTime = timingMap.get(proxy.periodNumber) ?? `Period ${proxy.periodNumber}`;
  const newProxyLine = `*Period ${proxy.periodNumber} (${proxyTime}) · ${proxy.classLabel}-${proxy.section} · ${proxy.subject}*`;
  const signOff = `${profile.headRole} ${profile.headName}\n${profile.schoolName}`;

  const templates = [
    // 0: Thankful & appreciative
    () =>
      `Respected *${teacher.name}*,\n\nThank you sincerely for always supporting our students when a colleague is away (${dateLabel}).\n\n• Existing Classes Today: ${existingSummary}\n• New Proxy Arrangement: ${newProxyLine}\n\nGrateful for your cooperation.\nWarm regards,\n${signOff}`,
    // 1: Praising dedication
    () =>
      `Dear *${teacher.name}*,\n\nYour dedication and steady presence keep our classrooms running smoothly (${dayName}, ${dateLabel}).\n\n• Your Regular Schedule Today: ${existingSummary}\n• Assigned Proxy Class: ${newProxyLine}\n\nThank you for stepping in with such care.\nWith appreciation,\n${signOff}`,
    // 2: Polite apology for extra effort
    () =>
      `Respected *${teacher.name}*,\n\nApologies for the extra adjustment today (${dateLabel}) due to teacher absence. We truly value your kindness.\n\n• Today's Existing Classes: ${existingSummary}\n• Additional Proxy Slot: ${newProxyLine}\n\nThank you very much for accommodating this class.\nSincerely,\n${signOff}`,
    // 3: Collaborative team spirit
    () =>
      `Namaskar *${teacher.name}*,\n\nTo ensure no class goes unattended on ${dayName} (${dateLabel}), we kindly request your support for one proxy period:\n\n• Current Schedule Today: ${existingSummary}\n• Proxy Assignment: ${newProxyLine}\n\nThank you for your teamwork!\n${signOff}`,
    // 4: Warm respectful note
    () =>
      `Dear *${teacher.name}*,\n\nHoping you are having a good day (${dateLabel}). Could you please cover the following proxy period?\n\n• Classes Already With You: ${existingSummary}\n• Newly Arranged Proxy: ${newProxyLine}\n\nMany thanks for your prompt support.\nRegards,\n${signOff}`,
    // 5: Crisp respectful request
    () =>
      `Attention *${teacher.name}* (${dayName}, ${dateLabel}):\n\nThank you for helping balance today's classes.\n• Existing Today: ${existingSummary}\n• *New Proxy Class:* ${newProxyLine}\n\nAppreciate your cooperation.\n${signOff}`,
  ];

  const chosen = templates[Math.abs(variantIndex) % templates.length];
  return chosen();
}

export function buildDailyProxyWhatsappText(params: {
  profile: SchoolProfile;
  dateLabel: string;
  dayName: DayOfWeek;
  absences: DailyAbsence[];
  proxies: DailyProxy[];
  routineSlots: RoutineSlot[];
  teachers: Teacher[];
  dailyOverride?: DailyOverrideState;
}): string {
  const {
    profile,
    dateLabel,
    dayName,
    absences,
    proxies,
    routineSlots,
    teachers,
    dailyOverride,
  } = params;
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const timingMap = new Map(
    profile.periodTimings.map((pt) => [
      pt.periodNumber,
      `${formatTime12Hour(pt.startTime)}–${formatTime12Hour(pt.endTime)}`,
    ])
  );

  const absentNames = absences
    .map((a) => teacherMap.get(a.teacherId)?.name)
    .filter(Boolean)
    .join(', ');

  const lines: string[] = [
    `*${profile.schoolName}*`,
    `Target Group: ${profile.whatsappGroupName || "School Teachers' Group"}`,
    `Daily Proxy & Updated Class Chart — *${dayName}, ${dateLabel}*`,
    `Approved by: ${profile.headRole} ${profile.headName}`,
  ];

  if (dailyOverride?.closesAfterTiffin) {
    lines.push(`Notice: *School closes after Tiffin (Period ${profile.tiffinAfterPeriod}) today.*`);
  }
  if (dailyOverride && dailyOverride.offClasses.length > 0) {
    lines.push(`Holiday / Off Classes Today: ${dailyOverride.offClasses.join(', ')}`);
  }

  lines.push('', `Absent Teacher(s): ${absentNames || 'None'}`, '', '*Proxy Substitute Assignments:*');

  const sortedProxies = [...proxies].sort((a, b) => a.periodNumber - b.periodNumber);
  if (sortedProxies.length === 0) {
    lines.push('• No substitute slots assigned yet.');
  } else {
    for (const p of sortedProxies) {
      const subName = teacherMap.get(p.substituteTeacherId)?.name ?? 'TBA';
      const absName = teacherMap.get(p.absentTeacherId)?.name ?? 'Absent Teacher';
      const timeStr = timingMap.get(p.periodNumber) ?? `Period ${p.periodNumber}`;
      lines.push(
        `• *P${p.periodNumber}* (${timeStr}) | *${p.classLabel}-${p.section}* | ${p.subject} -> *Substitute: ${subName}* (for ${absName})`
      );
    }
  }

  const affectedClasses = Array.from(
    new Set(sortedProxies.map((p) => `${p.classLabel}-${p.section}`))
  );
  if (affectedClasses.length > 0) {
    lines.push('', "*Today's Updated Class Chart (Affected Classes):*");
    const todaySlots = routineSlots.filter((s) => s.day === dayName);
    const maxP = profile.dayPeriods[dayName] ?? 7;

    for (const clsKey of affectedClasses) {
      const [clsLabel, sec] = clsKey.split('-');
      const rowParts: string[] = [];
      for (let p = 1; p <= maxP; p++) {
        if (
          dailyOverride?.closesAfterTiffin &&
          profile.tiffinAfterPeriod > 0 &&
          p > profile.tiffinAfterPeriod
        ) {
          continue;
        }
        const proxy = sortedProxies.find(
          (pr) => pr.periodNumber === p && pr.classLabel === clsLabel && pr.section === sec
        );
        if (proxy) {
          const subT = teacherMap.get(proxy.substituteTeacherId)?.name ?? 'Sub';
          rowParts.push(`P${p}: ${proxy.subject} [*${subT}*]`);
        } else {
          const reg = todaySlots.find(
            (s) => s.periodNumber === p && s.classLabel === clsLabel && s.section === sec
          );
          if (reg) {
            const regT = teacherMap.get(reg.teacherId)?.name ?? '';
            rowParts.push(`P${p}: ${reg.subject} (${regT})`);
          }
        }
      }
      lines.push(`*${clsKey}*: ${rowParts.join(' | ')}`);
    }
  }

  lines.push('', '— Sent via PB School Routine');
  return lines.join('\n');
}

export function buildMasterRoutineWhatsappText(params: {
  profile: SchoolProfile;
  routineSlots: RoutineSlot[];
  teachers: Teacher[];
}): string {
  const { profile, routineSlots, teachers } = params;
  const classLabels = generateClassLabels(profile.totalClasses, profile.startClassNumber);
  const sectionLabels = generateSectionLabels(profile.sectionsPerClass);

  const lines: string[] = [
    `*${profile.schoolName}*`,
    `Target Group: ${profile.whatsappGroupName || "School Teachers' Group"}`,
    `Updated School Routine Notification`,
    `Issued by: ${profile.headRole} ${profile.headName}`,
    '',
  ];

  for (const cls of classLabels) {
    for (const sec of sectionLabels) {
      const count = routineSlots.filter(
        (s) => s.classLabel === cls && s.section === sec
      ).length;
      lines.push(`• ${cls}-${sec}: ${count} weekly periods scheduled`);
    }
  }

  lines.push('', 'Teacher Load Summary:');
  for (const t of teachers) {
    const cnt = routineSlots.filter((s) => s.teacherId === t.id).length;
    if (cnt > 0) {
      lines.push(`• ${t.name} (${t.appointmentSubject}): ${cnt} classes/week`);
    }
  }

  lines.push('', 'Please check PB School Routine app for full day-wise period timings.');
  return lines.join('\n');
}

export function openWhatsappGroupShare(messageText: string): void {
  const encoded = encodeURIComponent(messageText);
  const url = `https://wa.me/?text=${encoded}`;
  window.location.href = url;
}

export async function exportRoutinePdf(params: {
  mode: PdfExportMode;
  profile: SchoolProfile;
  routineSlots: RoutineSlot[];
  teachers: Teacher[];
  selectedClassLabel?: string;
  selectedSection?: string;
  selectedTeacherId?: string;
  todayDayName?: DayOfWeek;
  todayDateLabel?: string;
  absencesToday?: DailyAbsence[];
  proxiesToday?: DailyProxy[];
  dailyOverride?: DailyOverrideState;
}): Promise<'shared' | 'downloaded'> {
  const {
    mode,
    profile,
    routineSlots,
    teachers,
    selectedClassLabel,
    selectedSection,
    selectedTeacherId,
    todayDayName = 'Monday',
    todayDateLabel = new Date().toLocaleDateString('en-IN'),
    absencesToday = [],
    proxiesToday = [],
    dailyOverride = { dateIso: '', offClasses: [], closesAfterTiffin: false },
  } = params;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const maxPeriods = Math.max(...Object.values(profile.dayPeriods), 7);
  const tiffinRange = getTiffinTimeRange(profile);
  const safeSchoolName = profile.schoolName.replace(/[^a-zA-Z0-9]+/g, '_');

  const addBrandHeader = (title: string, subtitle: string) => {
    doc.setFillColor(49, 46, 129);
    doc.rect(10, 8, 277, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text(profile.schoolName, 14, 15.5);
    doc.setFontSize(9.5);
    doc.text(`${profile.headRole}: ${profile.headName}  |  ${title}  |  ${subtitle}`, 14, 22);
    doc.setTextColor(224, 231, 255);
    doc.setFontSize(8.5);
    doc.text('PB School Routine', 252, 16);
  };

  const buildPeriodHeaders = (limitMax = maxPeriods): string[] => {
    const cols: string[] = ['Day'];
    for (let p = 1; p <= limitMax; p++) {
      const timing = profile.periodTimings.find((t) => t.periodNumber === p);
      const timeLabel = timing
        ? `\n${formatTime12Hour(timing.startTime)}-${formatTime12Hour(timing.endTime)}`
        : '';
      cols.push(`P${p}${timeLabel}`);
      if (p === profile.tiffinAfterPeriod && tiffinRange) {
        cols.push(`TIFFIN\n${formatTime12Hour(tiffinRange.start)}`);
      }
    }
    return cols;
  };

  let filename = `${safeSchoolName}_Routine.pdf`;
  let shareTitle = `${profile.schoolName} Routine`;

  if (mode === 'class') {
    const cls =
      selectedClassLabel ??
      generateClassLabels(profile.totalClasses, profile.startClassNumber)[0];
    const sec = selectedSection ?? 'A';
    addBrandHeader(
      `Class-Wise Routine: ${cls} - Section ${sec}`,
      `Generated ${new Date().toLocaleDateString('en-IN')}`
    );

    const classTeacher = teachers.find(
      (t) => t.assignedClass === cls && t.assignedSection === sec
    );
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    doc.text(`Class Teacher: ${classTeacher ? classTeacher.name : 'Unassigned'}`, 14, 32);

    const head = [buildPeriodHeaders()];
    const body = DAYS_OF_WEEK.map((day) => {
      const dayMax = profile.dayPeriods[day] ?? 0;
      const row: string[] = [day];
      for (let p = 1; p <= maxPeriods; p++) {
        if (p > dayMax) {
          row.push('—');
        } else {
          const cellSlots = routineSlots.filter(
            (s) =>
              s.day === day &&
              s.periodNumber === p &&
              s.classLabel === cls &&
              s.section === sec
          );
          if (cellSlots.length > 0) {
            row.push(
              cellSlots
                .map((sl) => `${sl.subject}\n(${teacherMap.get(sl.teacherId)?.name ?? ''})`)
                .join('\n—\n')
            );
          } else {
            row.push('Free');
          }
        }
        if (p === profile.tiffinAfterPeriod && tiffinRange) {
          row.push('BREAK');
        }
      }
      return row;
    });

    autoTable(doc, {
      startY: 36,
      head,
      body,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2.5, halign: 'center', valign: 'middle' },
      headStyles: { fillColor: [55, 48, 163], textColor: 255, fontSize: 7.5 },
      columnStyles: { 0: { fontStyle: 'bold', fillColor: [241, 245, 249], halign: 'left' } },
    });

    filename = `${safeSchoolName}_${cls}_${sec}_Routine.pdf`.replace(/\s+/g, '_');
    shareTitle = `${cls}-${sec} Routine`;
  } else if (mode === 'teacher') {
    const teacher = teachers.find((t) => t.id === selectedTeacherId) ?? teachers[0];
    if (teacher) {
      addBrandHeader(
        `Teacher Routine: ${teacher.name}`,
        `${teacher.role} · ${teacher.appointmentSubject} · ${teacher.stream}`
      );
      const head = [buildPeriodHeaders()];
      const body = DAYS_OF_WEEK.map((day) => {
        const dayMax = profile.dayPeriods[day] ?? 0;
        const row: string[] = [day];
        for (let p = 1; p <= maxPeriods; p++) {
          if (p > dayMax) {
            row.push('—');
          } else {
            const slot = routineSlots.find(
              (s) => s.day === day && s.periodNumber === p && s.teacherId === teacher.id
            );
            row.push(slot ? `${slot.classLabel}-${slot.section}\n${slot.subject}` : 'Free');
          }
          if (p === profile.tiffinAfterPeriod && tiffinRange) {
            row.push('BREAK');
          }
        }
        return row;
      });

      autoTable(doc, {
        startY: 32,
        head,
        body,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2.5, halign: 'center', valign: 'middle' },
        headStyles: { fillColor: [55, 48, 163], textColor: 255, fontSize: 7.5 },
        columnStyles: { 0: { fontStyle: 'bold', fillColor: [241, 245, 249], halign: 'left' } },
      });

      filename = `${teacher.name.replace(/[^a-zA-Z0-9]+/g, '_')}_Routine.pdf`;
      shareTitle = `${teacher.name} Routine`;
    }
  } else if (mode === 'master-class') {
    const classLabels = generateClassLabels(profile.totalClasses, profile.startClassNumber);
    const sectionLabels = generateSectionLabels(profile.sectionsPerClass);

    DAYS_OF_WEEK.forEach((day, idx) => {
      if (idx > 0) doc.addPage();
      addBrandHeader(
        `Class-Wise Master Routine — ${day}`,
        `Consolidated Chart for ${profile.headRole} ${profile.headName}`
      );

      const dayMax = profile.dayPeriods[day] ?? 0;
      const cols: string[] = ['Class / Sec'];
      for (let p = 1; p <= dayMax; p++) {
        const timing = profile.periodTimings.find((t) => t.periodNumber === p);
        cols.push(`P${p}${timing ? `\n${formatTime12Hour(timing.startTime)}` : ''}`);
        if (p === profile.tiffinAfterPeriod && tiffinRange) {
          cols.push('TIFFIN');
        }
      }

      const body: string[][] = [];
      for (const cls of classLabels) {
        for (const sec of sectionLabels) {
          const row: string[] = [`${cls} - ${sec}`];
          for (let p = 1; p <= dayMax; p++) {
            const cellSlots = routineSlots.filter(
              (s) =>
                s.day === day &&
                s.periodNumber === p &&
                s.classLabel === cls &&
                s.section === sec
            );
            if (cellSlots.length > 0) {
              row.push(
                cellSlots
                  .map((sl) => `${sl.subject}\n${teacherMap.get(sl.teacherId)?.name ?? ''}`)
                  .join('\n/\n')
              );
            } else {
              row.push('—');
            }
            if (p === profile.tiffinAfterPeriod && tiffinRange) {
              row.push('Break');
            }
          }
          body.push(row);
        }
      }

      autoTable(doc, {
        startY: 30,
        head: [cols],
        body,
        theme: 'grid',
        styles: { fontSize: 7.2, cellPadding: 1.8, halign: 'center', valign: 'middle' },
        headStyles: { fillColor: [55, 48, 163], textColor: 255, fontSize: 7.2 },
        columnStyles: {
          0: { fontStyle: 'bold', fillColor: [241, 245, 249], halign: 'left', cellWidth: 26 },
        },
      });
    });

    filename = `${safeSchoolName}_Class_Master_${SHORT_DAY_LABELS.Monday}-${SHORT_DAY_LABELS.Saturday}.pdf`;
    shareTitle = 'Class-Wise Master Routine';
  } else if (mode === 'master-teacher') {
    DAYS_OF_WEEK.forEach((day, idx) => {
      if (idx > 0) doc.addPage();
      addBrandHeader(
        `Teacher-Wise Master Routine — ${day}`,
        `All Teachers Schedule for ${profile.headRole} ${profile.headName}`
      );

      const dayMax = profile.dayPeriods[day] ?? 0;
      const cols: string[] = ['Teacher'];
      for (let p = 1; p <= dayMax; p++) {
        const timing = profile.periodTimings.find((t) => t.periodNumber === p);
        cols.push(`P${p}${timing ? `\n${formatTime12Hour(timing.startTime)}` : ''}`);
        if (p === profile.tiffinAfterPeriod && tiffinRange) {
          cols.push('TIFFIN');
        }
      }

      const body: string[][] = teachers.map((teacher) => {
        const row: string[] = [`${teacher.name}\n(${teacher.role})`];
        for (let p = 1; p <= dayMax; p++) {
          const slot = routineSlots.find(
            (s) => s.day === day && s.periodNumber === p && s.teacherId === teacher.id
          );
          row.push(slot ? `${slot.classLabel}-${slot.section}\n${slot.subject}` : 'Free');
          if (p === profile.tiffinAfterPeriod && tiffinRange) {
            row.push('Break');
          }
        }
        return row;
      });

      autoTable(doc, {
        startY: 30,
        head: [cols],
        body,
        theme: 'grid',
        styles: { fontSize: 7.2, cellPadding: 1.8, halign: 'center', valign: 'middle' },
        headStyles: { fillColor: [55, 48, 163], textColor: 255, fontSize: 7.2 },
        columnStyles: {
          0: { fontStyle: 'bold', fillColor: [241, 245, 249], halign: 'left', cellWidth: 34 },
        },
      });
    });

    filename = `${safeSchoolName}_Teacher_Master_${SHORT_DAY_LABELS.Monday}-${SHORT_DAY_LABELS.Saturday}.pdf`;
    shareTitle = 'Teacher-Wise Master Routine';
  } else {
    // 'daily-sheet': Today's Daily Routine & Absent/Proxy Sheet + Teacher Workload
    addBrandHeader(
      `Daily Routine & Proxy Sheet — ${todayDayName}`,
      `${todayDateLabel}${dailyOverride.closesAfterTiffin ? ' · Closes After Tiffin' : ''}`
    );

    const absentIds = new Set(absencesToday.map((a) => a.teacherId));
    const offSet = new Set(dailyOverride.offClasses);
    const dayMax = profile.dayPeriods[todayDayName] ?? 7;
    const effectiveMax =
      dailyOverride.closesAfterTiffin && profile.tiffinAfterPeriod > 0
        ? Math.min(dayMax, profile.tiffinAfterPeriod)
        : dayMax;

    const cols: string[] = ['Teacher / Status'];
    for (let p = 1; p <= effectiveMax; p++) {
      const timing = profile.periodTimings.find((t) => t.periodNumber === p);
      cols.push(`P${p}${timing ? `\n${formatTime12Hour(timing.startTime)}` : ''}`);
      if (p === profile.tiffinAfterPeriod && tiffinRange && p < effectiveMax) {
        cols.push('TIFFIN');
      }
    }
    cols.push('Total');

    const body: string[][] = teachers.map((t) => {
      const isAbsent = absentIds.has(t.id);
      let activeTotal = 0;
      const row: string[] = [`${t.name}\n${isAbsent ? '[ABSENT]' : t.role}`];
      for (let p = 1; p <= effectiveMax; p++) {
        if (isAbsent) {
          const reg = routineSlots.find(
            (s) => s.day === todayDayName && s.periodNumber === p && s.teacherId === t.id
          );
          if (reg && !offSet.has(`${reg.classLabel}-${reg.section}`)) {
            const prx = proxiesToday.find(
              (px) =>
                px.periodNumber === p &&
                px.classLabel === reg.classLabel &&
                px.section === reg.section
            );
            const subName = prx ? teacherMap.get(prx.substituteTeacherId)?.name ?? 'Sub' : 'UNASSIGNED';
            row.push(`${reg.classLabel}-${reg.section}\n-> ${subName}`);
          } else {
            row.push('Absent');
          }
        } else {
          const proxyIn = proxiesToday.find(
            (px) => px.periodNumber === p && px.substituteTeacherId === t.id
          );
          const reg = routineSlots.find(
            (s) => s.day === todayDayName && s.periodNumber === p && s.teacherId === t.id
          );
          if (proxyIn && !offSet.has(`${proxyIn.classLabel}-${proxyIn.section}`)) {
            activeTotal++;
            row.push(`[PROXY]\n${proxyIn.classLabel}-${proxyIn.section}\n${proxyIn.subject}`);
          } else if (reg && !offSet.has(`${reg.classLabel}-${reg.section}`)) {
            activeTotal++;
            row.push(`${reg.classLabel}-${reg.section}\n${reg.subject}`);
          } else if (reg && offSet.has(`${reg.classLabel}-${reg.section}`)) {
            row.push('Class Off');
          } else {
            row.push('Free');
          }
        }
        if (p === profile.tiffinAfterPeriod && tiffinRange && p < effectiveMax) {
          row.push('Break');
        }
      }
      row.push(isAbsent ? '0' : String(activeTotal));
      return row;
    });

    autoTable(doc, {
      startY: 30,
      head: [cols],
      body,
      theme: 'grid',
      styles: { fontSize: 7.2, cellPadding: 1.8, halign: 'center', valign: 'middle' },
      headStyles: { fillColor: [55, 48, 163], textColor: 255, fontSize: 7.2 },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [241, 245, 249], halign: 'left', cellWidth: 34 },
      },
    });

    filename = `${safeSchoolName}_Daily_Sheet_${dailyOverride.dateIso || new Date().toISOString().slice(0, 10)}.pdf`;
    shareTitle = `Daily Routine & Proxy Sheet (${todayDateLabel})`;
  }

  const dataUri = doc.output('datauristring');
  const base64Data = dataUri.split(',')[1] ?? '';
  return saveOrShareBlobFile({
    filename,
    base64Data,
    mimeType: 'application/pdf',
    title: shareTitle,
  });
}

export async function scheduleMorningReminderNotification(
  profile: SchoolProfile
): Promise<{ status: 'scheduled' | 'disabled' | 'unsupported'; message: string }> {
  if (!profile.morningReminderEnabled) {
    if (Capacitor.isNativePlatform()) {
      try {
        await LocalNotifications.cancel({ notifications: [{ id: 101 }] });
      } catch {
        // Ignore if not supported
      }
    }
    return { status: 'disabled', message: 'Daily morning reminder turned off.' };
  }

  const [hStr, mStr] = (profile.morningReminderTime || '09:00').split(':');
  const hour = Math.max(0, Math.min(23, Number.parseInt(hStr, 10) || 9));
  const minute = Math.max(0, Math.min(59, Number.parseInt(mStr, 10) || 0));

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') {
        return {
          status: 'unsupported',
          message: 'Android notification permission denied. Enable notifications in Android App Settings.',
        };
      }
      await LocalNotifications.cancel({ notifications: [{ id: 101 }] });
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 101,
            title: `${profile.schoolName} — Morning Attendance Check`,
            body: `Good morning ${profile.headRole} ${profile.headName}! Review today's routine and mark any absent teachers.`,
            schedule: {
              on: { hour, minute },
              repeats: true,
              allowWhileIdle: true,
            },
          },
        ],
      });
      return {
        status: 'scheduled',
        message: `Offline Android reminder scheduled daily at ${formatTime12Hour(profile.morningReminderTime)}.`,
      };
    } catch (err) {
      console.error('Failed to schedule native notification:', err);
      return {
        status: 'unsupported',
        message: 'Could not register native alarm on this browser; works natively on Android APK.',
      };
    }
  }

  return {
    status: 'scheduled',
    message: `Morning reminder saved for ${formatTime12Hour(profile.morningReminderTime)} (fires natively on Android device).`,
  };
}
