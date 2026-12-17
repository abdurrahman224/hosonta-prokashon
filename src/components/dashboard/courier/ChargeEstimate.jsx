import { useEffect, useState } from 'react';
import { FiAlertTriangle, FiDollarSign, FiInfo } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import {
  DELIVERY_ZONES,
  courierApi,
  formatTaka,
} from '../../../features/dashboard/courier/courierApi';

/**
 * Fetches a delivery charge quote for `params` (debounced). `params` null
 * means "not enough input yet". Loading is derived from the params key so no
 * state is set synchronously inside the effect.
 */
function useChargeQuote(params) {
  const key = params ? JSON.stringify(params) : null;
  const [state, setState] = useState({ key: null, quote: null, error: null });

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      courierApi
        .quote(JSON.parse(key))
        .then((res) => {
          if (active) setState({ key, quote: res?.data ?? null, error: null });
        })
        .catch((error) => {
          if (active) {
            setState({
              key,
              quote: null,
              error: error.message || 'Could not calculate the delivery charge.',
            });
          }
        });
    }, 450);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key]);

  if (!key) return { quote: null, error: null, loading: false };
  if (state.key === key) return { ...state, loading: false };
  // Keep the last figures on screen (dimmed) while the new ones load.
  return { quote: state.quote, error: null, loading: true };
}

/**
 * Delivery charge box for the Send to Courier form.
 * - Pathao: live price from Pathao's price-plan API.
 * - Steadfast: estimate from the admin's rate card, with a zone picker.
 */
export default function ChargeEstimate({
  params,
  hint,
  isAdmin,
  zone,
  onZoneChange,
  showZone,
}) {
  const { quote, error, loading } = useChargeQuote(params);
  const shownZone = zone || quote?.zone || '';

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <FiDollarSign /> Delivery charge
        </p>
        {quote && (
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              quote.source === 'PRICE_PLAN'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            {quote.source === 'PRICE_PLAN'
              ? `${quote.label} price plan`
              : 'Estimate · your rate card'}
          </span>
        )}
      </div>

      {showZone && (
        <label className="block text-xs">
          <span className="mb-1 block font-semibold text-slate-600">Delivery zone</span>
          <select
            value={shownZone}
            onChange={(e) => onZoneChange(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500"
          >
            {!shownZone && <option value="">Detect from address</option>}
            {DELIVERY_ZONES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {!zone && quote?.zoneGuessed && (
            <span className="mt-1 block text-[11px] text-slate-400">
              Guessed from the address — change it if wrong.
            </span>
          )}
        </label>
      )}

      {!params ? (
        <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
          <FiInfo className="mt-0.5 shrink-0" /> {hint}
        </p>
      ) : error ? (
        <p className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
          <FiAlertTriangle className="mt-0.5 shrink-0" /> {error}
        </p>
      ) : !quote ? (
        <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
      ) : !quote.configured ? (
        <p className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          <FiInfo className="mt-0.5 shrink-0" />
          <span>
            {quote.message}{' '}
            {isAdmin && (
              <Link to="/dashboard/courier-settings" className="font-semibold underline">
                Open Courier Settings
              </Link>
            )}
          </span>
        </p>
      ) : (
        <div className={`space-y-1.5 text-xs transition-opacity ${loading ? 'opacity-50' : ''}`}>
          {quote.breakdown.map((line) => (
            <div key={line.label} className="flex justify-between gap-3 text-slate-600">
              <span>{line.label}</span>
              <span className={line.amount < 0 ? 'text-emerald-600' : ''}>
                {line.amount < 0 ? `− ${formatTaka(-line.amount)}` : formatTaka(line.amount)}
              </span>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t border-slate-100 pt-1.5 font-bold text-slate-900">
            <span>Total courier charge</span>
            <span>{formatTaka(quote.totalCharge)}</span>
          </div>
          {quote.codAmount > 0 ? (
            <div
              className={`flex justify-between gap-3 rounded-lg px-2 py-1.5 font-semibold ${
                quote.merchantReceives >= 0
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              <span>You receive (COD − charge)</span>
              <span>{formatTaka(quote.merchantReceives)}</span>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              Nothing is collected, so the courier bills this charge to your account.
            </p>
          )}
          {quote.source === 'RATE_CARD' && (
            <p className="text-[10px] text-slate-400">
              {quote.label} has no price API — this uses the rates an admin saved. The
              courier&apos;s invoice is final.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
