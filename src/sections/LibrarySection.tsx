import { useState, useMemo } from 'react';
import {
  BookPlus,
  Trash2,
  Search,
  RotateCcw,
  DoorOpen,
  Megaphone,
  UserCheck,
  BookOpen,
} from 'lucide-react';
import type {
  LibraryBook,
  BookLoan,
  Student,
  Teacher,
  TeacherPresenceEntry,
  TeacherAnnouncement,
  RoomInteriorId,
  ToastMessage,
} from '../types/school';
import { LIBRARY_CATEGORIES } from '../data/constants';
import { formatSubject, useI18n } from '../i18n/translations';

interface LibrarySectionProps {
  books: LibraryBook[];
  onAddBook: (book: Omit<LibraryBook, 'id'>) => void;
  onDeleteBook: (id: number) => void;
  loans: BookLoan[];
  onBorrowBook: (bookId: number, studentId: number, studentName: string) => void;
  onReturnBook: (loanId: number) => void;
  students: Student[];
  teachers: Teacher[];
  teacherPresenceLog: TeacherPresenceEntry[];
  onAddTeacherPresence: (teacherName: string) => void;
  onDeleteTeacherPresence: (id: number) => void;
  teacherAnnouncements: TeacherAnnouncement[];
  onAddAnnouncement: (text: string) => void;
  onDeleteAnnouncement: (id: number) => void;
  onEnter3DRoom: (roomId: RoomInteriorId) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
}

