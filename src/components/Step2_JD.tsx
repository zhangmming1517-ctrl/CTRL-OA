import React, { useState } from 'react';
import { motion } from 'motion/react';
import { FileText, Loader2, Wand2, Zap, Info } from 'lucide-react';
import { geminiService } from '../services/geminiService';
import { MasterDocument } from '../types';

interface Props {
  lang: string;
  masterDoc: MasterDocument;
  onComplete: (resume: string, jd: string) => void;
}

export default function Step2_JD({ lang, masterDoc, onComplete }: Props) {
  const [jd, setJd] = useState('');
  const [loading, setLoading] = useState(false);

  const t = (en: string, zh: string) => (lang === 'zh-CN' ? zh : en);

  const handleSubmit = async () => {
    if (!jd.trim()) return;
    setLoading(true);
    try {
      const resume = await geminiService.generateTailoredResume(masterDoc, jd, lang);
      const trimmed = resume?.trim() || '';
      if (trimmed === "Resume optimization stopped due to insufficient verifiable input.") {
        alert(t("Resume optimization stopped due to insufficient verifiable input. Please provide more details in your experience dump.", "由于缺乏可验证的输入，简历优化已停止。请在你的经历倾倒中提供更多细节。"));
      } else {
        onComplete(trimmed, jd);
      }
    } catch (error) {
      console.error(error);
      alert(t('Failed to generate resume. Please try again.', '生成简历失败。请重试。'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-12">
      <div className="glass-card p-10">
        <div className="flex items-center gap-4 mb-10">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xl shadow-slate-200">
            <FileText size={28} />
          </div>
          <div>
            <h3 className="font-bold text-2xl text-slate-900 tracking-tight">{t('Target Job Description', '目标职位描述')}</h3>
            <p className="text-slate-500 text-base font-light">{t('Paste the JD you are applying for. We\'ll use this to tailor your story.', '粘贴你正在申请的职位描述。我们将用它来定制你的故事。')}</p>
          </div>
        </div>

        <div className="relative group">
          <textarea
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder={t("Paste the job description here...", "在此粘贴职位描述...")}
            className="w-full h-96 p-8 bg-slate-50/50 border border-slate-200 rounded-3xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all resize-none font-sans text-slate-800 placeholder:text-slate-300 leading-relaxed text-xl shadow-inner"
          />
        </div>

        <div className="mt-10 flex justify-between items-center">
          <button
            onClick={() => setJd(t("Senior Frontend Engineer\n\nRequirements:\n- 5+ years of experience with React\n- Strong understanding of Node.js and backend integration\n- Experience building real-time dashboards\n- BS in Computer Science or related field", "高级前端工程师\n\n要求：\n- 5 年以上 React 经验\n- 对 Node.js 和后端集成有深刻理解\n- 有构建实时仪表板的经验\n- 计算机科学或相关专业学士学位"))}
            className="text-[10px] font-bold text-slate-400 hover:text-slate-900 uppercase tracking-[0.2em] transition-all flex items-center gap-2"
          >
            <Zap size={12} />
            {t('Load Example JD', '加载示例 JD')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || !jd.trim()}
            className="btn-primary flex items-center gap-3 min-w-[240px] justify-center"
          >
            {loading && (
              <div className="particle-container">
                <div className="particle-line" />
              </div>
            )}
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                {t('Tailoring Resume...', '定制简历中...')}
              </>
            ) : (
              <>
                <Wand2 size={20} />
                {t('Generate Tailored Resume', '生成定制简历')}
              </>
            )}
          </button>
        </div>
      </div>

      <motion.div 
        className="p-10 bg-slate-900 text-white rounded-[2.5rem] shadow-2xl relative overflow-hidden group"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl -mr-32 -mt-32 transition-all group-hover:bg-sky-500/20" />
        
        <div className="flex items-center gap-4 mb-6">
          <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-sky-400 shadow-inner">
            <Info size={20} />
          </div>
          <h4 className="font-bold uppercase tracking-[0.2em] text-[10px] text-sky-400">
            {t('How it works', '工作原理')}
          </h4>
        </div>
        <p className="text-slate-300 leading-relaxed text-lg font-light">
          {t('We compare your ', '我们将你的 ')}
          <span className="text-white font-bold">{t('Master Experience', '主经历')}</span>
          {t(' with the ', ' 与 ')}
          <span className="text-white font-bold">{t('Job Description', '职位描述')}</span>
          {t('. The AI identifies the most relevant achievements and keywords to ensure your resume passes the ATS and catches the recruiter\'s eye.', ' 进行对比。AI 会识别最相关的成就和关键词，以确保你的简历通过 ATS 并吸引招聘人员的注意。')}
        </p>
      </motion.div>
    </div>
  );
}
