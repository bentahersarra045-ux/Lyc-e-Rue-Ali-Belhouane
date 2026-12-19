import { useMemo, useState } from 'react';
import { UserPlus, LogIn, ShieldAlert, Languages, PlayCircle, X } from 'lucide-react';
import type { AuthSession, PublicUser, UserRole } from '../types/auth';
import { getRoleLabel, USER_ROLE_GROUPS } from '../types/auth';
import { authenticateLocalUser, clearAllLocalUsers, registerLocalUser } from '../utils/localAuth';
import { SCHOOL_NAME, SCHOOL_NAME_FR } from '../data/constants';
import { useI18n } from '../i18n/translations';
import { TunisianFlag } from './TunisianFlag';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  existingUsersCount: number;
  initialMode?: 'login' | 'register';
  onAuthenticated: (session: AuthSession, remember: boolean, createdUser?: PublicUser) => void;
  onContinueAsGuest: () => void;
  onAccountsCleared?: () => Promise<void> | void;
}

const COURTYARD_PHOTO_URL = '/courtyard.jpg';

export function AuthGate({
  existingUsersCount,
  initialMode,
  onAuthenticated,
  onContinueAsGuest,
  onAccountsCleared,
}: AuthGateProps) {
  const { lang, toggleLang, pick } = useI18n();
  const hasExistingUsers = existingUsersCount > 0;
  const resolvedInitial: 'login' | 'register' =
    !hasExistingUsers ? 'register' : initialMode ?? 'login';

  const [mode, setMode] = useState<'login' | 'register'>(resolvedInitial);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>(hasExistingUsers ? 'supervisor' : 'director');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRegister = mode === 'register';

  const availableRoleGroups = useMemo(() => {
    if (!hasExistingUsers) return USER_ROLE_GROUPS;
    return USER_ROLE_GROUPS.map((group) => ({
      ...group,
      roles: group.roles.filter((r) => r !== 'director'),
    })).filter((group) => group.roles.length > 0);
  }, [hasExistingUsers]);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError(null);
    setConfirmReset(false);
    setPassword('');
    setConfirmPassword('');
  };

  const handleClearAccounts = async () => {
    setBusy(true);
    setError(null);
    try {
      await clearAllLocalUsers();
      await onAccountsCleared?.();
      setDisplayName('');
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      setRole('director');
      setMode('register');
      setConfirmReset(false);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) {
      setError(
        pick('يرجى إدخال اسمك الكامل (حرفين على الأقل).', 'Saisissez votre nom complet (2 caractères min.).')
      );
      return;
    }
    if (password.length < 6) {
      setError(
        pick(
          'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.',
          'Le mot de passe doit contenir au moins 6 caractères.'
        )
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(pick('كلمتا المرور غير متطابقتين.', 'Les mots de passe ne correspondent pas.'));
      return;
    }
    setBusy(true);
    try {
      const targetRole: UserRole = hasExistingUsers && role === 'director' ? 'supervisor' : role;
      const res = await registerLocalUser({
        username,
        displayName,
        role: targetRole,
        password,
      });
      if (!res.ok) {
        if (res.code === 'DUPLICATE') {
          setError(
            pick(
              'اسم المستخدم مستعمل مسبقًا. اختر اسمًا آخر أو سجّل الدخول به.',
              'Cet identifiant existe déjà. Choisissez-en un autre ou connectez-vous.'
            )
          );
        } else if (res.code === 'ROLE_FORBIDDEN') {
          setError(
            pick(
              'يوجد حساب مدير مسبقًا على هذا الجهاز. اختر دورًا آخر لحسابك.',
              'Un compte directeur existe déjà sur cet appareil. Choisissez un autre rôle.'
            )
          );
        } else if (res.code === 'CRYPTO_UNAVAILABLE') {
          setError(
            pick(
              'التشفير الآمن يتطلب اتصال HTTPS أو localhost.',
              'Le chiffrement sécurisé nécessite HTTPS ou localhost.'
            )
          );
        } else {
          setError(
            pick(
              'يرجى إدخال اسم كامل واسم مستخدم (3 أحرف على الأقل).',
              'Veuillez saisir un nom complet et un identifiant (3 caractères min.).'
            )
          );
        }
        return;
      }
      onAuthenticated(
        {
          userId: res.user.id,
          username: res.user.username,
          displayName: res.user.displayName,
          role: res.user.role,
          allowedClasses: res.user.allowedClasses,
          isDemo: false,
          signedInAt: new Date().toISOString(),
        },
        remember,
        res.user
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError(
        pick('يرجى إدخال اسم المستخدم وكلمة المرور.', 'Saisissez votre identifiant et mot de passe.')
      );
      return;
    }
    setBusy(true);
    try {
      const res = await authenticateLocalUser(username, password);
      if (!res.ok) {
        if (res.code === 'DISABLED') {
          setError(
            pick(
              'هذا الحساب معطّل. يمكنك إنشاء حساب جديد أو التواصل مع مدير المعهد.',
              'Ce compte est désactivé. Créez un nouveau compte ou contactez la direction.'
            )
          );
        } else if (res.code === 'CRYPTO_UNAVAILABLE') {
          setError(
            pick(
              'التشفير الآمن يتطلب اتصال HTTPS أو localhost.',
              'Le chiffrement sécurisé nécessite HTTPS ou localhost.'
            )
          );
        } else {
          setError(
            pick(
              'اسم المستخدم أو كلمة المرور غير صحيحة.',
              'Identifiant ou mot de passe incorrect.'
            )
          );
        }
        return;
      }
      onAuthenticated(
        {
          userId: res.user.id,
          username: res.user.username,
          displayName: res.user.displayName,
          role: res.user.role,
          allowedClasses: res.user.allowedClasses,
          isDemo: false,
          signedInAt: new Date().toISOString(),
        },
        remember
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-950/65 text-slate-900 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-dialog-title"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center p-4 sm:p-6">
        <div className="relative grid w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl lg:grid-cols-12">
          <button
            type="button"
            onClick={onContinueAsGuest}
            aria-label={pick('إغلاق والعودة للعبة', 'Fermer et revenir au jeu')}
            className="absolute end-3 top-3 z-20 rounded-lg border border-slate-200 bg-white/90 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Visual identity panel */}
          <div className="relative flex flex-col justify-between overflow-hidden bg-[#0f223d] p-6 text-white sm:p-8 lg:col-span-5">
            <img
              src={COURTYARD_PHOTO_URL}
              alt={pick('ساحة معهد شارع علي بالهوان بنابل', 'Cour du Lycée Rue Ali Belhouane')}
              className="absolute inset-0 h-full w-full object-cover opacity-25"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b192c] via-[#0f223d]/85 to-[#0f223d]/80" />

            <div className="relative z-10 flex items-center justify-between gap-2 pe-8 lg:pe-0">
              <div className="flex items-center gap-2.5">
                <TunisianFlag className="h-6 w-9 rounded border border-white/25" />
                <span className="text-xs font-semibold text-slate-200">
                  {pick('وزارة التربية · نابل', 'Ministère de l’Éducation')}
                </span>
              </div>
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/20"
              >
                <Languages className="h-3.5 w-3.5" />
                {lang === 'ar' ? 'FR' : 'العربية'}
              </button>
            </div>

            <div className="relative z-10 my-6 sm:my-8">
              <h1 className="font-display text-2xl font-extrabold leading-snug text-white">
                {pick(SCHOOL_NAME, SCHOOL_NAME_FR)}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                {pick(
                  'منظومة الإدارة المدرسية والمحاكاة ثلاثية الأبعاد. يمكن لكل شخص إنشاء حسابه الخاص بنفسه أو الدخول واللعب مباشرةً دون قفل.',
                  'Plateforme de gestion scolaire et simulation 3D. Chacun peut créer son propre compte librement ou jouer directement sans verrou.'
                )}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <PWAInstallButton variant="card" />
              </div>
            </div>

            <div className="relative z-10 rounded-xl border border-amber-300/30 bg-amber-950/45 p-3.5 text-xs leading-relaxed text-amber-100">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#f0c254]" />
                <p>
                  {pick(
                    'الحسابات اختيارية ومحلية على هذا الجهاز فقط، والبيانات الحالية تجريبية وهمية. لا تُدخل بيانات تلاميذ حقيقية قبل ترخيص المؤسسة.',
                    'Les comptes sont facultatifs et enregistrés localement sur cet appareil. Les données actuelles sont fictives.'
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Auth form panel */}
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-7">
            <div className="mb-5 flex items-center gap-3 pe-8">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0f223d] text-[#f0c254]">
                {isRegister ? <UserPlus className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
              </div>
              <div>
                <h2 id="auth-dialog-title" className="font-display text-xl font-bold text-[#0f223d]">
                  {isRegister
                    ? pick('إنشاء حسابك الخاص', 'Créer votre propre compte')
                    : pick('تسجيل الدخول بحسابك', 'Connexion à votre compte')}
                </h2>
                <p className="text-xs text-slate-500">
                  {isRegister
                    ? pick(
                        'اختر اسمك واسم المستخدم وكلمة المرور ودورك داخل المعهد.',
                        'Choisissez votre nom, identifiant, mot de passe et rôle dans l’établissement.'
                      )
                    : pick(
                        'أدخل بيانات حسابك الشخصي، أو انتقل إلى إنشاء حساب جديد.',
                        'Saisissez vos identifiants personnels ou créez un nouveau compte.'
                      )}
                </p>
              </div>
            </div>

            {hasExistingUsers && (
              <div
                role="tablist"
                className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isRegister}
                  onClick={() => switchMode('login')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    !isRegister
                      ? 'bg-[#0f223d] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {pick('تسجيل الدخول', 'Se connecter')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isRegister}
                  onClick={() => switchMode('register')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    isRegister
                      ? 'bg-[#0f223d] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {pick('إنشاء حساب جديد', 'Créer un compte')}
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={isRegister ? handleRegister : handleLogin} className="space-y-3.5">
              {isRegister && (
                <div>
                  <label htmlFor="auth-display" className="block text-xs font-semibold text-slate-700">
                    {pick('الاسم الكامل', 'Nom complet')}
                  </label>
                  <input
                    id="auth-display"
                    type="text"
                    required
                    placeholder={pick('مثال: أمين بن سالم', 'Ex : Amine Ben Salem')}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-user" className="block text-xs font-semibold text-slate-700">
                  {pick('اسم المستخدم', 'Identifiant')}
                </label>
                <input
                  id="auth-user"
                  type="text"
                  autoComplete="username"
                  required
                  dir="ltr"
                  placeholder={isRegister ? 'player1' : ''}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white"
                />
              </div>

              {isRegister && (
                <div>
                  <label htmlFor="auth-role" className="block text-xs font-semibold text-slate-700">
                    {pick('الدور / الخطة في المعهد', 'Rôle dans l’établissement')}
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white"
                  >
                    {availableRoleGroups.map((group) => (
                      <optgroup key={group.id} label={pick(group.labelAr, group.labelFr)}>
                        {group.roles.map((r) => (
                          <option key={r} value={r}>
                            {getRoleLabel(r, lang)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  {hasExistingUsers && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      {pick(
                        'كل لاعب يختار دوره بحرية، ويمكن للمدير تعديل أو ترقية أي حساب من قسم الإدارة.',
                        'Chaque joueur choisit librement son rôle ; le directeur peut l’ajuster dans Administration.'
                      )}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="auth-pass" className="block text-xs font-semibold text-slate-700">
                  {pick('كلمة المرور', 'Mot de passe')}
                </label>
                <input
                  id="auth-pass"
                  type="password"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  dir="ltr"
                  placeholder={isRegister ? '••••••••' : ''}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white"
                />
              </div>

              {isRegister && (
                <div>
                  <label htmlFor="auth-pass2" className="block text-xs font-semibold text-slate-700">
                    {pick('تأكيد كلمة المرور', 'Confirmer le mot de passe')}
                  </label>
                  <input
                    id="auth-pass2"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    dir="ltr"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white"
                  />
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#0f223d]"
                />
                {pick('تذكّر تسجيل دخولي على هذا الجهاز', 'Rester connecté sur cet appareil')}
              </label>

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#163158] disabled:opacity-60"
              >
                {isRegister ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                {busy
                  ? pick('جاري التحقق...', 'Vérification...')
                  : isRegister
                  ? pick('إنشاء حسابي والدخول', 'Créer mon compte')
                  : pick('تسجيل الدخول', 'Se connecter')}
              </button>
            </form>

            <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#c8962e]/60 bg-[#fdf8ec] px-4 py-2.5 text-sm font-bold text-[#0f223d] hover:bg-[#f7eccd]"
              >
                <PlayCircle className="h-4 w-4 text-[#c8962e]" />
                {pick('متابعة اللعب مباشرةً بدون حساب', 'Continuer à jouer sans compte')}
              </button>

              {hasExistingUsers && onAccountsCleared && (
                <div className="pt-1 text-center">
                  {confirmReset ? (
                    <div className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                      <p className="leading-relaxed">
                        {pick(
                          'سيتم حذف الحسابات القديمة المحفوظة على هذا المتصفح فقط (مع الإبقاء على بيانات المعهد) لتتمكن من إنشاء حساب جديد.',
                          'Les anciens comptes locaux sur ce navigateur seront supprimés (les données de l’établissement sont conservées).'
                        )}
                      </p>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleClearAccounts}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                        >
                          {pick('تأكيد حذف الحساب القديم', 'Confirmer la suppression')}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmReset(false)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {pick('إلغاء', 'Annuler')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="text-xs font-medium text-rose-600 hover:text-rose-700 hover:underline"
                    >
                      {pick(
                        'إزالة الحساب القديم المحفوظ على هذا الجهاز والبدء بحساب جديد',
                        'Supprimer l’ancien compte local et repartir avec un nouveau compte'
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
