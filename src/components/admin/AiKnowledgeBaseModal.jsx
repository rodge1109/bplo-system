import React, { useState, useEffect } from 'react';
import {
  X,
  Upload,
  FileText,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Database,
  BookOpen
} from 'lucide-react';
import { supabase } from '../../supabaseClient';

const DOCUMENT_CATEGORIES = [
  'Local Revenue Code',
  "BPLO Citizen's Charter",
  'Fee Schedule / Tax Table',
  'Municipal Ordinance / Memo',
  'Requirements & Guidelines'
];

export default function AiKnowledgeBaseModal({
  isOpen,
  onClose,
  activeTenant,
  currentUser
}) {
  const tenantCode = activeTenant?.code || 'BOGO';
  const [documents, setDocuments] = useState([]);
  const [storeName, setStoreName] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Upload form fields
  const [selectedFile, setSelectedFile] = useState(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState(DOCUMENT_CATEGORIES[0]);

  const fetchDocuments = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const { data, error } = await supabase.functions.invoke('bplo-ai-knowledge', {
        body: { action: 'list', tenantCode }
      });

      if (error) {
        throw new Error(error.message || 'Unable to load knowledge base documents.');
      }

      setDocuments(Array.isArray(data?.documents) ? data.documents : []);
      setStoreName(data?.storeName || null);
    } catch (err) {
      console.error('Fetch KB docs error:', err);
      setErrorMessage(err.message || 'Failed to load AI Knowledge Base documents.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchDocuments();
    }
  }, [isOpen, tenantCode]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    setSuccessMessage('');

    if (file.size > 20 * 1024 * 1024) {
      setErrorMessage('File exceeds the 20MB limit per file. Please compress the document and retry.');
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
    if (!docTitle.trim()) {
      setDocTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMessage('Please select a PDF, Word (.docx), or text document to upload.');
      return;
    }

    setIsUploading(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', docTitle.trim() || selectedFile.name);
      formData.append('category', docCategory);
      formData.append('tenantCode', tenantCode);
      formData.append('uploadedBy', currentUser?.fullName || currentUser?.email || 'BPLO Admin');

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      const res = await fetch(`${supabaseUrl}/functions/v1/bplo-ai-knowledge`, {
        method: 'POST',
        headers: {
          apikey: supabaseKey
        },
        body: formData
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error || `Upload failed (Status ${res.status})`);
      }

      setSuccessMessage(
        `"${payload.document?.title || selectedFile.name}" has been uploaded and indexed in Gemini File Search! The BPLO AI Assistant can now cite this official document.`
      );
      setSelectedFile(null);
      setDocTitle('');
      await fetchDocuments();
    } catch (err) {
      console.error('Upload KB error:', err);
      setErrorMessage(err.message || 'Failed to upload document to Gemini File Search.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Remove "${doc.title}" from the AI Knowledge Base? The chatbot will no longer reference this file.`)) {
      return;
    }

    setDeletingId(doc.id);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const { data, error } = await supabase.functions.invoke('bplo-ai-knowledge', {
        body: {
          action: 'delete',
          id: doc.id,
          geminiDocumentName: doc.gemini_document_name,
          tenantCode
        }
      });

      if (error || !data?.success) {
        throw new Error(error?.message || data?.error || 'Failed to delete document.');
      }

      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setSuccessMessage(`Removed "${doc.title}" from the AI Knowledge Base.`);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete document.');
    } finally {
      setDeletingId(null);
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto font-['Poppins',sans-serif]">
      <div className="bg-white rounded-3xl max-w-3xl w-full border border-slate-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1B4332] to-[#159847] text-white px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-sm sm:text-base">
                  BPLO AI Knowledge Base (Gemini File Search)
                </h3>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-emerald-100">
                  <Sparkles className="w-3 h-3" />
                  <span>Anti-Hallucination RAG</span>
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/90 mt-0.5">
                Upload official {activeTenant?.name || 'City of Bogo'} PDFs (Local Revenue Code, Citizen&apos;s Charter, Fee Schedules) so the AI answers strictly from official documents.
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

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs">
          {/* Status Alerts */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#159847] shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Upload Form Card */}
          <form onSubmit={handleUpload} className="p-4 sm:p-5 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs sm:text-sm">
                <Upload className="w-4 h-4 text-[#159847]" />
                <span>Upload Official Document to AI Knowledge Base</span>
              </div>
              <span className="text-[10px] font-semibold text-emerald-800 bg-white px-2.5 py-0.5 rounded-full border border-emerald-200">
                Free Tier: Up to 1 GB permanent storage
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Document Title *
                </label>
                <input
                  type="text"
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g. City of Bogo Local Revenue Code 2026"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Document Category
                </label>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#159847] focus:outline-none"
                >
                  {DOCUMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* File Dropzone */}
            <div>
              <label className="w-full border-2 border-dashed border-emerald-300 hover:border-[#159847] rounded-2xl p-4 bg-white hover:bg-emerald-50/40 flex flex-col sm:flex-row items-center justify-between gap-3 cursor-pointer transition-all">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#159847] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 text-center sm:text-left">
                    <p className="font-bold text-slate-800 truncate">
                      {selectedFile ? selectedFile.name : 'Choose Official Document (PDF, DOCX, TXT, CSV)'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {selectedFile
                        ? `${formatFileSize(selectedFile.size)} • Ready to upload & index into Gemini File Search`
                        : 'Max 20MB per file • Automatically chunked & indexed permanently'}
                    </p>
                  </div>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[11px] shrink-0">
                  {selectedFile ? 'Change File' : 'Browse File'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.txt,.md,.csv"
                  onChange={handleFileChange}
                  disabled={isUploading}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={isUploading || !selectedFile}
                className="px-6 py-2.5 rounded-full bg-[#159847] hover:bg-[#12823c] disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm"
              >
                {isUploading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading &amp; Indexing in Gemini...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Upload &amp; Train AI Assistant</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Indexed Documents List */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <Database className="w-4 h-4 text-[#159847]" />
                <span>Indexed Official Documents ({documents.length})</span>
              </div>
              <button
                type="button"
                onClick={fetchDocuments}
                disabled={isLoading}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {isLoading ? (
                <div className="p-8 text-center text-slate-400 flex flex-col items-center gap-2">
                  <RefreshCw className="w-5 h-5 animate-spin text-[#159847]" />
                  <span>Loading official knowledge base...</span>
                </div>
              ) : documents.length > 0 ? (
                documents.map((doc) => (
                  <div key={doc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-[#159847] flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                            {doc.title}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                            {doc.category}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{doc.status === 'indexing' ? 'Indexing...' : 'Active in AI'}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          File: {doc.file_name} • {formatFileSize(doc.file_size)} • Uploaded by {doc.uploaded_by || 'Admin'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={deletingId === doc.id}
                      onClick={() => handleDelete(doc)}
                      className="self-end sm:self-center px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                      title="Remove from Gemini File Search"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deletingId === doc.id ? 'Removing...' : 'Remove'}</span>
                    </button>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 space-y-1.5">
                  <BookOpen className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="font-semibold text-slate-600">No official documents uploaded yet.</p>
                  <p className="text-[11px]">
                    Upload your <strong>Local Revenue Code</strong>, <strong>Citizen&apos;s Charter</strong>, or <strong>Fee Schedule PDF</strong> above to ground the AI chatbot in official records.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Store Info Footer Note */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#159847] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-800">How this prevents AI hallucinations: </span>
              Uploaded documents are permanently indexed inside Google Gemini File Search
              {storeName ? (
                <> (<code className="font-mono text-[10px] bg-slate-200/70 px-1 py-0.5 rounded">{storeName}</code>)</>
              ) : null}
              . Whenever an applicant asks about tax rates, ordinances, or office policies, <strong>Ask BPLO AI</strong> searches these official files first and cites the exact document.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

