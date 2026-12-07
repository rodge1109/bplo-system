import React, { useState, useEffect } from 'react';
import {
  X,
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
  ExternalLink
} from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { ARTA_SQD_ITEMS } from '../survey/ArtaSurveyPage';

export default function ArtaSurveyAnalyticsModal({
  isOpen,
  onClose,
  activeTenant,
  onOpenPublicSurvey
}) {
  const tenantCode = activeTenant?.code || 'BOGO';
  const [responses, setResponses] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchResponses = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const { data, error } = await supabase
        .from('bplo_arta_surveys')
        .select('*')
        .eq('tenant_code', tenantCode)
        .order('submitted_at', { ascending: false })
        .limit(500);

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

  const total = responses.length;

  // ARTA Overall CSAT % based on SQD0 (4 = Agree, 5 = Strongly Agree)
  const validSqd0 = responses.filter((r) => Number(r.sqd0) >= 1 && Number(r.sqd0) <= 5);
  const satisfiedSqd0 = validSqd0.filter((r) => Number(r.sqd0) >= 4).length;
  const csatPct = validSqd0.length > 0 ? ((satisfiedSqd0 / validSqd0.length) * 100).toFixed(1) : '0.0';
  const avgSqd0 =
    validSqd0.length > 0
      ? (validSqd0.reduce((sum, r) => sum + Number(r.sqd0), 0) / validSqd0.length).toFixed(2)
      : '0.00';

  // Citizen's Charter Awareness % (CC1 options 1, 2, or 3)
  const ccAwareCount = responses.filter((r) => r.cc1 && !String(r.cc1).startsWith('4.') && !String(r.cc1).toLowerCase().includes('do not know')).length;
  const ccAwarePct = total > 0 ? ((ccAwareCount / total) * 100).toFixed(1) : '0.0';

  // SQD0–SQD8 breakdown
  const sqdStats = ARTA_SQD_ITEMS.map((item) => {
    const valid = responses.filter((r) => Number(r[item.id]) >= 1 && Number(r[item.id]) <= 5);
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
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch (e) {
      console.warn(e);
    }
  };

  const handleExportCsv = () => {
    if (responses.length === 0) return;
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
    const rows = responses.map((r) => [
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
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto font-['Poppins',sans-serif]">
      <div className="bg-white rounded-3xl max-w-5xl w-full border border-slate-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1B4332] to-[#159847] text-white px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-sm sm:text-base">
                  ARTA Client Satisfaction (CSM) Analytics
                </h3>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-emerald-100">
                  <ShieldCheck className="w-3 h-3" />
                  <span>RA 11032 Report</span>
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/90 mt-0.5">
                Live citizen feedback, Citizen&apos;s Charter awareness, and SQD0–SQD8 performance for {activeTenant?.name || 'City of Bogo'} BPLO.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/15 text-white/85 hover:text-white transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopySurveyLink}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied /survey Link!' : 'Copy Public Survey Link'}</span>
            </button>
            {onOpenPublicSurvey && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPublicSurvey();
                }}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Survey Form</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchResponses}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={responses.length === 0}
              className="px-3.5 py-1.5 rounded-xl bg-[#159847] hover:bg-[#12823c] disabled:opacity-50 text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV (ARTA)</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-xs">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
              {errorMessage}
            </div>
          )}

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between text-slate-500 text-[11px] font-semibold">
                <span>Total Responses</span>
                <Users className="w-4 h-4 text-slate-400" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">{total}</p>
              <span className="text-[10px] text-slate-400">Logged in Supabase</span>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <div className="flex items-center justify-between text-emerald-800 text-[11px] font-semibold">
                <span>Overall CSAT (SQD0)</span>
                <CheckCircle2 className="w-4 h-4 text-[#159847]" />
              </div>
              <p className="text-2xl font-extrabold text-[#1B4332] mt-1">{csatPct}%</p>
              <span className="text-[10px] text-emerald-700">Agree &amp; Strongly Agree</span>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
              <div className="flex items-center justify-between text-amber-800 text-[11px] font-semibold">
                <span>Average Rating</span>
                <Star className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-extrabold text-amber-900 mt-1">{avgSqd0} <span className="text-xs font-semibold text-amber-700">/ 5.00</span></p>
              <span className="text-[10px] text-amber-700">SQD0 Overall Score</span>
            </div>

            <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200">
              <div className="flex items-center justify-between text-sky-800 text-[11px] font-semibold">
                <span>CC Awareness</span>
                <ShieldCheck className="w-4 h-4 text-sky-600" />
              </div>
              <p className="text-2xl font-extrabold text-sky-900 mt-1">{ccAwarePct}%</p>
              <span className="text-[10px] text-sky-700">Citizen&apos;s Charter Aware</span>
            </div>
          </div>

          {/* SQD0 - SQD8 Dimension Breakdown */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-bold text-slate-800 flex items-center justify-between">
              <span>Service Quality Dimensions Breakdown (SQD0 – SQD8)</span>
              <span className="text-[10px] font-semibold text-slate-500">Target ARTA Passing: ≥ 80% Satisfied</span>
            </div>
            <div className="p-4 space-y-3">
              {sqdStats.map((s) => (
                <div key={s.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 shrink-0">
                        {s.code}
                      </span>
                      <span className="font-semibold text-slate-800 truncate">{s.dimension}</span>
                      <span className="text-slate-400 hidden md:inline truncate">— {s.question}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono">
                      <span className="font-bold text-slate-800">{s.avg}/5</span>
                      <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${
                        Number(s.pct) >= 80
                          ? 'bg-emerald-100 text-emerald-800'
                          : s.count === 0
                            ? 'bg-slate-100 text-slate-500'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {s.count > 0 ? `${s.pct}%` : 'No data'}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#159847] transition-all duration-500"
                      style={{ width: `${Math.min(100, Number(s.pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Submissions */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-bold text-slate-800 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#159847]" />
              <span>Recent Citizen Feedback &amp; Suggestions ({responses.length})</span>
            </div>

            {isLoading ? (
              <div className="p-8 text-center text-slate-400 flex flex-col items-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-[#159847]" />
                <span>Loading survey responses...</span>
              </div>
            ) : responses.length > 0 ? (
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {responses.map((r) => (
                  <div key={r.id} className="p-3.5 hover:bg-slate-50/70 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900">{r.service_availed}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                          {r.client_type} • {r.sex}{r.age ? `, ${r.age}` : ''}
                        </span>
                        {r.reference_no && (
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {r.reference_no}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          Number(r.sqd0) >= 4
                            ? 'bg-emerald-100 text-emerald-800'
                            : Number(r.sqd0) === 3
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}>
                          SQD0: {r.sqd0}/5
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(r.submitted_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                    </div>
                    {r.suggestions && (
                      <p className="text-[11px] text-slate-600 italic bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                        &ldquo;{r.suggestions}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-slate-400 space-y-1">
                <p className="font-semibold text-slate-600">No ARTA CSM survey responses yet.</p>
                <p className="text-[11px]">
                  Share <strong>{window.location.origin}/survey</strong> or click <strong>Open Survey Form</strong> above to collect citizen feedback.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

