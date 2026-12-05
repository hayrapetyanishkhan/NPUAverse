export const isHttpUrl = (value) => {
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname)
  } catch {
    return false
  }
}

export const RESOURCE_UPLOAD_TEXT = {
  en: {
    presentations: 'Files',
    bookUrls: 'URLs',
    attach: 'Attach file',
    addMore: 'Add more',
    remove: 'Remove row',
    removeFile: 'Remove file',
    noFile: 'No file selected',
    invalidUrl: 'Enter a valid http or https URL.',
    invalidFile: 'Choose a file up to 25 MB.',
    required: 'Please fill in all required fields',
  },
  hy: {
    presentations: 'Ֆայլեր',
    bookUrls: 'Հղումներ',
    attach: 'Կցել ներկայացման ֆայլ',
    addMore: 'Ավելացնել ևս մեկը',
    remove: 'Հեռացնել տողը',
    removeFile: 'Հեռացնել ֆայլը',
    noFile: 'Ֆայլ ընտրված չէ',
    invalidUrl: 'Մուտքագրեք վավեր http կամ https հղում։',
    invalidFile: 'Ընտրեք մինչև 25 ՄԲ ֆայլ։',
    required: 'Լրացրեք բոլոր պարտադիր դաշտերը',
  },
  ru: {
    presentations: 'Файлы',
    bookUrls: 'Ссылки',
    attach: 'Прикрепить файл презентации',
    addMore: 'Добавить ещё',
    remove: 'Удалить строку',
    removeFile: 'Удалить файл',
    noFile: 'Файл не выбран',
    invalidUrl: 'Введите корректную ссылку http или https.',
    invalidFile: 'Выберите файл размером до 25 МБ.',
    required: 'Заполните все обязательные поля',
  },
}

export const emptyUploadForm = () => ({
  title: '',
  files: [null],
  urls: [''],
  description: '',
  subject: '',
  groups: [],
})

export const buildLecturerViewerData = (assignments, grants) => {
  const subjects = new Map()
  for (const assignment of assignments) {
    if (!subjects.has(assignment.subjectId)) {
      subjects.set(assignment.subjectId, {
        id: assignment.subjectId,
        name: assignment.subject,
        groups: [],
      })
    }
    subjects.get(assignment.subjectId).groups.push({
      id: assignment.id,
      name: assignment.groupName,
      viewers: [],
      otherViewers: [],
    })
  }
  for (const grant of grants) {
    const group = subjects
      .get(grant.subjectId)
      ?.groups.find((item) => item.id === grant.assignmentId)
    if (!group) continue
    const viewer = {
      id: grant.id,
      studentId: grant.studentId,
      fullName: grant.fullName,
      email: grant.email,
      groupName: grant.groupName,
      status: grant.status,
    }
    if (grant.groupName === group.name) group.viewers.push(viewer)
    else group.otherViewers.push(viewer)
  }
  return { subjects: [...subjects.values()] }
}

export const VIEWER_TEXT = {
  en: {
    manageViewers: 'Manage Viewers',
    viewers: 'Viewers',
    joinRequests: 'Join Requests',
    subjects: 'Subjects',
    groups: 'Groups',
    otherViewers: 'Other viewers',
    addViewer: 'Add viewer',
    searchStudent: 'Search students by name or email',
    noStudents: 'No matching students',
    noViewers: 'No viewers yet',
    noSubjects: 'No subjects yet',
    noGroups: 'No groups yet',
    active: 'Active',
    pending: 'Pending',
    back: 'Back',
    cancel: 'Cancel',
    add: 'Add',
    removeViewer: 'Remove viewer',
    removeConfirm: 'Remove {name} and revoke access to this lecturer’s resources?',
    groupsCount: '{count} groups',
    viewersCount: '{count} viewers',
    groupLabel: 'Group: {name}',
    close: 'Close dialog',
    openSubject: 'Open subject {name}',
    openGroup: 'Open group {name}',
    noRequests: 'No join requests yet.',
    requestedAccess: 'Requested access to: {group} - {subject}',
    approve: 'Approve',
    reject: 'Reject',
    approved: 'Approved',
    rejected: 'Rejected',
  },
  hy: {
    manageViewers: 'Կառավարել դիտողներին',
    viewers: 'Դիտողներ',
    joinRequests: 'Միանալու հայտեր',
    subjects: 'Առարկաներ',
    groups: 'Խմբեր',
    otherViewers: 'Այլ դիտողներ',
    addViewer: 'Ավելացնել դիտող',
    searchStudent: 'Որոնել ուսանողին անունով կամ էլ. փոստով',
    noStudents: 'Համապատասխան ուսանողներ չկան',
    noViewers: 'Դիտողներ դեռ չկան',
    noSubjects: 'Առարկաներ դեռ չկան',
    noGroups: 'Խմբեր դեռ չկան',
    active: 'Ակտիվ',
    pending: 'Սպասման մեջ',
    back: 'Հետ',
    cancel: 'Չեղարկել',
    add: 'Ավելացնել',
    removeViewer: 'Հեռացնել դիտողին',
    removeConfirm: 'Հեռացնե՞լ {name}-ին և չեղարկել դասախոսի նյութերի հասանելիությունը։',
    groupsCount: '{count} խումբ',
    viewersCount: '{count} դիտող',
    groupLabel: 'Խումբ՝ {name}',
    close: 'Փակել պատուհանը',
    openSubject: 'Բացել {name} առարկան',
    openGroup: 'Բացել {name} խումբը',
    noRequests: 'Միանալու հայտեր դեռ չկան։',
    requestedAccess: 'Հասանելիության հայտ՝ {group} - {subject}',
    approve: 'Հաստատել',
    reject: 'Մերժել',
    approved: 'Հաստատված',
    rejected: 'Մերժված',
  },
  ru: {
    manageViewers: 'Управление зрителями',
    viewers: 'Зрители',
    joinRequests: 'Заявки на вступление',
    subjects: 'Предметы',
    groups: 'Группы',
    otherViewers: 'Другие зрители',
    addViewer: 'Добавить зрителя',
    searchStudent: 'Поиск студента по имени или почте',
    noStudents: 'Студенты не найдены',
    noViewers: 'Зрителей пока нет',
    noSubjects: 'Предметов пока нет',
    noGroups: 'Групп пока нет',
    active: 'Активен',
    pending: 'Ожидает',
    back: 'Назад',
    cancel: 'Отмена',
    add: 'Добавить',
    removeViewer: 'Удалить зрителя',
    removeConfirm: 'Удалить {name} и отозвать доступ к материалам преподавателя?',
    groupsCount: '{count} групп',
    viewersCount: '{count} зрителей',
    groupLabel: 'Группа: {name}',
    close: 'Закрыть окно',
    openSubject: 'Открыть предмет {name}',
    openGroup: 'Открыть группу {name}',
    noRequests: 'Заявок на вступление пока нет.',
    requestedAccess: 'Запрос доступа: {group} - {subject}',
    approve: 'Одобрить',
    reject: 'Отклонить',
    approved: 'Одобрено',
    rejected: 'Отклонено',
  },
}
