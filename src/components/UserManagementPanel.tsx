import { useState } from 'react';
import { Shield, UserPlus, Trash2, KeyRound, Power, Lock, Layers } from 'lucide-react';
import type { AccountTier, AuthSession, PublicUser, UserRole } from '../types/auth';
import {
  getAccountTier,
  getRoleLabel,
  isSupervisorRole,
  ROLE_LABELS,
  USER_ROLE_GROUPS,
} from '../types/auth';
import type { SchoolClass, ToastMessage } from '../types/school';
import {
  clearAllLocalUsers,
  createLocalUser,
  deleteLocalUser,
  resetLocalUserPassword,
  toggleLocalUserActive,
  updateLocalUserAllowedClasses,
  updateLocalUserRole,
} from '../utils/localAuth';
import { useI18n } from '../i18n/translations';

interface UserManagementPanelProps {
  session: AuthSession;
  users: PublicUser[];
  classes?: SchoolClass[];
  onRefreshUsers: () => Promise<void>;
  onUpgradeDemoSession: (user: PublicUser) => void;
  onAudit?: (
    summaryAr: string,
    summaryFr: string,
    action: 'role' | 'create' | 'delete' | 'update'
  ) => void;
  canManageUsers: boolean;
  onAccountCreated?: (user: PublicUser) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
}

const TIER_META: Record<AccountTier, { ar: string; fr: string; cls: string }> = {
  director: { ar: 'مدير', fr: 'Directeur', cls: 'bg-[#0f223d] text-[#f0c254]' },
  supervisor: { ar: 'قيّم', fr: 'Surveillant', cls: 'bg-sky-100 text-sky-800' },
  guard: { ar: 'حارس', fr: 'Sécurité', cls: 'bg-amber-100 text-amber-900' },
  admin: { ar: 'إدارة ومالية', fr: 'Admin & Finance', cls: 'bg-slate-200 text-slate-800' },
  viewer: { ar: 'مُطّلع', fr: 'Lecteur', cls: 'bg-slate-100 text-slate-600' },
};


