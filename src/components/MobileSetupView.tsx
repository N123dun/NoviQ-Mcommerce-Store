import {
  Check,
  Copy,
  Database,
  Download,
  FileText,
  FolderArchive,
  Server,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { api } from '../api/client.ts';
import type { DatabaseStatusInfo, PayHereStatusInfo } from '../types.ts';

interface MobileSetupViewProps {
  payhereStatus: PayHereStatusInfo | null;
}

export function MobileSetupView({ payhereStatus }: MobileSetupViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<DatabaseStatusInfo | null>(null);
  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  useEffect(() => {
    api
      .getHealth()
      .then((res) => setDbStatus(res.database))
      .catch(() => {});
  }, []);

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const triggerDownload = async (key: string, url: string, fallbackName: string) => {
    setDownloadingKey(key);
    setDownloadError(null);
    try {
      await api.downloadProtectedFile(url, fallbackName);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingKey(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-8 max-w-5xl"
    >
      <div className="border-b border-[#111214]/[0.08] pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111214]">
          Admin Project Export, SRS, MySQL &amp; Mobile Setup
        </h1>
        <p className="text-sm text-[#64686E] mt-1">
          Download the full localhost-ready project archive (Express REST API, live MySQL support, TailwindCSS UI, React Native Expo app), IEEE SRS, and MySQL database script.
        </p>
      </div>

      {/* Downloadable Deliverables */}
      <section className="bg-white rounded-2xl border border-[#111214]/[0.08] p-6 space-y-5">
        {downloadError ? (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {downloadError}
          </div>
        ) : null}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#111214]">
              Complete Submission Bundle (.zip)
            </h2>
            <p className="text-sm text-[#64686E]">
              Includes Express REST API + MySQL driver, <code className="font-mono-nums text-[#111214]">mobile-expo/</code>, <code className="font-mono-nums text-[#111214]">payhere.env.example</code>, <code className="font-mono-nums text-[#111214]">docs/SRS_Noviq_MCommerce.md</code>, and <code className="font-mono-nums text-[#111214]">database/noviq_mcommerce_mysql.sql</code>.
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={downloadingKey === 'zip'}
            onClick={() =>
              triggerDownload('zip', '/api/export/project-zip', 'noviq-mcommerce-complete.zip')
            }
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#1E40AF] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderArchive className="w-4 h-4" />
            <span>
              {downloadingKey === 'zip' ? 'Packaging ZIP...' : 'Download Full Project (.zip)'}
            </span>
          </motion.button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#111214]/[0.06]">
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={downloadingKey === 'srs'}
            onClick={() =>
              triggerDownload('srs', '/api/export/srs', 'SRS_Noviq_MCommerce.md')
            }
            className="min-h-[48px] p-4 rounded-xl bg-[#F7F7F5] border border-[#111214]/[0.08] hover:border-[#1D4ED8] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="w-5 h-5 text-[#1D4ED8] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111214] truncate">
                  SRS Document (IEEE 830)
                </p>
                <p className="text-xs text-[#64686E] font-mono-nums truncate">
                  SRS_Noviq_MCommerce.md
                </p>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#64686E] shrink-0" />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={downloadingKey === 'mysql'}
            onClick={() =>
              triggerDownload('mysql', '/api/export/mysql', 'noviq_mcommerce_mysql.sql')
            }
            className="min-h-[48px] p-4 rounded-xl bg-[#F7F7F5] border border-[#111214]/[0.08] hover:border-[#1D4ED8] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Database className="w-5 h-5 text-[#1D4ED8] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111214] truncate">
                  MySQL 8.0+ Database Script
                </p>
                <p className="text-xs text-[#64686E] font-mono-nums truncate">
                  noviq_mcommerce_mysql.sql
                </p>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#64686E] shrink-0" />
          </motion.button>
        </div>
      </section>

      {/* Database & PayHere Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-[#111214]/[0.08] p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-[#1D4ED8]" />
              <h2 className="font-display text-base font-semibold text-[#111214]">
                Database Engine
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#1D4ED8]">
              {dbStatus?.driver === 'mysql' ? 'MySQL Active' : 'JSON Store (Localhost Ready)'}
            </span>
          </div>
          <p className="text-xs text-[#64686E] leading-relaxed">
            {dbStatus?.message || 'Supports MySQL 8.0+ on localhost via DB_DRIVER=mysql in .env.'}
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-[#111214]/[0.08] p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#1D4ED8]" />
              <h2 className="font-display text-base font-semibold text-[#111214]">
                PayHere Sandbox Gateway
              </h2>
            </div>
            <span
              className={`text-xs font-semibold ${
                payhereStatus?.configured ? 'text-emerald-700' : 'text-[#1D4ED8]'
              }`}
            >
              {payhereStatus?.configured
                ? `Credentials Active (${payhereStatus.mode}${
                    payhereStatus.merchantIdPreview ? ` · ID ${payhereStatus.merchantIdPreview}` : ''
                  })`
                : 'Sandbox Demo Mode'}
            </span>
          </div>
          <p className="text-xs text-[#64686E] leading-relaxed">
            MD5 request signing and IPN verification run strictly on Express. Copy <code className="font-mono-nums text-[#111214]">payhere.env.example</code> to <code className="font-mono-nums text-[#111214]">.env</code> for localhost runs.
          </p>
        </section>
      </div>

      {/* Localhost + Expo steps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-[#111214]/[0.08] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-[#111214]" />
            <h2 className="font-display text-base font-semibold text-[#111214]">
              1. Run Backend + Web on Localhost
            </h2>
          </div>
          <p className="text-xs text-[#64686E] leading-relaxed">
            Open the folder containing <code className="font-mono-nums text-[#111214]">package.json</code> in Android Studio or IntelliJ IDEA, create <code className="font-mono-nums text-[#111214]">.env</code> from <code className="font-mono-nums text-[#111214]">payhere.env.example</code> with your MySQL and PayHere credentials, and run:
          </p>
          <div className="relative bg-[#F7F7F5] rounded-xl p-3.5 border border-[#111214]/[0.08] font-mono-nums text-xs text-[#111214] space-y-1">
            <div>Copy-Item payhere.env.example .env</div>
            <div>npm install</div>
            <div>npm run dev</div>
            <button
              type="button"
              onClick={() =>
                copyText('local', 'Copy-Item payhere.env.example .env; npm install; npm run dev')
              }
              aria-label="Copy localhost command"
              className="absolute top-2.5 right-2.5 p-1.5 rounded-lg hover:bg-white cursor-pointer"
            >
              {copiedId === 'local' ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          <p className="text-xs text-[#64686E]">
            Active API base: <code className="font-mono-nums text-[#111214]">{originUrl}/api</code>
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-[#111214]/[0.08] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-[#111214]" />
            <h2 className="font-display text-base font-semibold text-[#111214]">
              2. Run React Native on Expo Go
            </h2>
          </div>
          <p className="text-xs text-[#64686E] leading-relaxed">
            Open a second terminal inside <code className="font-mono-nums text-[#111214]">mobile-expo/</code>, configure <code className="font-mono-nums text-[#111214]">EXPO_PUBLIC_API_URL</code>, and start Expo:
          </p>
          <div className="relative bg-[#F7F7F5] rounded-xl p-3.5 border border-[#111214]/[0.08] font-mono-nums text-xs text-[#111214] space-y-1">
            <div>cd mobile-expo</div>
            <div>npm install</div>
            <div>npx expo start</div>
            <button
              type="button"
              onClick={() => copyText('expo', 'cd mobile-expo && npm install && npx expo start')}
              aria-label="Copy expo command"
              className="absolute top-2.5 right-2.5 p-1.5 rounded-lg hover:bg-white cursor-pointer"
            >
              {copiedId === 'expo' ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          <p className="text-xs text-[#64686E]">
            Scan the QR code in Expo Go, or press <code className="font-mono-nums text-[#111214]">a</code> for Android Studio Emulator.
          </p>
        </section>
      </div>
    </motion.div>
  );
}
