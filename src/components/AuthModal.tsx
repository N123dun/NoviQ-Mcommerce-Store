import { Lock, Shield, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { api } from '../api/client.ts';
import type { AuthStatusInfo, AuthUser, UserRole } from '../types.ts';

interface AuthModalProps {
  open: boolean;
  initialRole?: UserRole;
  initialMode?: 'login' | 'register';
  reasonMessage?: string | null;
  onClose: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

export function AuthModal({
  open,
  initialRole = 'user',
  initialMode = 'login',
  reasonMessage,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [role, setRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setRole(initialRole);
      setMode(initialMode);
      setErrorMsg(null);
      api
        .getAuthStatus()
        .then(setAuthStatus)
        .catch(() => {});
    }
  }, [open, initialRole, initialMode]);

  const isFirstRunAdminSetup =
    role === 'admin' &&
    mode === 'register' &&
    Boolean(authStatus) &&
    !authStatus?.hasAdmin &&
    !authStatus?.inviteCodeRequired;
  const adminRegistrationLocked =
    role === 'admin' &&
    mode === 'register' &&
    Boolean(authStatus?.hasAdmin) &&
    !authStatus?.inviteCodeRequired;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (mode === 'register') {
        const res = await api.register({
          name,
          email,
          password,
          role,
          adminCode: role === 'admin' ? adminCode : undefined,
        });
        onAuthenticated(res.token, res.user);
      } else {
        const res = await api.login({ email, password, role });
        onAuthenticated(res.token, res.user);
      }
      setPassword('');
      setAdminCode('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="auth-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={onClose}
        >
          <motion.div
            key="auth-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md bg-white rounded-2xl border border-[#111214]/[0.08] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="auth-modal-title" className="font-display text-xl font-bold text-[#111214]">
                  {role === 'admin' ? 'Admin Access' : 'Customer Account'}
                </h2>
                <p className="text-xs text-[#64686E] mt-1">
                  {reasonMessage ||
                    (role === 'admin'
                      ? 'Admin login is required for inventory, orders, and system exports.'
                      : 'Log in or register to complete purchases in the Shop.')}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#64686E] hover:text-[#111214] hover:bg-[#F7F7F5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Role Selector */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F7F7F5] rounded-xl border border-[#111214]/[0.06]">
              {(['user', 'admin'] as const).map((r) => {
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRole(r);
                      setErrorMsg(null);
                    }}
                    className={`relative min-h-[40px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      active ? 'text-[#111214]' : 'text-[#64686E]'
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="authRoleTab"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-sm"
                      />
                    ) : null}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      {r === 'user' ? (
                        <User className="w-3.5 h-3.5" />
                      ) : (
                        <Shield className="w-3.5 h-3.5" />
                      )}
                      <span>{r === 'user' ? 'Customer' : 'Admin'}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Mode Switch (Login / Register) */}
            <div className="flex border-b border-[#111214]/[0.08]">
              {(['login', 'register'] as const).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMode(m);
                      setErrorMsg(null);
                    }}
                    className={`relative flex-1 pb-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      active ? 'text-[#111214]' : 'text-[#64686E]'
                    }`}
                  >
                    <span>{m === 'login' ? 'Log In' : 'Register'}</span>
                    {active ? (
                      <motion.span
                        layoutId="authModeLine"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#1D4ED8]"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {isFirstRunAdminSetup ? (
              <div className="p-3 rounded-xl bg-[#1D4ED8]/[0.06] border border-[#1D4ED8]/20 text-xs text-[#111214]">
                First-run Admin Setup: Register the primary administrator account for this store.
              </div>
            ) : null}

            {adminRegistrationLocked ? (
              <div className="p-3 rounded-xl bg-[#F7F7F5] border border-[#111214]/[0.1] text-xs text-[#64686E]">
                The primary Admin account is already registered. Please switch to Log In, or configure{' '}
                <code className="font-mono-nums text-[#111214]">ADMIN_INVITE_CODE</code> in{' '}
                <code className="font-mono-nums text-[#111214]">.env</code> to add another Admin.
              </div>
            ) : null}

            {errorMsg ? (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' ? (
                <div>
                  <label className="block text-xs font-medium text-[#111214] mb-1">Full Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={role === 'admin' ? 'Store Administrator' : 'Kasun Perera'}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              ) : null}

              <div>
                <label className="block text-xs font-medium text-[#111214] mb-1">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.lk"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111214] mb-1">Password</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              {role === 'admin' && mode === 'register' && authStatus?.inviteCodeRequired ? (
                <div>
                  <label className="block text-xs font-medium text-[#111214] mb-1">
                    Admin Invite Code
                  </label>
                  <input
                    required
                    type="password"
                    value={adminCode}
                    onChange={(e) => setAdminCode(e.target.value)}
                    placeholder="Enter server ADMIN_INVITE_CODE"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#111214]/15 text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              ) : null}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                disabled={
                  submitting ||
                  (role === 'admin' && mode === 'register' && !authStatus) ||
                  Boolean(adminRegistrationLocked)
                }
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#1E40AF] disabled:opacity-45 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Please wait...'
                    : mode === 'register'
                      ? `Create ${role === 'admin' ? 'Admin' : 'Customer'} Account`
                      : `Log In as ${role === 'admin' ? 'Admin' : 'Customer'}`}
                </span>
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
