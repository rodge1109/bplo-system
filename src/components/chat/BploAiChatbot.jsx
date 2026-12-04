import React, { useState, useRef, useEffect } from 'react';
import {
  MessageCircle,
  X,
  Send,
  Sparkles,
  RotateCcw,
  ShieldCheck,
  Bot,
  User,
  ChevronDown,
  AlertCircle
} from 'lucide-react';
import { supabase } from '../../supabaseClient';

const QUICK_PROMPTS = [
  'What are the requirements for a New Business Permit?',
  'Requirements for Business Permit Renewal?',
  'Requirements for Business Closure?',
  'What if my place of business is rented?',
  'How do I view my Tax Order of Payment?',
  'Unsaon pag-track sa akong application?'
];

/**
 * Built-in offline/fallback BPLO FAQ responder if the Edge Function secret isn't set yet
 */
function getLocalFallbackReply(question) {
  const q = question.toLowerCase();
  if (q.includes('clos') || q.includes('retire') || q.includes('sirado') || q.includes('sarado') || q.includes('cancel')) {
    return (
      '**Documentary Requirements for Business Closure (City of Bogo BPLO):**\n' +
      '1. **Letter Request** addressed to:\n   **MARIA CIELO A. MARTINEZ**\n   **CITY MAYOR / BPLO, HEAD**\n   **CITY OF BOGO**\n' +
      '2. **Certificate of Cancellation of Business Name Registration** / Copy of other LGU\'s Current Business Permit\n' +
      '3. **Notarized Income Statement for the current year** / BIR 1701Q / BIR Monthly Remittances\n' +
      '4. **Board Resolution for Closure of Business** (for Partnership, Corporation, One Person Corporation, Cooperative); **Franchise Termination**, if Franchisee\n' +
      '5. **Original Mayor\'s Business Permit & License Plate**\n' +
      '6. **Inspection Report**\n\n' +
      '**If transacting through a representative:**\n' +
      '• Authorization letter executed by the Business Owner or Secretary\'s Certificate indicating specific transaction\n' +
      '• Any valid ID of the Business Owner or Corporate Secretary and Authorized Representative (1 photocopy each)\n\n' +
      'Select **1.3 Business Closure** in Section 1 of the online application form to submit!'
    );
  }
  if (q.includes('renew')) {
    return (
      '**Documentary Requirements for Business Permit Renewal (City of Bogo BPLO):**\n' +
      '• Last year\'s Income Statement (Notarized) for those without BIR / BIR 1701 / BIR 2551Q or 2550Q (1st–4th Q) Remittances\n' +
      '• Barangay Clearance\n' +
      '• Residence Certificate / Corporate Cedula\n' +
      '• If Rented: Notarized Contract of Lease & Lessor\'s Business Permit\n' +
      '• If at Public Market: Stall Clearance\n' +
      '• Real Property Tax Clearance (Treasurer\'s Office)\n' +
      '• Sanitary Permit (City Health Office)\n' +
      '• Fire Safety Inspection Certificate (BFP)\n' +
      '• CENRO Business Clearance (CENRO)\n' +
      '• Others (if applicable): AMLC / Vet Certificate / COC / CDA / PTR / MNRC\n\n' +
      '*(No need to upload the Unified Application Form separately — you already fill it out online!)*'
    );
  }
  if (q.includes('rent') || q.includes('lessor') || q.includes('lease')) {
    return (
      '**If your Place of Business is Rented (Section 20):**\n' +
      '1. Select **Yes (Rented)** in Section 20 of the application form.\n' +
      '2. Fill out **20.1 Lessor\'s Name**, **20.2 Monthly Rental (Php)**, **20.3 Lessor\'s Address**, **20.4 Lessor\'s Contact Number**, and **20.5 Lessor\'s Email Address**.\n' +
      '3. Upload your **Notarized Contract of Lease** and the **Lessor\'s Business Permit** in the Documentary Requirements section.'
    );
  }
  if (q.includes('representative') || q.includes('valid id') || q.includes('id')) {
    return (
      '**If Transacting Through an Authorized Representative:**\n' +
      '1. Authorization Letter executed by the Business Owner OR Secretary\'s Certificate indicating the specific transaction.\n' +
      '2. **1 Valid ID ONLY** of the Business Owner / Corporate Secretary AND **1 Valid ID** of the Authorized Representative (1 photocopy each).'
    );
  }
  if (q.includes('tax') || q.includes('assessment') || q.includes('top') || q.includes('payment') || q.includes('200')) {
    return (
      '**Fees & Tax Order of Payment (TOP):**\n' +
      '• **Platform Fee (₱200.00):** Paid once via QR code (GCash, Maya, or QR Ph) before starting a new/renewal application. Enter your reference number and upload the receipt screenshot.\n' +
      '• **Official Business Permit Assessment:** Once BPLO Admin evaluates your application and uploads your Business Assessment Form (QF-BPLO-04), click **Track Application** in the top bar and enter your Reference Number to view the itemized breakdown and download the PDF.'
    );
  }
  if (q.includes('track') || q.includes('status') || q.includes('reject')) {
    return (
      '**How to Track Your Application:**\n' +
      '1. Click **Track Application** in the top navigation bar (tracking is free).\n' +
      '2. Enter your Reference Number (e.g., `BOGO-XXXX-XXXX`).\n' +
      '3. You can monitor the 4-step ARTA timeline, re-upload any rejected documents using the **Re-upload / Replace** button, and view your official **Tax Order of Payment**.'
    );
  }
  return (
    '**City of Bogo BPLO New Business Permit Requirements:**\n' +
    '• DTI (Single) / SEC (Corp/Partnership) / CDA (Cooperative) Registration\n' +
    '• Zoning & Locational Clearance (CPDO)\n' +
    '• Occupancy Permit (OBO) & CENRO Business Clearance\n' +
    '• Real Property Tax Clearance & Residence Certificate / Corporate Cedula\n' +
    '• Barangay Clearance & Sanitary Permit (CHO)\n' +
    '• BPLO Inspection Report & Fire Safety Inspection Certificate / FSIC (BFP — to follow)\n' +
    '• If Rented: Notarized Contract of Lease + Lessor\'s Business Permit\n\n' +
    'Ask me about **Renewal**, **Business Closure**, **Rented Premises**, **Representative IDs**, **₱200 Platform Fee**, or **Tracking your Tax Assessment**!'
  );
}

