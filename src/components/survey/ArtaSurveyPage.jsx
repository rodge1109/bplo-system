import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  Send,
  Star,
  Link2,
  Check,
  Search
} from 'lucide-react';
import { supabase } from '../../supabaseClient';

const PH_REGIONS = [
  'Region VII (Central Visayas)',
  'NCR (National Capital Region)',
  'CAR (Cordillera Administrative Region)',
  'Region I (Ilocos Region)',
  'Region II (Cagayan Valley)',
  'Region III (Central Luzon)',
  'Region IV-A (CALABARZON)',
  'MIMAROPA Region',
  'Region V (Bicol Region)',
  'Region VI (Western Visayas)',
  'Negros Island Region (NIR)',
  'Region VIII (Eastern Visayas)',
  'Region IX (Zamboanga Peninsula)',
  'Region X (Northern Mindanao)',
  'Region XI (Davao Region)',
  'Region XII (SOCCSKSARGEN)',
  'Region XIII (Caraga)',
  'BARMM'
];

const BPLO_SERVICES = [
  'New Business Permit',
  'Business Permit Renewal',
  'Business Closure / Retirement',
  'Application Status Tracking',
  'Tax Assessment / Payment Inquiry',
  'General Inquiry / Other'
];

const CC1_OPTIONS = [
  "1. I know what a CC is and I saw this office's CC.",
  "2. I know what a CC is but I did NOT see this office's CC.",
  "3. I learned of the CC only when I saw this office's CC.",
  '4. I do not know what a CC is and I did not see one in this office.'
];

const CC2_OPTIONS = [
  'Easy to see',
  'Somewhat easy to see',
  'Difficult to see',
  'Not visible at all',
  'N/A'
];

const CC3_OPTIONS = [
  'Helped very much',
  'Somewhat helped',
  'Did not help',
  'N/A'
];

export const ARTA_SQD_ITEMS = [
  { id: 'sqd0', code: 'SQD0', dimension: 'Overall', required: true, question: 'I am satisfied with the service that I availed.' },
  { id: 'sqd1', code: 'SQD1', dimension: 'Responsiveness', required: true, question: 'I spent a reasonable amount of time for my transaction.' },
  { id: 'sqd2', code: 'SQD2', dimension: 'Reliability', required: true, question: 'The office followed the transaction requirements and steps based on the information provided.' },
  { id: 'sqd3', code: 'SQD3', dimension: 'Access & Facilities', required: true, question: 'The steps (including payment) I needed to do for my transaction were easy and simple.' },
  { id: 'sqd4', code: 'SQD4', dimension: 'Communication', required: true, question: 'I easily found information about my transaction from the office or its website.' },
  { id: 'sqd5', code: 'SQD5', dimension: 'Costs', required: false, question: 'I paid a reasonable amount of fees for my transaction. (Choose N/A if service was free)' },
  { id: 'sqd6', code: 'SQD6', dimension: 'Integrity', required: true, question: 'I feel the office was fair to everyone, or "walang palakasan", during my transaction.' },
  { id: 'sqd7', code: 'SQD7', dimension: 'Assurance', required: true, question: 'I was treated courteously by the staff, and (if asked for help) the staff was helpful.' },
  { id: 'sqd8', code: 'SQD8', dimension: 'Outcome', required: true, question: 'I got what I needed from the government office, or (if denied) denial of request was sufficiently explained to me.' }
];

const LIKERT_SCALE = [
  { value: 5, label: 'Strongly Agree', short: '5', emoji: '😄', activeCls: 'bg-[#159847] text-white border-[#159847] shadow-sm' },
  { value: 4, label: 'Agree', short: '4', emoji: '🙂', activeCls: 'bg-emerald-500 text-white border-emerald-500 shadow-sm' },
  { value: 3, label: 'Neither', short: '3', emoji: '😐', activeCls: 'bg-amber-500 text-white border-amber-500 shadow-sm' },
  { value: 2, label: 'Disagree', short: '2', emoji: '🙁', activeCls: 'bg-orange-500 text-white border-orange-500 shadow-sm' },
  { value: 1, label: 'Strongly Disagree', short: '1', emoji: '😞', activeCls: 'bg-rose-600 text-white border-rose-600 shadow-sm' }
];

