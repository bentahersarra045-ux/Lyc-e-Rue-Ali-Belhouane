import { useState } from 'react';
import { Download, Smartphone, X, Share2, MoreVertical } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n/translations';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { pick } = useI18n();
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
          <Smartphone className="h-3.5 w-3.5" />
          {pick('التطبيق مثبّت على هذا الجهاز', 'Application installée')}
        </span>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'sidebar'
      ? 'flex w-full items-center justify-center gap-2 rounded-lg border border-[#f0c254]/40 bg-[#163158] px-3 py-2 text-xs font-semibold text-[#f0c254] hover:bg-[#1e4070]'
      : variant === 'card'
      ? 'inline-flex items-center gap-1.5 rounded-lg bg-[#c8962e] px-3.5 py-2 text-xs font-bold text-[#0b192c] hover:bg-[#d8a73e] whitespace-nowrap shrink-0'
      : 'hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#c8962e]/45 bg-[#fdf8ec] px-3 py-1.5 text-xs font-bold text-[#0f223d] hover:bg-[#f7eccd] whitespace-nowrap shrink-0';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={pick('تثبيت التطبيق على الجهاز', 'Installer l’application')}
        className={buttonClass}
      >
        <Download className={`h-3.5 w-3.5 ${variant === 'card' ? 'text-[#0b192c]' : 'text-[#c8962e]'}`} />
        <span>{pick('تثبيت التطبيق', 'Installer')}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f223d] text-[#f0c254]">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0f223d]">
                    {pick('تثبيت التطبيق على جهازك', 'Installer l’application')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {pick('معهد شارع علي بالهوان بنابل (PWA)', 'Lycée Ali Belhouane (PWA)')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={pick('إغلاق', 'Fermer')}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f223d] text-xs font-bold text-white">
                    1
                  </span>
                  <span>
                    {pick(
                      'افتح التطبيق في متصفح Safari ثم اضغط على زر المشاركة في الشريط السفلي.',
                      'Ouvrez le site dans Safari puis appuyez sur le bouton Partager.'
                    )}{' '}
                    <Share2 className="inline h-3.5 w-3.5 text-[#1f4478]" />
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f223d] text-xs font-bold text-white">
                    2
                  </span>
                  <span>
                    {pick(
                      'اختر «إضافة إلى الشاشة الرئيسية» ثم اضغط «إضافة».',
                      'Sélectionnez « Sur l’écran d’accueil » puis appuyez sur « Ajouter ».'
                    )}
                  </span>
                </li>
              </ol>
            ) : isAndroid ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f223d] text-xs font-bold text-white">
                    1
                  </span>
                  <span>
                    {pick(
                      'افتح التطبيق في متصفح Chrome أو Edge واضغط على قائمة النقاط الثلاث أعلى المتصفح.',
                      'Ouvrez l’application dans Chrome ou Edge puis touchez le menu ⋮.'
                    )}{' '}
                    <MoreVertical className="inline h-3.5 w-3.5 text-[#1f4478]" />
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f223d] text-xs font-bold text-white">
                    2
                  </span>
                  <span>
                    {pick(
                      'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» لتثبيته كتطبيق مستقل.',
                      'Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'
                    )}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f223d] text-xs font-bold text-white">
                    1
                  </span>
                  <span>
                    {pick(
                      'افتح الرابط في متصفح Chrome أو Edge (خارج إطار المعاينة إن أمكن).',
                      'Ouvrez le lien dans Chrome ou Edge (dans un onglet dédié).'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f223d] text-xs font-bold text-white">
                    2
                  </span>
                  <span>
                    {pick(
                      'اضغط على أيقونة التثبيت في شريط العنوان أو من قائمة المتصفح «تثبيت التطبيق».',
                      'Cliquez sur l’icône d’installation dans la barre d’adresse.'
                    )}
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#0f223d] py-2.5 text-sm font-semibold text-white hover:bg-[#163158]"
            >
              {pick('حسنًا', 'Compris')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
