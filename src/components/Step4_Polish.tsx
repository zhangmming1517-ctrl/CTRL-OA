import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Loader2, Download, Send, CheckCircle2, FileText, ArrowLeft, FileDown, FileType, FileEdit } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { geminiService } from '../services/geminiService';
import { Critique } from '../types';

interface Props {
  lang: string;
  initialResume: string;
  jd: string;
  critiques: Critique[];
  isFinal?: boolean;
  onBack: () => void;
}

export default function Step4_Polish({ lang, initialResume, jd, critiques, isFinal, onBack }: Props) {
  const [resume, setResume] = useState(initialResume);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const t = (en: string, zh: string) => (lang === 'zh-CN' ? zh : en);
  const levelOrder: Record<Critique['level'], number> = { Fatal: 0, Important: 1, Minor: 2 };
  const sortedCritiques = [...(critiques || [])].sort((a, b) => levelOrder[a.level] - levelOrder[b.level]);

  useEffect(() => {
    setResume(initialResume);
  }, [initialResume]);

  const handlePolish = async () => {
    if (!feedback.trim()) return;
    setLoading(true);
    try {
      const updatedResume = await geminiService.polishResume(resume, jd, feedback, lang);
      const trimmed = updatedResume?.trim() || '';
      setResume(trimmed);
      setFeedback('');
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error(error);
      alert(t('Failed to update resume. Please try again.', '更新简历失败。请重试。'));
    } finally {
      setLoading(false);
    }
  };

  const downloadTxt = () => {
    const element = document.createElement("a");
    const file = new Blob([resume], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = isFinal ? "resume_ats_final.txt" : "resume_draft.txt";
    document.body.appendChild(element);
    element.click();
  };

  const downloadDocx = () => {
    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' "+
            "xmlns:w='urn:schemas-microsoft-com:office:word' "+
            "xmlns='http://www.w3.org/TR/REC-html40'>"+
            "<head><meta charset='utf-8'><title>Export HTML to Word</title></head><body>";
    const footer = "</body></html>";
    const sourceHTML = header + document.getElementById("resume-preview")?.innerHTML + footer;
    
    const source = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(sourceHTML);
    const fileDownload = document.createElement("a");
    document.body.appendChild(fileDownload);
    fileDownload.href = source;
    fileDownload.download = isFinal ? 'resume_ats_final.doc' : 'resume_draft.doc';
    fileDownload.click();
    document.body.removeChild(fileDownload);
  };

  const printPdf = () => {
    const preview = document.getElementById('resume-preview');
    if (!preview) {
      alert(t('Unable to export PDF: preview not found.', '无法导出 PDF：未找到预览内容。'));
      return;
    }

    const printWindow = window.open('', '_blank', 'width=1024,height=768');
    if (!printWindow) {
      alert(t('Please allow popups to export PDF.', '请允许弹窗后再导出 PDF。'));
      return;
    }

    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${isFinal ? 'ATS Final Resume' : 'Resume Draft'}</title>
          <style>
            body {
              margin: 0;
              padding: 20mm;
              font-family: "Times New Roman", serif;
              color: #1e293b;
              line-height: 1.6;
              background: #ffffff;
            }
            h1 { font-size: 28px; margin: 0 0 18px 0; border-bottom: 2px solid #0f172a; padding-bottom: 8px; text-transform: uppercase; }
            h2 { font-size: 18px; margin: 24px 0 10px 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; text-transform: uppercase; }
            h3 { font-size: 16px; margin: 14px 0 8px 0; }
            p { margin: 0 0 10px 0; }
            ul { margin: 0 0 12px 20px; padding: 0; }
            li { margin: 0 0 4px 0; }
            strong { color: #0f172a; }
            @page {
              size: A4;
              margin: 20mm;
            }
          </style>
        </head>
        <body>
          ${preview.innerHTML}
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 200);
  };

  return (
    <div className="space-y-8">
      <div className="glass-card p-6 md:p-8">
        <h3 className="font-bold text-xl text-slate-900 tracking-tight mb-6">{t('Remaining Critiques', '剩余批评意见')}</h3>
        <div className="space-y-3">
          {sortedCritiques.length > 0 ? (
            sortedCritiques.map((critique, idx) => (
              <div key={idx} className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <span className={`text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1 rounded-full text-white ${
                  critique.level === 'Fatal' ? 'bg-red-600' : critique.level === 'Important' ? 'bg-orange-500' : 'bg-sky-500'
                }`}>
                  {critique.level === 'Fatal' ? t('Fatal', '致命') : critique.level === 'Important' ? t('Important', '重要') : t('Minor', '微瑕')}
                </span>
                <p className="text-sm text-slate-700 truncate">{critique.message}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">{t('No remaining critiques.', '暂无剩余批评意见。')}</p>
          )}
        </div>
      </div>

      {!isFinal && (
        <div className="glass-card p-8">
          <div className="flex items-center gap-4 mb-8 shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-lg shadow-slate-200">
              <FileEdit size={24} />
            </div>
            <div>
              <h3 className="font-bold text-xl text-slate-900 tracking-tight">{t('Refine & Polish', '精炼与打磨')}</h3>
              <p className="text-slate-500 text-xs font-light">{t('Tell the AI what to change or add.', '告诉 AI 需要更改或添加的内容。')}</p>
            </div>
          </div>

          <div className="relative">
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={t("e.g., Make the Google experience more focused on cloud architecture...", "例如：让 Google 的经历更专注于云架构...")}
              className="w-full min-h-[220px] p-6 bg-slate-50/50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all resize-y font-sans text-slate-800 placeholder:text-slate-300 leading-relaxed text-base shadow-inner"
            />
            <button
              onClick={handlePolish}
              disabled={loading || !feedback.trim()}
              className="absolute bottom-4 right-4 w-12 h-12 bg-slate-900 text-white rounded-xl flex items-center justify-center hover:bg-slate-800 disabled:opacity-50 transition-all shadow-xl group overflow-hidden"
            >
              {loading && (
                <div className="particle-container">
                  <div className="particle-line" />
                </div>
              )}
              {loading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />}
            </button>
          </div>

          {showSuccess && (
            <motion.div
              className="mt-4 flex items-center gap-3 text-emerald-600 text-[10px] font-bold uppercase tracking-[0.2em] bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-100 shadow-sm"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <CheckCircle2 size={14} />
              {t('Resume updated successfully!', '简历更新成功！')}
            </motion.div>
          )}
        </div>
      )}

      <div className={`flex flex-col gap-6 ${isFinal ? 'max-w-4xl mx-auto w-full' : ''}`}>
        {/* Export Toolbar */}
        <div className="flex items-center justify-between bg-slate-900 text-white p-3 rounded-2xl shadow-xl no-print ring-1 ring-white/10 shrink-0">
          <div className="flex items-center gap-3 px-3">
            <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center shadow-inner">
              <FileText size={16} className="text-sky-400" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400">
              {isFinal ? t('ATS FINAL', 'ATS 最终版') : t('DRAFT', '草稿')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={downloadTxt}
              className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-slate-800 text-[10px] font-bold transition-all uppercase tracking-[0.2em] text-slate-300 hover:text-white"
              title={t('Export as Markdown/TXT', '导出为 Markdown/TXT')}
            >
              <FileType size={14} />
              <span className="hidden md:inline">TXT</span>
            </button>
            <button 
              onClick={downloadDocx}
              className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-slate-800 text-[10px] font-bold transition-all uppercase tracking-[0.2em] text-slate-300 hover:text-white"
              title={t('Export as DOCX', '导出为 DOCX')}
            >
              <FileDown size={14} />
              <span className="hidden md:inline">DOCX</span>
            </button>
            <button 
              onClick={printPdf}
              className="flex items-center gap-2 bg-white text-slate-900 px-6 py-2 rounded-lg hover:bg-sky-50 text-[10px] font-bold transition-all shadow-lg uppercase tracking-[0.2em] group/btn"
              title={t('Export as PDF (Print)', '导出为 PDF (打印)')}
            >
              <Download size={14} className="group-hover/btn:translate-y-0.5 transition-transform" />
              {t('Export PDF', '导出 PDF')}
            </button>
          </div>
        </div>

        <div className={`glass-card flex-1 overflow-y-auto bg-white shadow-2xl transition-all duration-700 relative custom-scrollbar ${isFinal ? 'ring-[12px] ring-slate-900/5' : ''}`}>
          <div className="p-12 md:p-16">
            <div id="resume-preview" className="prose-resume max-w-none print-area">
              <ReactMarkdown>{resume}</ReactMarkdown>
            </div>
          </div>
        </div>

        {isFinal && (
          <div className="flex justify-center py-4 no-print shrink-0">
            <button 
              onClick={onBack}
              className="flex items-center gap-3 text-slate-400 hover:text-slate-900 transition-all text-[10px] font-bold uppercase tracking-[0.3em] group"
            >
              <ArrowLeft size={16} className="group-hover:-translate-x-2 transition-transform duration-500" />
              {t('Back to Diagnosis', '返回诊断')}
            </button>
          </div>
        )}
      </div>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-area, .print-area * {
            visibility: visible;
          }
          .print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 0 !important;
            margin: 0 !important;
            box-shadow: none !important;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
          @page {
            size: A4;
            margin: 20mm;
          }
        }
      `}</style>
    </div>
  );
}
