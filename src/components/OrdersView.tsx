import { CheckCircle2, Clock, CreditCard, ExternalLink, Trash2, XCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { api, formatLkr } from '../api/client.ts';
import type { Order, OrderStatus, PayHereCheckoutSession, PayHereStatusInfo } from '../types.ts';
import { ProductImage } from './ProductImage.tsx';

interface OrdersViewProps {
  orders: Order[];
  loading: boolean;
  payhereStatus: PayHereStatusInfo | null;
  highlightOrderId?: string | null;
  onOrderUpdated: (order: Order) => void;
  onOrderDeleted: (id: string) => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Awaiting Payment',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export function OrdersView({
  orders,
  loading,
  payhereStatus,
  highlightOrderId,
  onOrderUpdated,
  onOrderDeleted,
}: OrdersViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeSessions, setActiveSessions] = useState<Record<string, PayHereCheckoutSession>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setBusyId(orderId);
    setErrorMsg(null);
    try {
      const { order } = await api.updateOrderStatus(orderId, nextStatus);
      onOrderUpdated(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setBusyId(orderId);
    setErrorMsg(null);
    try {
      await api.deleteOrder(orderId);
      onOrderDeleted(orderId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete order.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePreparePayHere = async (orderId: string) => {
    setBusyId(orderId);
    setErrorMsg(null);
    try {
      const session = await api.createPayHereSession(orderId);
      setActiveSessions((prev) => ({ ...prev, [orderId]: session }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign PayHere session.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSimulate = async (orderId: string, outcome: 'PAID' | 'FAILED') => {
    setBusyId(orderId);
    setErrorMsg(null);
    try {
      const { order } = await api.simulatePayHereOutcome(orderId, outcome);
      onOrderUpdated(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update sandbox state.');
    } finally {
      setBusyId(null);
    }
  };

  const renderPaymentIcon = (status: Order['paymentStatus']) => {
    if (status === 'PAID' || status === 'COD_DUE') {
      return <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />;
    }
    if (status === 'FAILED' || status === 'CANCELLED' || status === 'CHARGEDBACK') {
      return <XCircle className="w-4 h-4 text-red-700 shrink-0" />;
    }
    return <Clock className="w-4 h-4 text-[#1D4ED8] shrink-0" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#111214]/[0.08] pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111214]">
            Orders &amp; Transactions
          </h1>
          <p className="text-sm text-[#64686E] mt-1">
            Track fulfillment status, PayHere Sandbox payment verification, and order records.
          </p>
        </div>
        <span className="font-mono-nums text-xs text-[#64686E]">
          {orders.length} total order{orders.length === 1 ? '' : 's'}
        </span>
      </div>

      {errorMsg ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {errorMsg}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 rounded-2xl bg-white border border-[#111214]/[0.08] animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#111214]/[0.08] p-10 text-center space-y-2">
          <p className="font-display text-base font-semibold text-[#111214]">No orders yet</p>
          <p className="text-sm text-[#64686E]">
            Add items to your shopping bag and complete checkout to create your first order.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <AnimatePresence initial={false}>
            {orders.map((order, idx) => {
              const isHighlighted = highlightOrderId === order.id;
              const session = activeSessions[order.id];
              const isBusy = busyId === order.id;

              return (
                <motion.article
                  key={order.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.24, delay: Math.min(idx * 0.04, 0.2) }}
                  className={`bg-white rounded-2xl border p-5 sm:p-6 space-y-5 ${
                    isHighlighted ? 'border-[#1D4ED8]' : 'border-[#111214]/[0.08]'
                  }`}
                >
                  {/* Header Metadata Row */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#111214]/[0.06]">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64686E]">
                        <span className="font-mono-nums font-semibold text-[#111214]">
                          {order.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(order.createdAt).toLocaleString()}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {order.customer.firstName} {order.customer.lastName} ({order.customer.city})
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                        {renderPaymentIcon(order.paymentStatus)}
                        <span className="text-[#111214]">
                          {order.paymentMethod === 'PAYHERE' ? 'PayHere Gateway' : 'Cash on Delivery'} ·{' '}
                          {order.paymentStatus}
                        </span>
                        {order.payherePaymentId ? (
                          <>
                            <span aria-hidden="true" className="text-[#64686E]">
                              ·
                            </span>
                            <span className="font-mono-nums text-[#64686E]">
                              Ref: {order.payherePaymentId}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        aria-label={`Order status for ${order.id}`}
                        value={order.orderStatus}
                        disabled={isBusy}
                        onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        className="min-h-[40px] px-3 rounded-xl border border-[#111214]/15 bg-[#F7F7F5] text-xs font-medium text-[#111214] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>

                      <span className="font-mono-nums text-base font-bold text-[#111214]">
                        {formatLkr(order.totalLkr)}
                      </span>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteOrder(order.id)}
                        aria-label={`Delete order ${order.id}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#64686E] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {order.items.map((item, itemIdx) => (
                      <div
                        key={`${order.id}-${itemIdx}`}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7F7F5] border border-[#111214]/[0.05]"
                      >
                        <div className="w-14 h-12 rounded-lg overflow-hidden bg-[#EFEFED] shrink-0">
                          <ProductImage
                            src={item.imageUrl}
                            alt={item.title}
                            title={item.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#111214] truncate">{item.title}</p>
                          <p className="text-xs text-[#64686E]">
                            {item.variant} · Qty <span className="font-mono-nums">{item.quantity}</span>
                          </p>
                        </div>
                        <span className="font-mono-nums text-xs font-semibold text-[#111214] shrink-0">
                          {formatLkr(item.lineTotalLkr)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* PayHere Unpaid Action Bar */}
                  {order.paymentMethod === 'PAYHERE' && order.paymentStatus !== 'PAID' ? (
                    <div className="pt-3 border-t border-[#111214]/[0.06] flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[#64686E]">
                        {order.payhereStatusMessage || 'Awaiting PayHere Sandbox confirmation.'}
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        {payhereStatus?.configured ? (
                          session ? (
                            <form action={session.actionUrl} method="POST" target="_blank">
                              {Object.entries(session.fields).map(([k, v]) => (
                                <input key={k} type="hidden" name={k} value={v} />
                              ))}
                              <button
                                type="submit"
                                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <span>Launch PayHere Sandbox</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handlePreparePayHere(order.id)}
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Pay via PayHere</span>
                            </button>
                          )
                        ) : null}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSimulate(order.id, 'PAID')}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 cursor-pointer"
                        >
                          Sandbox Authorize
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSimulate(order.id, 'FAILED')}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#111214]/15 text-xs font-medium text-[#111214] hover:bg-[#F7F7F5] cursor-pointer"
                        >
                          Sandbox Decline
                        </button>
                      </div>
                    </div>
                  ) : null}
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
