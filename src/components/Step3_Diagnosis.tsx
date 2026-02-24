import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Stethoscope, Loader2, AlertCircle, CheckCircle2, Sparkles, RefreshCcw, Info } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { geminiService } from '../services/geminiService';
import { Critique } from '../types';

interface Props {
  lang: string;
  resume: string;
  jd: string;
  onComplete: (critiques: Critique[], finalResume?: string) => void;
}

export default function Step3_Diagnosis({ lang, resume, jd, onComplete }: Props) {
  const [critiques, setCritiques] = useState<Critique[]>([]);
  const [loading, setLoading] = useState(true);
  const [polishing, setPolishing] = useState(false);

  const t = (en: string, zh: string) => (lang === 'zh-CN' ? zh : en);

  useEffect(() => {
    const runDiagnosis = async () => {
      try {
        const diag = await geminiService.diagnoseResume(resume, jd, lang);
        setCritiques(diag);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    runDiagnosis();
  }, [resume, jd, lang]);

  const handleFinalPolish = async () => {
    setPolishing(true);
    try {
      const finalResume = await geminiService.finalATSPolish(resume, jd, lang);
      const trimmed = finalResume?.trim() || '';
      onComplete(critiques, trimmed);
    } catch (error) {
      console.error(error);
      alert(t('Failed to perform final polish. Please try again.', '执行最终打磨失败。请重试。'));
    } finally {
      setPolishing(false);
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'Fatal': return 'bg-red-50/50 text-red-700 border-red-200 shadow-red-50';
      case 'Important': return 'bg-orange-50/50 text-orange-700 border-orange-200 shadow-orange-50';
      case 'Minor': return 'bg-sky-50/50 text-sky-700 border-sky-200 shadow-sky-50';
      default: return 'bg-slate-50/50 text-slate-700 border-slate-200 shadow-slate-50';
    }
  };

  const getBadgeColor = (level: string) => {
    switch (level) {
      case 'Fatal': return 'bg-red-600';
      case 'Important': return 'bg-orange-500';
      case 'Minor': return 'bg-sky-500';
      default: return 'bg-slate-500';
    }
  };

  return (
    <div className="space-y-12">
      {/* Resume Preview */}
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-slate-900 animate-pulse" />
            <h3 className="font-bold uppercase tracking-[0.2em] text-[10px] text-slate-500">{t('Current Draft', '当前草稿')}</h3>
          </div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('A4 Preview', 'A4 预览')}</span>
        </div>
        <div className="glass-card p-12 min-h-[842px] prose-resume max-w-none overflow-auto bg-white shadow-2xl ring-1 ring-slate-200/60 custom-scrollbar">
          <ReactMarkdown>{resume}</ReactMarkdown>
        </div>
      </div>

      {/* Diagnosis Panel */}
      <div className="space-y-10">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xl shadow-slate-200">
            <Stethoscope size={28} />
          </div>
          <div>
            <h3 className="font-bold text-2xl text-slate-900 tracking-tight">{t('Critiques & Diagnosis', '批评与诊断')}</h3>
            <p className="text-slate-500 text-base font-light">{t('Brutal feedback to make your resume stand out.', '残酷的反馈，让你的简历脱颖而出。')}</p>
          </div>
        </div>

        <div className="space-y-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-32 space-y-6 bg-slate-50/50 rounded-[2.5rem] border-2 border-dashed border-slate-200 shadow-inner">
              <div className="relative">
                <Loader2 size={48} className="animate-spin text-slate-300" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-2 h-2 bg-sky-500 rounded-full animate-ping" />
                </div>
              </div>
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.3em]">{t('Analyzing resume...', '正在分析简历...')}</p>
            </div>
          ) : (
            <>
              <div className="space-y-6 max-h-[600px] overflow-auto pr-4 custom-scrollbar">
                {(critiques || []).map((critique, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className={`p-8 border-2 rounded-[2rem] space-y-5 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 ${getLevelColor(critique.level)}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-bold uppercase tracking-[0.2em] px-4 py-1.5 rounded-full text-white shadow-lg ${getBadgeColor(critique.level)}`}>
                        {critique.level === 'Fatal' ? t('Fatal', '致命') : 
                         critique.level === 'Important' ? t('Important', '重要') : 
                         t('Minor', '微瑕')}
                      </span>
                    </div>
                    <div>
                      <p className="text-lg font-bold mb-3 leading-tight tracking-tight">{critique.message}</p>
                      <div className="flex gap-4 items-start mt-5 pt-5 border-t border-current border-opacity-10">
                        <div className="mt-0.5 p-1.5 rounded-xl bg-white/60 shadow-inner">
                          <CheckCircle2 size={16} className="flex-shrink-0" />
                        </div>
                        <p className="text-sm italic opacity-90 leading-relaxed font-medium">
                          <span className="font-bold not-italic uppercase tracking-[0.2em] text-[10px] mr-2 text-slate-900">{t('Advice:', '建议：')}</span> 
                          {critique.advice}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="pt-10 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <button
                  onClick={() => onComplete(critiques)}
                  className="flex items-center justify-center gap-3 bg-white border-2 border-slate-200 text-slate-900 px-8 py-5 rounded-2xl font-bold hover:bg-slate-50 transition-all shadow-lg shadow-slate-100 group"
                >
                  <RefreshCcw size={20} className="group-hover:rotate-180 transition-transform duration-700" />
                  {t('Apply Feedback & Iterate', '应用反馈并迭代')}
                </button>
                <button
                  onClick={handleFinalPolish}
                  disabled={polishing}
                  className="btn-primary flex items-center justify-center gap-3 min-w-[200px]"
                >
                  {polishing && (
                    <div className="particle-container">
                      <div className="particle-line" />
                    </div>
                  )}
                  {polishing ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} className="group-hover:scale-125 transition-transform duration-500" />}
                  {t('Final ATS Polish', '最终 ATS 打磨')}
                </button>
              </div>
            </>
          )}
        </div>

        <motion.div 
          className="p-8 bg-sky-50 border border-sky-100 rounded-[2rem] flex gap-5 items-start shadow-inner"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <div className="p-2.5 bg-white rounded-xl text-sky-600 shadow-sm">
            <Info size={22} className="flex-shrink-0" />
          </div>
          <p className="text-sm text-sky-800 leading-relaxed font-medium">
            <span className="font-bold uppercase tracking-[0.2em] text-[10px] block mb-2 text-sky-900">{t('Note:', '注意：')}</span> 
            {t('"Apply Feedback" lets you provide more info. "Final ATS Polish" strictly formats the current data for machine readability.', '“应用反馈”允许你提供更多信息。“最终 ATS 打磨”严格按照机器可读性格式化当前数据。')}
          </p>
        </motion.div>
      </div>
    </div>
  );
}