/**
 * Lightweight markdown formatter for bold (**text**), inline code (`code`), and bullet lists
 */
function renderMessageContent(text) {
  if (!text) return null;
  const lines = text.split('\n');

  const formatInline = (str) => {
    const tokens = str.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return tokens.map((tok, i) => {
      if (tok.startsWith('**') && tok.endsWith('**')) {
        return <strong key={i} className="font-semibold text-slate-900">{tok.slice(2, -2)}</strong>;
      }
      if (tok.startsWith('`') && tok.endsWith('`')) {
        return (
          <code key={i} className="px-1 py-0.5 rounded bg-slate-200/80 font-mono text-[11px] text-emerald-900">
            {tok.slice(1, -1)}
          </code>
        );
      }
      if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
        return <em key={i} className="italic">{tok.slice(1, -1)}</em>;
      }
      return <React.Fragment key={i}>{tok}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        if (/^[-•*]\s+/.test(trimmed)) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="text-[#159847] font-bold mt-0.5">•</span>
              <span className="flex-1">{formatInline(trimmed.replace(/^[-•*]\s+/, ''))}</span>
            </div>
          );
        }

        const numMatch = trimmed.match(/^(\d+[.)])\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="text-[#159847] font-bold shrink-0">{numMatch[1]}</span>
              <span className="flex-1">{formatInline(numMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{formatInline(trimmed)}</p>;
      })}
    </div>
  );
}

