import { ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AuthUser } from '../types.ts';

export type AppView = 'shop' | 'orders' | 'catalog' | 'mobile-guide';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  currentUser: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function TopBar({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  currentUser,
  onOpenAuth,
  onLogout,
}: TopBarProps) {
  const isAdmin = currentUser?.role === 'admin';

  const navItems: { id: AppView; label: string }[] = isAdmin
    ? [
        { id: 'shop', label: 'Shop' },
        { id: 'orders', label: 'Orders' },
        { id: 'catalog', label: 'Catalog CRUD' },
        { id: 'mobile-guide', label: 'Export & Setup' },
      ]
    : [{ id: 'shop', label: 'Shop' }];

  return (
    <header className="sticky top-0 z-30 bg-[#F7F7F5]/90 backdrop-blur-md border-b border-[#111214]/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => onNavigate('shop')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#111214] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-md px-1 -ml-1"
        >
          Noviq
        </motion.button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative text-sm font-medium whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                  isActive ? 'text-[#111214]' : 'text-[#64686E] hover:text-[#111214]'
                }`}
              >
                <span>{item.label}</span>
                {isActive ? (
                  <motion.span
                    layoutId="topNavUnderline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#1D4ED8] rounded-full"
                  />
                ) : null}
              </button>
            );
          })}

          {currentUser ? (
            <button
              type="button"
              onClick={onLogout}
              className="text-sm font-medium whitespace-nowrap shrink-0 py-1.5 text-[#64686E] hover:text-[#111214] transition-colors cursor-pointer"
            >
              Sign Out ({currentUser.name.split(' ')[0]})
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="text-sm font-medium whitespace-nowrap shrink-0 py-1.5 text-[#64686E] hover:text-[#111214] transition-colors cursor-pointer"
            >
              Log In
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={onOpenCart}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#111214] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Bag</span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={cartCount}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.18 }}
                className="font-mono-nums text-xs opacity-90"
              >
                ({cartCount})
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </header>
  );
}
