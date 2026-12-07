import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  BarChart3,
  RefreshCw,
  Download,
  Link2,
  Check,
  ShieldCheck,
  MessageSquare,
  Star,
  Users,
  CheckCircle2,
  ExternalLink,
  Printer,
  Filter
} from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { ARTA_SQD_ITEMS } from '../survey/ArtaSurveyPage';

export default function ArtaSurveyAnalyticsModal({
  isOpen = true,
  onClose,
  activeTenant,
  onOpenPublicSurvey
}) {
  const tenantCode = activeTenant?.code || 'BOGO';
  const [responses, setResponses] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [serviceFilter, setServiceFilter] = useState('ALL');

  const fetchResponses = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const { data, error } = await supabase
        .from('bplo_arta_surveys')
        .select('*')
        .eq('tenant_code', tenantCode)
        .order('submitted_at', { ascending: false })
        .limit(1000);

      if (error) throw new Error(error.message);
      setResponses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Load ARTA surveys error:', err);
      setErrorMessage(err.message || 'Unable to load ARTA CSM survey responses.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchResponses();
    }
  }, [isOpen, tenantCode]);

  if (!isOpen) return null;

  const uniqueServices = [...new Set(responses.map((r) => r.service_availed).filter(Boolean))];
  const filteredResponses =
    serviceFilter === 'ALL'
      ? responses
      : responses.filter((r) => r.service_availed === serviceFilter);

  const total = filteredResponses.length;

  // ARTA Overall CSAT % based on SQD0 (4 = Agree, 5 = Strongly Agree)
  const validSqd0 = filteredResponses.filter((r) => Number(r.sqd0) >= 1 && Number(r.sqd0) <= 5);
  const satisfiedSqd0 = validSqd0.filter((r) => Number(r.sqd0) >= 4).length;
  const csatPct = validSqd0.length > 0 ? ((satisfiedSqd0 / validSqd0.length) * 100).toFixed(1) : '0.0';
  const avgSqd0 =
    validSqd0.length > 0
      ? (validSqd0.reduce((sum, r) => sum + Number(r.sqd0), 0) / validSqd0.length).toFixed(2)
      : '0.00';

  // Citizen's Charter Awareness, Visibility & Helpfulness
  const ccAwareCount = filteredResponses.filter(
    (r) => r.cc1 && !String(r.cc1).startsWith('4.') && !String(r.cc1).toLowerCase().includes('do not know')
  ).length;
  const ccAwarePct = total > 0 ? ((ccAwareCount / total) * 100).toFixed(1) : '0.0';

  const cc2Valid = filteredResponses.filter((r) => r.cc2 && r.cc2 !== 'N/A');
  const cc2Visible = cc2Valid.filter((r) => /easy to see/i.test(String(r.cc2))).length;
  const cc2Pct = cc2Valid.length > 0 ? ((cc2Visible / cc2Valid.length) * 100).toFixed(1) : '0.0';

  const cc3Valid = filteredResponses.filter((r) => r.cc3 && r.cc3 !== 'N/A');
  const cc3Helpful = cc3Valid.filter((r) => /helped/i.test(String(r.cc3)) && !/did not help/i.test(String(r.cc3))).length;
  const cc3Pct = cc3Valid.length > 0 ? ((cc3Helpful / cc3Valid.length) * 100).toFixed(1) : '0.0';

  // SQD0–SQD8 breakdown
  const sqdStats = ARTA_SQD_ITEMS.map((item) => {
    const valid = filteredResponses.filter((r) => Number(r[item.id]) >= 1 && Number(r[item.id]) <= 5);
    const positive = valid.filter((r) => Number(r[item.id]) >= 4).length;
    const avg = valid.length > 0 ? valid.reduce((s, r) => s + Number(r[item.id]), 0) / valid.length : 0;
    const pct = valid.length > 0 ? (positive / valid.length) * 100 : 0;
    return {
      ...item,
      count: valid.length,
      avg: avg.toFixed(2),
      pct: pct.toFixed(1)
    };
  });

  const handleCopySurveyLink = async () => {
    const url = `${window.location.origin}/survey`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const temp = document.createElement('input');
        temp.value = url;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch (e) {
      console.warn(e);
    }
  };

  const handleExportCsv = () => {
    if (filteredResponses.length === 0) return;
    const headers = [
      'ID', 'Submitted At', 'Reference No', 'Client Type', 'Service Availed',
      'Sex', 'Age', 'Region', 'CC1', 'CC2', 'CC3',
      'SQD0', 'SQD1', 'SQD2', 'SQD3', 'SQD4', 'SQD5', 'SQD6', 'SQD7', 'SQD8',
      'Suggestions', 'Email'
    ];
    const escapeCell = (val) => {
      const str = val === null || val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const rows = filteredResponses.map((r) => [
      r.id, r.submitted_at, r.reference_no, r.client_type, r.service_availed,
      r.sex, r.age, r.region, r.cc1, r.cc2, r.cc3,
      r.sqd0, r.sqd1, r.sqd2, r.sqd3, r.sqd4, r.sqd5, r.sqd6, r.sqd7, r.sqd8,
      r.suggestions, r.email
    ].map(escapeCell).join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `BPLO_${tenantCode}_ARTA_CSM_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 font-['Poppins',sans-serif] animate-fadeIn">
      {/* Top Breadcrumb / Back Navigation */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-700 hover:text-emerald-800 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Applications Queue</span>
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleCopySurveyLink}
            className="px-3.5 py-2 rounded-full bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Copied /survey Link!' : 'Copy Public Survey Link'}</span>
          </button>

          {onOpenPublicSurvey && (
            <button
              type="button"
              onClick={onOpenPublicSurvey}
              className="px-3.5 py-2 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Survey Form</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-full bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredResponses.length === 0}
            className="px-4 py-2 rounded-full bg-[#159847] hover:bg-[#12823c] disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV (ARTA)</span>
          </button>
        </div>
      </div>

      {/* Main Page Header Banner */}
      <div className="bg-gradient-to-r from-[#0F7535] via-[#159847] to-[#106B32] text-white rounded-3xl p-6 sm:p-7 shadow-lg border border-emerald-400/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-60 h-60 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <BarChart3 className="w-6 h-6 text-emerald-100" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-lg sm:text-xl tracking-tight">
                ARTA Client Satisfaction Measurement (CSM) Report
              </h2>
              <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-white/20 text-white border border-white/30">
                <ShieldCheck className="w-3 h-3" />
                <span>RA 11032 Official Compliance</span>
              </span>
            </div>
            <p className="text-xs text-emerald-100 mt-1">
              Live citizen feedback, Citizen&apos;s Charter awareness (CC1–CC3), and Service Quality Dimensions (SQD0–SQD8) for <strong>{activeTenant?.name || 'City of Bogo'} BPLO</strong>.
            </p>
          </div>
        </div>

        <div className="no-print flex items-center gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1.5 bg-white/15 border border-white/25 rounded-full px-3 py-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-emerald-100" />
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="bg-transparent text-white text-xs font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL" className="text-slate-900">All Services ({responses.length})</option>
              {uniqueServices.map((svc) => (
                <option key={svc} value={svc} className="text-slate-900">
                  {svc}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={fetchResponses}
            disabled={isLoading}
            className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold border border-white/25 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          {errorMessage}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Responses</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-1.5">{total}</p>
          <span className="text-[11px] text-slate-400">Logged in Supabase</span>
        </div>

        <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-800 text-xs font-semibold">
            <span>Overall CSAT (SQD0)</span>
            <CheckCircle2 className="w-4 h-4 text-[#159847]" />
          </div>
          <p className="text-3xl font-extrabold text-[#1B4332] mt-1.5">{csatPct}%</p>
          <span className="text-[11px] text-emerald-700">Agree &amp; Strongly Agree</span>
        </div>

        <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 shadow-2xs">
          <div className="flex items-center justify-between text-amber-800 text-xs font-semibold">
            <span>Average Rating</span>
            <Star className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-extrabold text-amber-900 mt-1.5">
            {avgSqd0} <span className="text-xs font-semibold text-amber-700">/ 5.00</span>
          </p>
          <span className="text-[11px] text-amber-700">SQD0 Overall Score</span>
        </div>

        <div className="p-5 rounded-2xl bg-sky-50/70 border border-sky-200 shadow-2xs">
          <div className="flex items-center justify-between text-sky-800 text-xs font-semibold">
            <span>CC Awareness (CC1)</span>
            <ShieldCheck className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-3xl font-extrabold text-sky-900 mt-1.5">{ccAwarePct}%</p>
          <span className="text-[11px] text-sky-700">Citizen&apos;s Charter Aware</span>
        </div>
      </div>

      {/* Citizen's Charter Summary (CC1, CC2, CC3) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CC1 • Awareness</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-extrabold text-slate-900">{ccAwarePct}%</span>
            <span className="text-[11px] text-slate-500">{ccAwareCount} of {total} respondents</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
            <div className="h-full rounded-full bg-sky-500" style={{ width: `${Math.min(100, Number(ccAwarePct))}%` }} />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CC2 • Visibility</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-extrabold text-slate-900">{cc2Pct}%</span>
            <span className="text-[11px] text-slate-500">{cc2Visible} of {cc2Valid.length} aware clients</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Number(cc2Pct))}%` }} />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CC3 • Helpfulness</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-extrabold text-slate-900">{cc3Pct}%</span>
            <span className="text-[11px] text-slate-500">{cc3Helpful} of {cc3Valid.length} aware clients</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
            <div className="h-full rounded-full bg-[#159847]" style={{ width: `${Math.min(100, Number(cc3Pct))}%` }} />
          </div>
        </div>
      </div>

      {/* SQD0 - SQD8 Dimension Breakdown */}
      <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-800 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
          <span>Service Quality Dimensions Breakdown (SQD0 – SQD8)</span>
          <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            Target ARTA Passing: ≥ 80% Satisfied
          </span>
        </div>
        <div className="p-5 space-y-4">
          {sqdStats.map((s) => (
            <div key={s.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 shrink-0 text-[11px]">
                    {s.code}
                  </span>
                  <span className="font-bold text-slate-800 shrink-0">{s.dimension}</span>
                  <span className="text-slate-500 hidden md:inline truncate">— {s.question}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono">
                  <span className="font-bold text-slate-800">{s.avg} / 5.00</span>
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                      Number(s.pct) >= 80
                        ? 'bg-emerald-100 text-emerald-800'
                        : s.count === 0
                          ? 'bg-slate-100 text-slate-500'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {s.count > 0 ? `${s.pct}%` : 'No data'}
                  </span>
                </div>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#159847] transition-all duration-500"
                  style={{ width: `${Math.min(100, Number(s.pct))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Full Citizen Feedback & Suggestions Table */}
      <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-800 text-xs sm:text-sm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#159847]" />
            <span>Citizen Feedback &amp; Survey Responses ({filteredResponses.length})</span>
          </div>
          <span className="text-[11px] font-medium text-slate-500">Most recent first</span>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-slate-400 flex flex-col items-center gap-2 text-xs">
            <RefreshCw className="w-5 h-5 animate-spin text-[#159847]" />
            <span>Loading survey responses...</span>
          </div>
        ) : filteredResponses.length > 0 ? (
          <div className="divide-y divide-slate-100 text-xs">
            {filteredResponses.map((r) => (
              <div key={r.id} className="p-4 hover:bg-slate-50/70 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900">{r.service_availed}</span>
                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {r.client_type} • {r.sex}{r.age ? `, ${r.age}` : ''}{r.region ? ` • ${r.region}` : ''}
                    </span>
                    {r.reference_no && (
                      <span className="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {r.reference_no}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        Number(r.sqd0) >= 4
                          ? 'bg-emerald-100 text-emerald-800'
                          : Number(r.sqd0) === 3
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      SQD0: {r.sqd0}/5
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(r.submitted_at).toLocaleString('en-PH', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                  <span><strong>CC1:</strong> {r.cc1}</span>
                  {r.cc2 && r.cc2 !== 'N/A' && <span>• <strong>CC2:</strong> {r.cc2}</span>}
                  {r.cc3 && r.cc3 !== 'N/A' && <span>• <strong>CC3:</strong> {r.cc3}</span>}
                </div>

                {r.suggestions && (
                  <p className="text-xs text-slate-700 italic bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200/80">
                    &ldquo;{r.suggestions}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-10 text-center text-slate-400 space-y-1 text-xs">
            <p className="font-semibold text-slate-600">No ARTA CSM survey responses yet.</p>
            <p className="text-[11px]">
              Share <strong>{window.location.origin}/survey</strong> or click <strong>Open Survey Form</strong> above to collect citizen feedback.
            </p>
          </div>
        )}
      </div>

      {/* Bottom Back Button */}
      <div className="no-print flex justify-start pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-6 py-2.5 rounded-full border border-slate-300 hover:border-emerald-600 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs font-semibold cursor-pointer transition-all shadow-2xs flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Applications Queue</span>
        </button>
      </div>
    </div>
  );
}