export function UserManagementPanel({
  session,
  users,
  classes = [],
  onRefreshUsers,
  onUpgradeDemoSession,
  onAudit,
  canManageUsers,
  onAccountCreated,
  notify,
}: UserManagementPanelProps) {
  const { lang, pick } = useI18n();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>(users.length === 0 ? 'director' : 'admin');
  const [password, setPassword] = useState('');
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [scopeTargetId, setScopeTargetId] = useState<string | null>(null);
  const [scopeDraft, setScopeDraft] = useState<string[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const renderRoleOptions = () =>
    USER_ROLE_GROUPS.map((group) => (
      <optgroup key={group.id} label={pick(group.labelAr, group.labelFr)}>
        {group.roles.map((r) => (
          <option key={r} value={r}>
            {getRoleLabel(r, lang)}
          </option>
        ))}
      </optgroup>
    ));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const targetRole: UserRole = users.length === 0 ? 'director' : role;
      const res = await createLocalUser({
        displayName,
        username,
        role: targetRole,
        password,
      });
      if (!res.ok) {
        if (res.code === 'DUPLICATE') {
          notify(pick('اسم المستخدم مستعمل مسبقًا.', 'Identifiant déjà utilisé.'), 'error');
        } else if (res.code === 'WEAK_PASSWORD') {
          notify(
            pick('كلمة المرور يجب أن تكون 6 أحرف على الأقل.', 'Mot de passe : 6 caractères min.'),
            'warning'
          );
        } else if (res.code === 'CRYPTO_UNAVAILABLE') {
          notify(pick('التشفير يتطلب HTTPS أو localhost.', 'HTTPS ou localhost requis.'), 'error');
        } else {
          notify(pick('يرجى التثبت من البيانات المدخلة.', 'Vérifiez les champs saisis.'), 'warning');
        }
        return;
      }
      if (session.isDemo && res.user.role === 'director') {
        onUpgradeDemoSession(res.user);
      }
      await onRefreshUsers();
      onAccountCreated?.(res.user);
      onAudit?.(
        `إنشاء حساب جديد: ${res.user.displayName} (@${res.user.username})`,
        `Création du compte : ${res.user.displayName} (@${res.user.username})`,
        'create'
      );
      setDisplayName('');
      setUsername('');
      setPassword('');
      setRole('admin');
      notify(pick('تم إنشاء الحساب بنجاح.', 'Compte créé avec succès.'), 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (id: string, nextRole: UserRole) => {
    const target = users.find((u) => u.id === id);
    const ok = await updateLocalUserRole(id, nextRole);
    if (!ok) {
      notify(
        pick('لا يمكن إزالة صلاحية آخر مدير نشط.', 'Impossible de retirer le dernier directeur actif.'),
        'warning'
      );
      return;
    }
    await onRefreshUsers();
    onAudit?.(
      `تغيير صلاحية ${target?.displayName ?? id} إلى ${getRoleLabel(nextRole, 'ar')}`,
      `Changement de rôle pour ${target?.displayName ?? id} : ${getRoleLabel(nextRole, 'fr')}`,
      'role'
    );
    notify(pick('تم تحديث الصلاحية.', 'Rôle mis à jour.'), 'success');
  };

  const handleOpenScope = (u: PublicUser) => {
    if (scopeTargetId === u.id) {
      setScopeTargetId(null);
      return;
    }
    setScopeTargetId(u.id);
    setScopeDraft(u.allowedClasses ? [...u.allowedClasses] : []);
  };

  const handleSaveScope = async (u: PublicUser) => {
    setBusy(true);
    try {
      const ok = await updateLocalUserAllowedClasses(u.id, scopeDraft);
      if (ok) {
        await onRefreshUsers();
        onAudit?.(
          scopeDraft.length === 0
            ? `تعميم صلاحية الأقسام للقيّم ${u.displayName} (جميع الأقسام)`
            : `تحديد ${scopeDraft.length} قسمًا للقيّم ${u.displayName}`,
          scopeDraft.length === 0
            ? `Accès à toutes les classes pour ${u.displayName}`
            : `${scopeDraft.length} classe(s) attribuée(s) à ${u.displayName}`,
          'role'
        );
        setScopeTargetId(null);
        notify(
          pick('تم حفظ الأقسام المسموح بها بنجاح.', 'Classes autorisées enregistrées.'),
          'success'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (id: string) => {
    const ok = await toggleLocalUserActive(id);
    if (!ok) {
      notify(
        pick('لا يمكن تعطيل آخر مدير نشط.', 'Impossible de désactiver le dernier directeur actif.'),
        'warning'
      );
      return;
    }
    await onRefreshUsers();
    notify(pick('تم تحديث حالة الحساب.', 'Statut du compte mis à jour.'), 'info');
  };

  const handleDelete = async (id: string) => {
    if (id === session.userId) {
      notify(pick('لا يمكنك حذف حسابك النشط حاليًا.', 'Vous ne pouvez pas supprimer votre propre compte.'), 'warning');
      return;
    }
    const target = users.find((u) => u.id === id);
    const ok = await deleteLocalUser(id);
    if (!ok) {
      notify(
        pick('لا يمكن حذف آخر مدير نشط.', 'Impossible de supprimer le dernier directeur actif.'),
        'warning'
      );
      return;
    }
    await onRefreshUsers();
    onAudit?.(
      `حذف الحساب: ${target?.displayName ?? id}`,
      `Suppression du compte : ${target?.displayName ?? id}`,
      'delete'
    );
    notify(pick('تم حذف الحساب.', 'Compte supprimé.'), 'info');
  };

  const handleResetPass = async (id: string) => {
    if (resetPassword.length < 6) {
      notify(pick('كلمة المرور يجب أن تكون 6 أحرف على الأقل.', '6 caractères minimum.'), 'warning');
      return;
    }
    const ok = await resetLocalUserPassword(id, resetPassword);
    if (ok) {
      notify(pick('تم تغيير كلمة المرور بنجاح.', 'Mot de passe mis à jour.'), 'success');
      setResetTargetId(null);
      setResetPassword('');
    }
  };

  if (!canManageUsers) {
    return (
      <div className="no-print rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-slate-100 p-2.5 text-[#0f223d]">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {pick('حسابك وصلاحياتك الحالية', 'Votre compte et vos permissions')}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {session.displayName} —{' '}
              <span className="font-semibold text-[#0f223d]">{getRoleLabel(session.role, lang)}</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'fr' ? ROLE_LABELS[session.role]?.descFr : ROLE_LABELS[session.role]?.descAr}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="users-security-panel" className="no-print rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[#0f223d] p-2.5 text-[#f0c254]">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {pick('إدارة الحسابات والصلاحيات (محليًا)', 'Comptes utilisateurs & rôles (local)')}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {pick(
                'تحكّم في حسابات المدير ومكاتب الإدارة والقيّمين وخلية المحاسبة والحراس على هذا الجهاز. كلمات المرور مشفّرة محليًا (PBKDF2-SHA256) ولا تُرسل إلى أي جهة.',
                'Gérez les accès sur cet appareil. Les mots de passe sont hachés localement (PBKDF2-SHA256).'
              )}
            </p>
          </div>
        </div>
        {session.isDemo && users.length === 0 ? (
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
            {pick('الحسابات اختيارية — وضع اللعب المفتوح', 'Comptes facultatifs — accès ouvert')}
          </span>
        ) : (
          users.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClearAll ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await clearAllLocalUsers();
                        await onRefreshUsers();
                        setConfirmClearAll(false);
                        notify(
                          pick(
                            'تم حذف الحسابات المحلية والعودة لوضع اللعب المفتوح.',
                            'Comptes locaux supprimés. Accès ouvert rétabli.'
                          ),
                          'info'
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    {pick('تأكيد حذف الحسابات', 'Confirmer la suppression')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {pick('إلغاء', 'Annuler')}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  {pick('إزالة الحسابات والعودة للفتح المباشر', 'Supprimer les comptes locaux')}
                </button>
              )}
            </div>
          )
        )}
      </div>

      <form
        onSubmit={handleCreate}
        className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <input
          type="text"
          required
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder={pick('الاسم الكامل', 'Nom complet')}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
        />
        <input
          type="text"
          required
          dir={username ? 'ltr' : undefined}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={pick('اسم المستخدم (admin1)', 'Identifiant (ex: admin1)')}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
        />
        <select
          value={users.length === 0 ? 'director' : role}
          disabled={users.length === 0}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
        >
          {renderRoleOptions()}
        </select>
        <input
          type="password"
          required
          minLength={6}
          dir={password ? 'ltr' : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={pick('كلمة مرور (6+ أحرف)', 'Mot de passe (6+ car.)')}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#163158] disabled:opacity-60"
        >
          <UserPlus className="h-3.5 w-3.5" />
          {users.length === 0
            ? pick('إنشاء أول مدير', 'Créer le directeur')
            : pick('إضافة حساب', 'Ajouter un compte')}
        </button>
      </form>

      {users.length === 0 ? (
        <p className="mt-4 text-center text-xs text-slate-500">
          {pick(
            'لا توجد حسابات محلية بعد. أضف أول حساب مدير أعلاه لتفعيل الصلاحيات المتعددة.',
            'Aucun compte local pour le moment. Créez le premier directeur ci-dessus.'
          )}
        </p>
      ) : (
        <div className="mt-4 divide-y divide-slate-100">
          {users.map((u) => {
            const tier = TIER_META[getAccountTier(u.role)];
            const supervisor = isSupervisorRole(u.role);
            const scopeCount = u.allowedClasses?.length ?? 0;
            return (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-semibold text-slate-900">
                      {u.displayName}{' '}
                      {u.id === session.userId && (
                        <span className="text-xs font-normal text-[#1f4478]">
                          ({pick('أنت', 'Vous')})
                        </span>
                      )}
                    </p>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${tier.cls}`}>
                      {pick(tier.ar, tier.fr)}
                    </span>
                    {!u.active && (
                      <span className="text-xs font-semibold text-rose-600">
                        {pick('معطّل', 'Désactivé')}
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-slate-500" dir="ltr">
                    @{u.username}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {lang === 'fr' ? ROLE_LABELS[u.role]?.descFr : ROLE_LABELS[u.role]?.descAr}
                  </p>
                  {supervisor && (
                    <p className="mt-0.5 text-[11px] font-medium text-sky-800">
                      {scopeCount === 0
                        ? pick('نطاق الأقسام: جميع الأقسام (افتراضي)', 'Portée : toutes les classes')
                        : pick(
                            `نطاق الأقسام: ${scopeCount} قسمًا محددًا`,
                            `Portée : ${scopeCount} classe(s) autorisée(s)`
                          )}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={u.role}
                    aria-label={pick('تغيير الصلاحية', 'Changer le rôle')}
                    onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    {renderRoleOptions()}
                  </select>
                  {supervisor && classes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleOpenScope(u)}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {pick('الأقسام المسموح بها', 'Classes')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setResetTargetId(resetTargetId === u.id ? null : u.id);
                      setResetPassword('');
                    }}
                    title={pick('تغيير كلمة المرور', 'Changer le mot de passe')}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(u.id)}
                    title={u.active ? pick('تعطيل الحساب', 'Désactiver') : pick('تفعيل الحساب', 'Activer')}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <Power className={`h-3.5 w-3.5 ${u.active ? 'text-emerald-600' : 'text-rose-500'}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(u.id)}
                    title={pick('حذف الحساب', 'Supprimer')}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {scopeTargetId === u.id && (
                  <div className="w-full rounded-xl border border-sky-200 bg-sky-50/50 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900">
                        {pick(
                          `تحديد الأقسام المسموح بها لـ ${u.displayName} (اتركها فارغة لإتاحة جميع الأقسام)`,
                          `Classes autorisées pour ${u.displayName} (vide = toutes les classes)`
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => setScopeDraft([])}
                        className="text-[11px] font-semibold text-[#1f4478] hover:underline"
                      >
                        {pick('إتاحة جميع الأقسام', 'Toutes les classes')}
                      </button>
                    </div>
                    <div className="mt-2.5 grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto pe-1 sm:grid-cols-3 md:grid-cols-4">
                      {classes.map((cls) => {
                        const checked = scopeDraft.includes(cls.id);
                        return (
                          <label
                            key={cls.id}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                              checked
                                ? 'border-sky-400 bg-white text-sky-900'
                                : 'border-slate-200 bg-white/70 text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setScopeDraft((prev) =>
                                  prev.includes(cls.id)
                                    ? prev.filter((id) => id !== cls.id)
                                    : [...prev, cls.id]
                                )
                              }
                              className="h-3.5 w-3.5 rounded border-slate-300 text-[#0f223d]"
                            />
                            <span className="truncate">{lang === 'fr' ? cls.nameFr : cls.name}</span>
                          </label>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setScopeTargetId(null)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {pick('إلغاء', 'Annuler')}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveScope(u)}
                        className="rounded-lg bg-[#0f223d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#163158] disabled:opacity-60"
                      >
                        {pick('حفظ النطاق', 'Enregistrer')}
                      </button>
                    </div>
                  </div>
                )}

                {resetTargetId === u.id && (
                  <div className="flex w-full items-center gap-2 pt-1">
                    <input
                      type="password"
                      minLength={6}
                      dir={resetPassword ? 'ltr' : undefined}
                      value={resetPassword}
                      onChange={(e) => setResetPassword(e.target.value)}
                      placeholder={pick('كلمة المرور الجديدة (6+ أحرف)', 'Nouveau mot de passe (6+ car.)')}
                      className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleResetPass(u.id)}
                      className="rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163158]"
                    >
                      {pick('حفظ', 'Enregistrer')}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