export default function BploAiChatbot({ activeTenant, screenContext = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [interactionId, setInteractionId] = useState(null);
  const [usingFallback, setUsingFallback] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Maayong adlaw! 👋 I'm the **${activeTenant?.name || 'City of Bogo'} BPLO AI Assistant**.\n\nAsk me in **English, Cebuano, or Tagalog** about **New**, **Renewal**, or **Business Closure** requirements, rented premises, the ₱200 QR fee, or **paste your Reference Number** (e.g., \`BOGO-XXXX-XXXX\`) to check your live application status!`
    }
  ]);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [messages, isOpen]);

  const handleResetChat = () => {
    setInteractionId(null);
    setUsingFallback(false);
    setMessages([
      {
        id: 'welcome-' + Date.now(),
        role: 'assistant',
        text: `Chat cleared! How can I help you with your **${activeTenant?.name || 'City of Bogo'}** business permit application today?`
      }
    ]);
  };

  const sendMessage = async (textOverride) => {
    const trimmed = (typeof textOverride === 'string' ? textOverride : input).trim();
    if (!trimmed || isSending) return;

    const userMsg = {
      id: 'u-' + Date.now(),
      role: 'user',
      text: trimmed
    };

    setMessages((prev) => [...prev, userMsg]);
    if (typeof textOverride !== 'string') {
      setInput('');
    }
    setIsSending(true);

    try {
      const { data, error } = await supabase.functions.invoke('bplo-ai-assistant', {
        body: {
          message: trimmed,
          previousInteractionId: interactionId || undefined,
          tenantCode: activeTenant?.code || 'BOGO',
          screenContext: `${activeTenant?.name || 'City of Bogo'} BPLO Portal — ${screenContext || 'General'}`
        }
      });

      if (error || !data?.reply) {
        console.warn('Gemini assistant fallback notice:', error || data);
        setUsingFallback(true);
        setMessages((prev) => [
          ...prev,
          {
            id: 'a-' + Date.now(),
            role: 'assistant',
            text: getLocalFallbackReply(trimmed),
            isFallback: true
          }
        ]);
      } else {
        setUsingFallback(false);
        if (data.interactionId) {
          setInteractionId(data.interactionId);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: 'a-' + Date.now(),
            role: 'assistant',
            text: data.reply,
            lookedUpRef: data.lookedUpRef || null,
            foundRecord: Boolean(data.foundRecord),
            citations: Array.isArray(data.citations) ? data.citations : []
          }
        ]);
      }
    } catch (err) {
      console.warn('BPLO AI Assistant network error:', err);
      setUsingFallback(true);
      setMessages((prev) => [
        ...prev,
        {
          id: 'a-' + Date.now(),
          role: 'assistant',
          text: getLocalFallbackReply(trimmed),
          isFallback: true
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="no-print fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 font-['Poppins',sans-serif] flex flex-col items-end">
      {/* Chat Window */}
      {isOpen && (
        <div className="mb-3 w-[calc(100vw-2rem)] sm:w-[390px] h-[540px] max-h-[78vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-fadeIn">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#1B4332] to-[#159847] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white p-1 flex items-center justify-center shrink-0">
                <img
                  src="/assets/images/bogo_city_logo.png"
                  alt="City of Bogo Seal"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-bold text-xs sm:text-sm truncate">BPLO AI Assistant</h3>
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white/20 text-emerald-100">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Gemini</span>
                  </span>
                </div>
                <p className="text-[10px] text-emerald-100/90 truncate">
                  {activeTenant?.name || 'City of Bogo'} • Online Permit Help
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetChat}
                className="p-1.5 rounded-full hover:bg-white/15 text-white/85 hover:text-white transition-colors cursor-pointer"
                title="Start New Conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/15 text-white/85 hover:text-white transition-colors cursor-pointer"
                title="Minimize Chat"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FAFAF8]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 rounded-full bg-emerald-100 border border-emerald-200 text-[#159847] flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs ${
                      isUser
                        ? 'bg-[#159847] text-white rounded-br-sm'
                        : 'bg-white border border-slate-200 text-slate-700 rounded-bl-sm'
                    }`}
                  >
                    {isUser ? (
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    ) : (
                      <>
                        {msg.lookedUpRef && (
                          <div className="mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3 text-[#159847]" />
                            <span>
                              {msg.foundRecord
                                ? `Verified Live Record • ${msg.lookedUpRef}`
                                : `Live DB Check • ${msg.lookedUpRef}`}
                            </span>
                          </div>
                        )}
                        {renderMessageContent(msg.text)}
                        {Array.isArray(msg.citations) && msg.citations.length > 0 && (
                          <div className="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-1">
                            <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">
                              Official Sources:
                            </span>
                            {msg.citations.map((src, cIdx) => (
                              <span
                                key={cIdx}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200"
                              >
                                {src}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Typing indicator */}
            {isSending && (
              <div className="flex items-end gap-2 justify-start">
                <div className="w-7 h-7 rounded-full bg-emerald-100 border border-emerald-200 text-[#159847] flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#159847] animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#159847] animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#159847] animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}

            {/* Quick Prompt Chips (shown when chat just started) */}
            {messages.length <= 1 && !isSending && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                  Quick Questions:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="text-left text-[11px] font-medium px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-200 hover:border-[#159847] transition-all cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Fallback notice bar if Gemini key hasn't finished syncing */}
          {usingFallback && (
            <div className="px-3.5 py-1.5 bg-amber-50 border-t border-amber-200 text-[10px] text-amber-800 flex items-center gap-1.5 shrink-0">
              <AlertCircle className="w-3 h-3 shrink-0 text-amber-600" />
              <span>Using built-in BPLO quick guide (AI cloud sync standby).</span>
            </div>
          )}

          {/* Input Box */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or enter Ref No. (BOGO-...)"
              disabled={isSending}
              className="flex-1 px-3.5 py-2.5 rounded-full bg-[#F2F5F0] border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#159847] focus:bg-white transition-all"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="w-9 h-9 rounded-full bg-[#159847] hover:bg-[#12823c] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-95"
              title="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Footer Disclaimer */}
          <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100 text-center text-[10px] text-slate-400 flex items-center justify-center gap-1 shrink-0">
            <ShieldCheck className="w-3 h-3 text-[#159847]" />
            <span>AI guide &amp; live BPLO status • Final fees issued by BPLO Staff</span>
          </div>
        </div>
      )}

      {/* Floating Toggle Pill Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="group flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#159847] hover:bg-[#12823c] active:scale-95 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-900/20 border-2 border-white transition-all cursor-pointer"
        title="Ask BPLO AI Assistant"
      >
        {isOpen ? (
          <>
            <X className="w-5 h-5" />
            <span>Close Assistant</span>
          </>
        ) : (
          <>
            <div className="relative">
              <MessageCircle className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-300 border-2 border-[#159847]" />
            </div>
            <span>Ask BPLO AI</span>
          </>
        )}
      </button>
    </div>
  );
}

