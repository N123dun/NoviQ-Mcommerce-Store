import { Layers, LogIn, LogOut, PackageCheck, ShoppingBag, Store } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AuthUser } from '../types.ts';
import type { AppView } from './TopBar.tsx';

interface MobileBottomBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  currentUser: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function MobileBottomBar({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  currentUser,
  onOpenAuth,
  onLogout,
}: MobileBottomBarProps) {
  const isAdmin = currentUser?.role === 'admin';

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/92 backdrop-blur-md border-t border-[#111214]/[0.08] pb-safe"
    >
      <div className={`grid ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'} h-14 items-center`}>
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => onNavigate('shop')}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
            activeView === 'shop' ? 'text-[#1D4ED8]' : 'text-[#64686E]'
          }`}
        >
          <Store className="w-5 h-5 stroke-[1.75]" />
          <span>Shop</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={onOpenCart}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#64686E] hover:text-[#111214] transition-colors cursor-pointer relative"
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5 stroke-[1.75]" />
            <AnimatePresence>
              {cartCount > 0 ? (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1D4ED8] text-white font-mono-nums text-[10px] flex items-center justify-center"
                >
                  {cartCount}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </div>
          <span>Bag</span>
        </motion.button>

        {isAdmin ? (
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onNavigate('orders')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                activeView === 'orders' ? 'text-[#1D4ED8]' : 'text-[#64686E]'
              }`}
            >
              <PackageCheck className="w-5 h-5 stroke-[1.75]" />
              <span>Orders</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onNavigate('catalog')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                activeView === 'catalog' ? 'text-[#1D4ED8]' : 'text-[#64686E]'
              }`}
            >
              <Layers className="w-5 h-5 stroke-[1.75]" />
              <span>Manage</span>
            </motion.button>
          </>
        ) : currentUser ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onLogout}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#64686E] cursor-pointer"
          >
            <LogOut className="w-5 h-5 stroke-[1.75]" />
            <span>Sign Out</span>
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onOpenAuth}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#64686E] cursor-pointer"
          >
            <LogIn className="w-5 h-5 stroke-[1.75]" />
            <span>Log In</span>
          </motion.button>
        )}
      </div>
    </nav>
  );
}