function mapServiceDefault(initialService = '') {
  const s = String(initialService || '').toLowerCase();
  if (s.includes('clos') || s.includes('retire')) return 'Business Closure / Retirement';
  if (s.includes('renew')) return 'Business Permit Renewal';
  if (s.includes('track')) return 'Application Status Tracking';
  return 'New Business Permit';
}

export default function ArtaSurveyPage({
  activeTenant,
  initialReferenceNo = '',
  initialServiceAvailed = '',
  onClose,
  onOpenTracker
}) {
  const tenantCode = activeTenant?.code || 'BOGO';
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [formData, setFormData] = useState({
    referenceNo: initialReferenceNo || '',
    clientType: 'Business',
    serviceAvailed: mapServiceDefault(initialServiceAvailed),
    sex: '',
    age: '',
    region: 'Region VII (Central Visayas)',
    cc1: '',
    cc2: '',
    cc3: '',
    sqd0: null,
    sqd1: null,
    sqd2: null,
    sqd3: null,
    sqd4: null,
    sqd5: null,
    sqd6: null,
    sqd7: null,
    sqd8: null,
    suggestions: '',
    email: ''
  });

  useEffect(() => {
    if (initialReferenceNo) {
      setFormData((prev) => ({ ...prev, referenceNo: initialReferenceNo }));
    }
  }, [initialReferenceNo]);

  useEffect(() => {
    if (initialServiceAvailed) {
      setFormData((prev) => ({ ...prev, serviceAvailed: mapServiceDefault(initialServiceAvailed) }));
    }
  }, [initialServiceAvailed]);

  const isUnawareOfCC = formData.cc1.startsWith('4.');

  const handleField = (name, value) => {
    setErrorMessage('');
    if (name === 'cc1' && value.startsWith('4.')) {
      setFormData((prev) => ({
        ...prev,
        cc1: value,
        cc2: 'N/A',
        cc3: 'N/A'
      }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCopySurveyLink = async () => {
    const directUrl = `${window.location.origin}/survey`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(directUrl);
      } else {
        const temp = document.createElement('input');
        temp.value = directUrl;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch (e) {
      console.warn('Copy survey link notice:', e);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.clientType || !formData.sex) {
      setErrorMessage('Please complete your Client Type and Sex under Section I (Client Profile).');
      return;
    }
    if (!formData.cc1) {
      setErrorMessage("Please answer CC1 (Citizen's Charter Awareness) under Section II.");
      return;
    }
    if (!isUnawareOfCC && (!formData.cc2 || !formData.cc3)) {
      setErrorMessage("Please answer CC2 and CC3 under Section II (Citizen's Charter).");
      return;
    }
    if (formData.sqd0 === null || formData.sqd0 === 0) {
      setErrorMessage('Please rate SQD0 (Overall Satisfaction) under Section III.');
      return;
    }

    const unansweredSqds = ARTA_SQD_ITEMS.filter((item) => item.required && formData[item.id] === null);
    if (unansweredSqds.length > 0) {
      setErrorMessage(`Please rate all required Service Quality items (missing: ${unansweredSqds.map((s) => s.code).join(', ')}).`);
      return;
    }

    setIsSubmitting(true);
    const payload = {
      tenant_code: tenantCode,
      reference_no: formData.referenceNo.trim() || null,
      client_type: formData.clientType,
      service_availed: formData.serviceAvailed,
      sex: formData.sex,
      age: formData.age ? Number(formData.age) : null,
      region: formData.region || 'Region VII (Central Visayas)',
      cc1: formData.cc1,
      cc2: isUnawareOfCC ? 'N/A' : formData.cc2 || 'N/A',
      cc3: isUnawareOfCC ? 'N/A' : formData.cc3 || 'N/A',
      sqd0: Number(formData.sqd0),
      sqd1: formData.sqd1 !== null ? Number(formData.sqd1) : 0,
      sqd2: formData.sqd2 !== null ? Number(formData.sqd2) : 0,
      sqd3: formData.sqd3 !== null ? Number(formData.sqd3) : 0,
      sqd4: formData.sqd4 !== null ? Number(formData.sqd4) : 0,
      sqd5: formData.sqd5 !== null ? Number(formData.sqd5) : 0,
      sqd6: formData.sqd6 !== null ? Number(formData.sqd6) : 0,
      sqd7: formData.sqd7 !== null ? Number(formData.sqd7) : 0,
      sqd8: formData.sqd8 !== null ? Number(formData.sqd8) : 0,
      suggestions: formData.suggestions.trim() || null,
      email: formData.email.trim() || null
    };

    try {
      const { error } = await supabase.from('bplo_arta_surveys').insert([payload]);
      if (error) {
        throw new Error(error.message || 'Could not save survey to Supabase.');
      }

      // Also save local record for resilience
      try {
        const existing = JSON.parse(localStorage.getItem('bplo_arta_surveys_local') || '[]');
        localStorage.setItem(
          'bplo_arta_surveys_local',
          JSON.stringify([{ ...payload, id: Date.now(), submitted_at: new Date().toISOString() }, ...existing.slice(0, 49)])
        );
      } catch (storageErr) {
        console.warn(storageErr);
      }

      setIsSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('ARTA survey submit error:', err);
      setErrorMessage(err.message || 'Unable to submit your feedback right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData({
      referenceNo: '',
      clientType: 'Business',
      serviceAvailed: 'New Business Permit',
      sex: '',
      age: '',
      region: 'Region VII (Central Visayas)',
      cc1: '',
      cc2: '',
      cc3: '',
      sqd0: null,
      sqd1: null,
      sqd2: null,
      sqd3: null,
      sqd4: null,
      sqd5: null,
      sqd6: null,
      sqd7: null,
      sqd8: null,
      suggestions: '',
      email: ''
    });
    setIsSubmitted(false);
    setErrorMessage('');
  };

  if (isSubmitted) {
    return (
      <div className="w-full max-w-2xl mx-auto py-8 sm:py-12 px-3 sm:px-4 font-['Poppins',sans-serif] animate-fadeIn">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-lg overflow-hidden text-center">
          <div className="bg-gradient-to-r from-[#1B4332] to-[#159847] px-6 py-8 text-white">
            <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-9 h-9 text-emerald-200" />
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight">Daghang Salamat! Thank You!</h2>
            <p className="text-xs sm:text-sm text-emerald-100 mt-1.5 max-w-md mx-auto">
              Your ARTA Client Satisfaction Measurement (CSM) response has been recorded for the <strong>{activeTenant?.name || 'City of Bogo'} BPLO</strong>.
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 space-y-1">
              <p className="font-bold">RA 11032 Ease of Doing Business Feedback Logged</p>
              <p className="text-emerald-800/90">
                Your honest rating helps the City Government of Bogo continuously improve business permitting speed, transparency, and frontline service quality.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              {onOpenTracker && (
                <button
                  type="button"
                  onClick={() => onOpenTracker(formData.referenceNo || '')}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Track Application</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-all"
              >
                Submit Another Response
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#159847] hover:bg-[#12823c] text-white text-xs font-bold cursor-pointer transition-all shadow-sm"
                >
                  Return to BPLO Portal
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto py-4 sm:py-6 px-2 sm:px-4 font-['Poppins',sans-serif] animate-fadeIn">
      {/* Main Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Top Green Header */}
        <div className="bg-gradient-to-r from-[#1B4332] via-[#17683A] to-[#159847] text-white px-5 sm:px-8 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-xs">
                <img
                  src="/assets/images/bogo_city_logo.png"
                  alt="City of Bogo Seal"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/20 text-emerald-100 border border-white/25">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Harmonized ARTA CSM • RA 11032</span>
                  </span>
                </div>
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight mt-1">
                  Client Satisfaction Measurement (CSM) Survey
                </h1>
                <p className="text-[11px] sm:text-xs text-emerald-100/90 mt-0.5">
                  Business Permit &amp; Licensing Office (BPLO) • {activeTenant?.name || 'City of Bogo, Cebu'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
              <button
                type="button"
                onClick={handleCopySurveyLink}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
                title="Copy direct public link to this ARTA survey"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-200" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Survey Link Copied!' : 'Copy Survey Link'}</span>
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Intro Note */}
        <div className="px-5 sm:px-8 pt-5">
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-950 leading-relaxed flex items-start gap-2.5">
            <ClipboardCheck className="w-4 h-4 text-[#159847] shrink-0 mt-0.5" />
            <div>
              <strong>HELP US SERVE YOU BETTER!</strong> This Client Satisfaction Measurement (CSM) tracks the customer experience of government offices in accordance with <strong>Republic Act No. 11032 (ARTA)</strong>. Your feedback is confidential and strictly used to improve City of Bogo BPLO services.
            </div>
          </div>

          {errorMessage && (
            <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-8 text-xs">
          {/* SECTION I: CLIENT PROFILE */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <span className="w-6 h-6 rounded-full bg-[#159847] text-white text-[11px] font-bold flex items-center justify-center shrink-0">I</span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 uppercase tracking-wide">
                Client Profile
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Client Type *</label>
                <select
                  required
                  value={formData.clientType}
                  onChange={(e) => handleField('clientType', e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847]/30 focus:border-[#159847]"
                >
                  <option value="Business">Business (Owner / Representative)</option>
                  <option value="Citizen">Citizen</option>
                  <option value="Government">Government (Employee or other Agency)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Service Availed *</label>
                <select
                  required
                  value={formData.serviceAvailed}
                  onChange={(e) => handleField('serviceAvailed', e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847]/30 focus:border-[#159847]"
                >
                  {BPLO_SERVICES.map((svc) => (
                    <option key={svc} value={svc}>{svc}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Reference No. <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={formData.referenceNo}
                  onChange={(e) => handleField('referenceNo', e.target.value)}
                  placeholder="e.g. BOGO-XXXX-XXXX"
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono font-medium focus:ring-2 focus:ring-[#159847]/30 focus:border-[#159847]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Sex *</label>
                <select
                  required
                  value={formData.sex}
                  onChange={(e) => handleField('sex', e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847]/30 focus:border-[#159847]"
                >
                  <option value="">-- Select --</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Age <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  type="number"
                  min={15}
                  max={110}
                  value={formData.age}
                  onChange={(e) => handleField('age', e.target.value)}
                  placeholder="Enter age"
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847]/30 focus:border-[#159847]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Region of Residence</label>
                <select
                  value={formData.region}
                  onChange={(e) => handleField('region', e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847]/30 focus:border-[#159847]"
                >
                  {PH_REGIONS.map((reg) => (
                    <option key={reg} value={reg}>{reg}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* SECTION II: CITIZEN'S CHARTER (CC) */}
          <section className="space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <span className="w-6 h-6 rounded-full bg-[#159847] text-white text-[11px] font-bold flex items-center justify-center shrink-0">II</span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 uppercase tracking-wide">
                Citizen&apos;s Charter (CC) Awareness
              </h2>
            </div>

            {/* CC1 */}
            <div className="space-y-2.5">
              <p className="font-bold text-slate-800 text-xs sm:text-sm">
                CC1. Which of the following best describes your awareness of a Citizen&apos;s Charter (CC)? *
              </p>
              <div className="grid grid-cols-1 gap-2">
                {CC1_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleField('cc1', opt)}
                    className={`w-full text-left px-4 py-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                      formData.cc1 === opt
                        ? 'bg-[#159847] text-white border-[#159847] font-semibold shadow-xs'
                        : 'bg-slate-50/70 text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* CC2 */}
            <div className={`space-y-2.5 ${isUnawareOfCC ? 'opacity-50 pointer-events-none' : ''}`}>
              <p className="font-bold text-slate-800 text-xs sm:text-sm">
                CC2. If aware of CC (answered 1–3 in CC1), would you say that the CC of this office was...?
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {CC2_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={isUnawareOfCC}
                    onClick={() => handleField('cc2', opt)}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      formData.cc2 === opt
                        ? 'bg-[#1B4332] text-white border-[#1B4332] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* CC3 */}
            <div className={`space-y-2.5 ${isUnawareOfCC ? 'opacity-50 pointer-events-none' : ''}`}>
              <p className="font-bold text-slate-800 text-xs sm:text-sm">
                CC3. If aware of CC (answered 1–3 in CC1), how much did the CC help you in your transaction?
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CC3_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={isUnawareOfCC}
                    onClick={() => handleField('cc3', opt)}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      formData.cc3 === opt
                        ? 'bg-[#1B4332] text-white border-[#1B4332] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* SECTION III: SERVICE QUALITY DIMENSIONS (SQD0 - SQD8) */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#159847] text-white text-[11px] font-bold flex items-center justify-center shrink-0">III</span>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 uppercase tracking-wide">
                  Service Quality Dimensions (SQD0 – SQD8)
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500" />
                <span>5 = Strongly Agree • 1 = Strongly Disagree</span>
              </span>
            </div>

            <div className="space-y-3">
              {ARTA_SQD_ITEMS.map((sqd) => (
                <div
                  key={sqd.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    formData[sqd.id] !== null
                      ? 'border-emerald-200 bg-emerald-50/20'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-200 shrink-0 mt-0.5">
                        {sqd.code}
                      </span>
                      <div>
                        <p className="font-bold text-slate-800 text-xs sm:text-sm leading-snug">
                          {sqd.question} {sqd.required && <span className="text-rose-500">*</span>}
                        </p>
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                          {sqd.dimension}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className={`grid gap-1.5 ${sqd.id === 'sqd0' ? 'grid-cols-5' : 'grid-cols-3 sm:grid-cols-6'}`}>
                    {LIKERT_SCALE.map((scale) => {
                      const isSelected = formData[sqd.id] === scale.value;
                      return (
                        <button
                          key={scale.value}
                          type="button"
                          onClick={() => handleField(sqd.id, scale.value)}
                          className={`flex flex-col items-center justify-center py-2 px-1.5 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? scale.activeCls
                              : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
                          }`}
                        >
                          <span className="text-base leading-none">{scale.emoji}</span>
                          <span className="text-xs font-extrabold mt-1">{scale.short}</span>
                          <span className={`text-[9px] font-semibold text-center leading-tight mt-0.5 ${isSelected ? 'text-white/95' : 'text-slate-500'}`}>
                            {scale.label}
                          </span>
                        </button>
                      );
                    })}

                    {sqd.id !== 'sqd0' && (
                      <button
                        type="button"
                        onClick={() => handleField(sqd.id, 0)}
                        className={`flex flex-col items-center justify-center py-2 px-1.5 rounded-xl border transition-all cursor-pointer ${
                          formData[sqd.id] === 0
                            ? 'bg-slate-700 text-white border-slate-700 shadow-sm'
                            : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-base leading-none">—</span>
                        <span className="text-xs font-extrabold mt-1">N/A</span>
                        <span className={`text-[9px] font-semibold text-center leading-tight mt-0.5 ${formData[sqd.id] === 0 ? 'text-white/90' : 'text-slate-400'}`}>
                          Not Applicable
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION IV: SUGGESTIONS & EMAIL */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <span className="w-6 h-6 rounded-full bg-[#159847] text-white text-[11px] font-bold flex items-center justify-center shrink-0">IV</span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 uppercase tracking-wide">
                Suggestions &amp; Comments (Optional)
              </h2>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Suggestions on how we can further improve our services:
                </label>
                <textarea
                  rows={4}
                  value={formData.suggestions}
                  onChange={(e) => handleField('suggestions', e.target.value)}
                  placeholder="Share any compliments, concerns, or suggestions to help City of Bogo BPLO serve you better..."
                  className="w-full p-3 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847]/30 focus:border-[#159847] resize-y"
                />
              </div>

              <div className="max-w-md">
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Email Address <span className="font-normal text-slate-400">(optional — if you wish to receive a response)</span>
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleField('email', e.target.value)}
                  placeholder="you@example.com"
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847]/30 focus:border-[#159847]"
                />
              </div>
            </div>
          </section>

          {/* Submit Footer */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              Protected under the Data Privacy Act of 2012 (RA 10173).
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto px-8 py-3 rounded-full bg-[#159847] hover:bg-[#12823c] disabled:opacity-50 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Submitting Feedback...' : 'Submit ARTA CSM Survey'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