export function LibrarySection({
  books,
  onAddBook,
  onDeleteBook,
  loans,
  onBorrowBook,
  onReturnBook,
  students,
  teachers,
  teacherPresenceLog,
  onAddTeacherPresence,
  onDeleteTeacherPresence,
  teacherAnnouncements,
  onAddAnnouncement,
  onDeleteAnnouncement,
  onEnter3DRoom,
  notify,
}: LibrarySectionProps) {
  const { lang, pick } = useI18n();
  const [tab, setTab] = useState<'library' | 'teachers_room'>('library');

  // Library state
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState(LIBRARY_CATEGORIES[0]);
  const [copies, setCopies] = useState('3');
  const [search, setSearch] = useState('');
  const [borrowBookId, setBorrowBookId] = useState(books[0] ? String(books[0].id) : '');
  const [borrowStudentName, setBorrowStudentName] = useState(students[0]?.name ?? '');

  // Stage 11 — Teachers' room presence & announcements state
  const [presenceName, setPresenceName] = useState('');
  const [announcementText, setAnnouncementText] = useState('');

  const activeLoanCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const l of loans) {
      if (!l.returned) map.set(l.bookId, (map.get(l.bookId) ?? 0) + 1);
    }
    return map;
  }, [loans]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [books, search]);

  const activeLoans = loans.filter((l) => !l.returned);

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, Number(copies) || 1);
    if (!title.trim() || !author.trim()) {
      notify(
        pick('يرجى إدخال عنوان الكتاب واسم المؤلف.', 'Saisissez le titre et l’auteur.'),
        'warning'
      );
      return;
    }
    onAddBook({
      title: title.trim(),
      author: author.trim(),
      category,
      totalCopies: num,
    });
    setTitle('');
    setAuthor('');
    setCopies('3');
    notify(pick('تمت إضافة الكتاب إلى رصيد المكتبة.', 'Livre ajouté au catalogue.'), 'success');
  };

  const handleBorrow = (e: React.FormEvent) => {
    e.preventDefault();
    const bId = Number(borrowBookId);
    const book = books.find((b) => b.id === bId);
    const trimmedStudent = borrowStudentName.trim();
    if (!book || !trimmedStudent) {
      notify(
        pick('يرجى اختيار الكتاب وإدخال اسم التلميذ.', 'Choisissez le livre et saisissez l’élève.'),
        'warning'
      );
      return;
    }
    const loaned = activeLoanCounts.get(book.id) ?? 0;
    if (loaned >= book.totalCopies) {
      notify(pick('جميع نسخ هذا الكتاب معارة حاليًا.', 'Tous les exemplaires sont empruntés.'), 'error');
      return;
    }
    const matched = students.find((s) => s.name === trimmedStudent);
    onBorrowBook(bId, matched ? matched.id : 0, matched ? matched.name : trimmedStudent);
    setBorrowStudentName('');
    notify(pick('تم تسجيل إعارة الكتاب بنجاح.', 'Emprunt enregistré avec succès.'), 'success');
  };

  const handleAddPresence = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presenceName.trim();
    if (!trimmed) {
      notify(pick('يرجى إدخال اسم الأستاذ.', 'Veuillez saisir le nom de l’enseignant.'), 'warning');
      return;
    }
    onAddTeacherPresence(trimmed);
    setPresenceName('');
    notify(pick(`تم تسجيل حضور الأستاذ ${trimmed}.`, `Présence de ${trimmed} enregistrée.`), 'success');
  };

  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = announcementText.trim();
    if (!trimmed) return;
    onAddAnnouncement(trimmed);
    setAnnouncementText('');
    notify(pick('تم نشر الإعلان في قاعة الأساتذة.', 'Annonce publiée.'), 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('المكتبة وقاعة الأساتذة', 'Bibliothèque & salle des professeurs')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              'المكتبة في الطابق الثاني (الجناح المركزي) · قاعة الأساتذة بالطابق الأرضي قرب الساحة.',
              'Bibliothèque au 2e étage · Salle des professeurs au rez-de-chaussée près de la cour.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'library' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              {pick(`المكتبة (${books.length})`, `Bibliothèque (${books.length})`)}
            </button>
            <button
              type="button"
              onClick={() => setTab('teachers_room')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'teachers_room'
                  ? 'bg-[#0f223d] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5" />
              {pick(
                `قاعة الأساتذة والإعلانات (${teacherAnnouncements.length})`,
                `Salle des profs (${teacherAnnouncements.length})`
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onEnter3DRoom(tab === 'library' ? 'library' : 'teachers_room')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <DoorOpen className="h-4 w-4 text-[#0f223d]" />
            {tab === 'library'
              ? pick('دخول المكتبة 3D', 'Bibliothèque 3D')
              : pick('دخول قاعة الأساتذة 3D', 'Salle profs 3D')}
          </button>
        </div>
      </div>

      {tab === 'library' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-4">
            <form
              onSubmit={handleBorrow}
              className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  {pick('تسجيل إعارة كتاب', 'Emprunter un livre')}
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  {pick('جارية', 'En cours')}:{' '}
                  <strong className="font-mono text-[#0f223d] tabular-nums">
                    {activeLoans.length}
                  </strong>
                </span>
              </div>
              <div>
                <label htmlFor="lb-book" className="block text-xs font-medium text-slate-600">
                  {pick('الكتاب', 'Livre')}
                </label>
                <select
                  id="lb-book"
                  value={borrowBookId}
                  onChange={(e) => setBorrowBookId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
                >
                  {books.map((b) => {
                    const avail = b.totalCopies - (activeLoanCounts.get(b.id) ?? 0);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.title} ({pick('المتوفر', 'Dispo')}: {avail})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label htmlFor="lb-st" className="block text-xs font-medium text-slate-600">
                  {pick('التلميذ المستعير', 'Élève emprunteur')}
                </label>
                <input
                  id="lb-st"
                  type="text"
                  list="lib-students-list"
                  value={borrowStudentName}
                  onChange={(e) => setBorrowStudentName(e.target.value)}
                  placeholder={pick('اختر أو اكتب اسم التلميذ', 'Choisir ou saisir un élève')}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
                />
                <datalist id="lib-students-list">
                  {students.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.className}
                    </option>
                  ))}
                </datalist>
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158]"
              >
                {pick('تأكيد الإعارة', 'Confirmer l’emprunt')}
              </button>
            </form>

            <form
              onSubmit={handleAddBook}
              className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
            >
              <h2 className="text-base font-bold text-slate-900">
                {pick('إضافة كتاب جديد', 'Ajouter un livre')}
              </h2>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={pick('عنوان الكتاب', 'Titre du livre')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder={pick('اسم المؤلف', 'Auteur')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
              <div className="grid grid-cols-3 gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label={pick('تصنيف الكتاب', 'Catégorie')}
                  className="col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:bg-white"
                >
                  {LIBRARY_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={copies}
                  onChange={(e) => setCopies(e.target.value)}
                  aria-label={pick('عدد النسخ', 'Exemplaires')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-sm text-slate-900 focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <BookPlus className="h-4 w-4 text-[#0f223d]" />
                {pick('إضافة للرصيد', 'Ajouter au catalogue')}
              </button>
            </form>
          </div>

          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  {pick('فهرس الكتب', 'Catalogue')}
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={pick('بحث في الكتب...', 'Rechercher un livre...')}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pe-3 ps-9 text-sm text-slate-900 focus:bg-white"
                  />
                </div>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-start text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start">
                        {pick('العنوان والمؤلف', 'Titre & auteur')}
                      </th>
                      <th className="px-3 py-2.5 text-start">{pick('التصنيف', 'Catégorie')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('المتوفر', 'Disponible')}</th>
                      <th className="px-3 py-2.5 text-end">{pick('حذف', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBooks.map((b) => {
                      const loaned = activeLoanCounts.get(b.id) ?? 0;
                      const avail = b.totalCopies - loaned;
                      return (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-900">{b.title}</p>
                            <p className="text-xs text-slate-500">{b.author}</p>
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">{b.category}</td>
                          <td className="px-3 py-2.5 font-mono text-xs font-semibold tabular-nums">
                            <span className={avail > 0 ? 'text-emerald-700' : 'text-rose-600'}>
                              {avail}
                            </span>
                            <span className="text-slate-400"> / {b.totalCopies}</span>
                          </td>
                          <td className="px-3 py-2.5 text-end">
                            <button
                              type="button"
                              onClick={() => onDeleteBook(b.id)}
                              aria-label={pick(`حذف ${b.title}`, `Supprimer ${b.title}`)}
                              className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">
                {pick('الإعارات الجارية وسجل الإرجاع', 'Emprunts & retours')}
              </h2>
              {loans.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  {pick('لا توجد إعارات مسجلة.', 'Aucun emprunt enregistré.')}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {loans
                    .slice()
                    .reverse()
                    .map((l) => (
                      <li
                        key={l.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{l.bookTitle}</p>
                          <p className="text-xs text-slate-500">
                            {l.studentName} ·{' '}
                            <span className="font-mono tabular-nums">{l.borrowDate}</span> ·{' '}
                            <span
                              className={
                                l.returned
                                  ? 'font-semibold text-emerald-700'
                                  : 'font-semibold text-amber-600'
                              }
                            >
                              {l.returned
                                ? pick(`تم الإرجاع (${l.returnDate})`, `Retourné (${l.returnDate})`)
                                : pick('قيد الإعارة', 'En cours')}
                            </span>
                          </p>
                        </div>
                        {!l.returned && (
                          <button
                            type="button"
                            onClick={() => {
                              onReturnBook(l.id);
                              notify(pick('تم تسجيل إرجاع الكتاب.', 'Retour enregistré.'), 'success');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <RotateCcw className="h-3.5 w-3.5 text-[#0f223d]" />
                            {pick('تسجيل الإرجاع', 'Retourner')}
                          </button>
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Stage 11 — Teachers' Room Presence & Announcements */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-[#0f223d]" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {pick('تسجيل حضور الأساتذة بالقاعة', 'Émargement salle des professeurs')}
                </h2>
                <p className="text-xs text-slate-500">
                  {pick('سجل تواجد الأساتذة بالطابق الأرضي قرب الساحة.', 'Pointage des enseignants présents.')}
                </p>
              </div>
            </div>

            <form onSubmit={handleAddPresence} className="flex flex-wrap gap-2">
              <input
                type="text"
                list="room-teachers-list"
                value={presenceName}
                onChange={(e) => setPresenceName(e.target.value)}
                placeholder={pick('اختر أو اكتب اسم الأستاذ...', 'Choisir ou saisir un enseignant...')}
                className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
              <datalist id="room-teachers-list">
                {teachers.map((t) => (
                  <option key={t.id} value={t.name}>
                    {formatSubject(t.subject, lang)}
                  </option>
                ))}
              </datalist>
              <button
                type="submit"
                className="rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163158] whitespace-nowrap"
              >
                {pick('تسجيل الحضور', 'Pointer')}
              </button>
            </form>

            {teacherPresenceLog.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                {pick('لم يُسجل أي حضور اليوم بعد.', 'Aucun pointage enregistré.')}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {teacherPresenceLog
                  .slice()
                  .reverse()
                  .map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{p.teacherName}</p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          {p.date} · {p.time}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteTeacherPresence(p.id)}
                        aria-label={pick('حذف', 'Supprimer')}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-[#c8962e]" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {pick('إعلانات ومذكرات الأساتذة', 'Annonces & notes internes')}
                </h2>
                <p className="text-xs text-slate-500">
                  {pick('سبورة الإعلانات الرسمية داخل قاعة الأساتذة.', 'Tableau d’affichage de la salle des professeurs.')}
                </p>
              </div>
            </div>

            <form onSubmit={handleAddAnnouncement} className="space-y-2.5">
              <textarea
                rows={3}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder={pick('اكتب إعلانًا أو مذكرة للأساتذة...', 'Rédiger une annonce...')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:bg-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#c8962e] px-4 py-2 text-xs font-bold text-[#0b192c] hover:bg-[#d8a73e]"
              >
                {pick('نشر الإعلان', 'Publier l’annonce')}
              </button>
            </form>

            {teacherAnnouncements.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                {pick('لا توجد إعلانات منشورة حاليًا.', 'Aucune annonce publiée.')}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {teacherAnnouncements
                  .slice()
                  .reverse()
                  .map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm leading-relaxed text-slate-800">{a.text}</p>
                        <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                          {a.date} · {a.time}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteAnnouncement(a.id)}
                        aria-label={pick('حذف الإعلان', 'Supprimer')}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
