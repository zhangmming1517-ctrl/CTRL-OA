import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BrainCircuit, Loader2, Sparkles, Mic, MicOff, Upload, FileText, X, Check, Globe, Zap } from 'lucide-react';
import { geminiService } from '../services/geminiService';
import { MasterDocument } from '../types';

interface Props {
  lang: string;
  onComplete: (doc: MasterDocument) => void;
}

type Mode = 'manual' | 'upload';

export default function Step1_Dump({ lang, onComplete }: Props) {
  const [mode, setMode] = useState<Mode>('manual');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [structuredDoc, setStructuredDoc] = useState<MasterDocument | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState<'uploading' | 'processing'>('uploading');
  
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const t = (en: string, zh: string) => (lang === 'zh-CN' ? zh : en);

  const getFriendlyUploadError = (errorMessage?: string, fileType?: string) => {
    if (errorMessage?.includes('PDF_TEXT_EXTRACTION_FAILED') || (fileType === 'application/pdf' && errorMessage?.includes('Failed to extract text from PDF'))) {
      return t(
        'Unable to extract text from this PDF. Please upload a clearer PDF or switch to an image version (JPG/PNG).',
        '无法从该 PDF 提取文本，请上传更清晰的 PDF，或改传图片版简历（JPG/PNG）。'
      );
    }

    if (errorMessage?.includes('Current provider only supports image parsing')) {
      return t(
        'This provider cannot parse this file type directly. Please upload an image version (JPG/PNG) or switch provider.',
        '当前提供商暂不支持直接解析此文件类型，请改传图片版简历（JPG/PNG）或切换提供商。'
      );
    }

    return errorMessage || t('Unknown error', '未知错误');
  };

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        if (finalTranscript) {
          setText(prev => prev + (prev ? ' ' : '') + finalTranscript);
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsRecording(false);
      };

      recognitionRef.current.onend = () => {
        setIsRecording(false);
      };
    }
  }, []);

  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = lang;
    }
  }, [lang]);

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
      setIsRecording(true);
    }
  };

  const handleSubmit = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setNotification(null);
    try {
      const doc = await geminiService.structureExperience(text, lang);
      setStructuredDoc(doc);
      setNotification({ type: 'success', message: t('Experience processed successfully!', '经历处理成功！') });
      setTimeout(() => setNotification(null), 5000);
    } catch (error: any) {
      console.error(error);
      setNotification({ 
        type: 'error', 
        message: t('Failed to process experience: ', '处理经历失败：') + (error.message || t('Unknown error', '未知错误')) 
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setLoading(true);
    setUploadProgress(0);
    setUploadStage('uploading');
    setNotification(null);
    try {
      const reader = new FileReader();
      reader.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = Math.round((event.loaded / event.total) * 100);
          setUploadProgress(progress);
        }
      };
      reader.onload = async () => {
        try {
          setUploadProgress(100);
          setUploadStage('processing');
          const base64 = (reader.result as string).split(',')[1];
          const doc = await geminiService.processFile(base64, file.type, lang);
          setStructuredDoc(doc);
          setNotification({ type: 'success', message: t('File uploaded and processed successfully!', '文件上传并处理成功！') });
          setTimeout(() => setNotification(null), 5000);
          setLoading(false);
        } catch (innerError: any) {
          console.error(innerError);
          const friendlyMessage = getFriendlyUploadError(innerError?.message, file.type);
          setNotification({ 
            type: 'error', 
            message: t('Failed to process file: ', '处理文件失败：') + friendlyMessage 
          });
          setLoading(false);
        }
      };
      reader.onerror = () => {
        setNotification({ type: 'error', message: t('Failed to read file.', '读取文件失败。') });
        setLoading(false);
      };
      reader.readAsDataURL(file);
    } catch (error: any) {
      console.error(error);
      setNotification({ 
        type: 'error', 
        message: t('Failed to initiate upload: ', '启动上传失败：') + (error.message || t('Unknown error', '未知错误')) 
      });
      setLoading(false);
    }
  };

  if (structuredDoc) {
    return (
      <motion.div 
        className="space-y-6 relative"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <AnimatePresence>
          {notification && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute -top-12 left-0 right-0 flex justify-center z-20 pointer-events-none"
            >
              <div className={`${notification.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'} text-white px-6 py-2 rounded-full shadow-xl flex items-center gap-2 text-xs font-bold uppercase tracking-widest`}>
                {notification.type === 'success' ? <Check size={14} /> : <X size={14} />}
                {notification.message}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="glass-card p-10">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-100">
                <Check size={24} />
              </div>
              <div>
                <h3 className="font-bold text-xl text-slate-900">{t('Experience Document Refined', '经历文档已精炼')}</h3>
                <p className="text-slate-500 text-sm">{t("We've cleaned up the filler talk and structured your history.", "我们已经清除了口水话并整理了你的历史经历。")}</p>
              </div>
            </div>
            <button 
              onClick={() => setStructuredDoc(null)}
              className="text-xs font-bold text-slate-400 hover:text-slate-900 uppercase tracking-widest transition-colors"
            >
              {t('Start Over', '重新开始')}
            </button>
          </div>

          <div className="space-y-10 max-h-[600px] overflow-auto pr-6 custom-scrollbar">
            {/* Personal Info */}
            {structuredDoc.personalInfo && (
              <section className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                  <div className="w-1 h-1 bg-slate-400 rounded-full" />
                  {t('Personal Info', '个人信息')}
                </h4>
                <div className="grid grid-cols-2 gap-6">
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                    <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-1">{t('Name', '姓名')}</p>
                    <p className="text-base font-bold text-slate-900">{structuredDoc.personalInfo.name || 'N/A'}</p>
                  </div>
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                    <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-1">{t('Email', '邮箱')}</p>
                    <p className="text-base font-bold text-slate-900">{structuredDoc.personalInfo.email || 'N/A'}</p>
                  </div>
                </div>
              </section>
            )}

            {/* Experiences */}
            <section className="animate-in fade-in slide-in-from-bottom-4 duration-500 delay-150">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                <div className="w-1 h-1 bg-slate-400 rounded-full" />
                {t('Work Experience', '工作经历')}
              </h4>
              <div className="space-y-6">
                {(structuredDoc.experiences || []).map((exp, idx) => (
                  <div key={idx} className="p-6 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner group transition-all hover:bg-white hover:shadow-md">
                    <div className="flex justify-between items-start mb-3">
                      <h5 className="font-bold text-slate-900 text-lg">{exp.title}</h5>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-white px-3 py-1 rounded-full border border-slate-100">{exp.period}</span>
                    </div>
                    <p className="text-sm text-sky-600 mb-4 font-bold tracking-tight">{exp.company}</p>
                    <ul className="space-y-2">
                      {(exp.achievements || []).map((ach, i) => (
                        <li key={i} className="text-sm text-slate-600 flex gap-3 items-start">
                          <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 flex-shrink-0" />
                          <span className="leading-relaxed">{ach}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            {/* Education */}
            <section className="animate-in fade-in slide-in-from-bottom-4 duration-500 delay-300">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                <div className="w-1 h-1 bg-slate-400 rounded-full" />
                {t('Education', '教育经历')}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {(structuredDoc.education || []).map((edu, idx) => (
                  <div key={idx} className="p-6 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                    <h5 className="font-bold text-slate-900 text-base mb-1">{edu.school}</h5>
                    <p className="text-sm text-slate-500 font-medium">{edu.degree}</p>
                    <p className="text-[10px] text-slate-400 mt-3 font-bold uppercase tracking-widest">{edu.period}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Skills */}
            <section className="animate-in fade-in slide-in-from-bottom-4 duration-500 delay-500">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                <div className="w-1 h-1 bg-slate-400 rounded-full" />
                {t('Skills', '技能')}
              </h4>
              <div className="flex flex-wrap gap-2">
                {(structuredDoc.skills || []).map((skill, idx) => (
                  <span key={idx} className="px-4 py-1.5 bg-slate-900 text-white text-[10px] font-bold uppercase tracking-widest rounded-full shadow-lg shadow-slate-200">
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-100 flex justify-end">
            <button
              onClick={() => onComplete(structuredDoc)}
              className="btn-primary flex items-center gap-3"
            >
              {t('Confirm & Continue to JD', '确认并继续分析 JD')}
              <Sparkles size={20} />
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-12">
      <div className="flex p-1.5 bg-slate-100/80 backdrop-blur-sm rounded-2xl w-fit mx-auto no-print border border-slate-200/60 shadow-inner">
        <button 
          onClick={() => setMode('manual')}
          className={`px-10 py-3 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all duration-500 ${mode === 'manual' ? 'bg-white shadow-lg text-slate-900' : 'text-slate-400 hover:text-slate-600'}`}
        >
          {t('Speak / Write', '说话 / 书写')}
        </button>
        <button 
          onClick={() => setMode('upload')}
          className={`px-10 py-3 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all duration-500 ${mode === 'upload' ? 'bg-white shadow-lg text-slate-900' : 'text-slate-400 hover:text-slate-600'}`}
        >
          {t('Upload File', '上传文件')}
        </button>
      </div>

      <div className="glass-card overflow-hidden relative">
        <AnimatePresence>
          {notification && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute top-4 left-0 right-0 flex justify-center z-20 pointer-events-none"
            >
              <div className={`${notification.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'} text-white px-6 py-2 rounded-full shadow-xl flex items-center gap-2 text-xs font-bold uppercase tracking-widest pointer-events-auto`}>
                {notification.type === 'success' ? <Check size={14} /> : <X size={14} />}
                {notification.message}
                <button onClick={() => setNotification(null)} className="ml-2 hover:opacity-70">
                  <X size={12} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {mode === 'manual' ? (
          <div className="p-10">
            <div className="flex items-center gap-4 mb-10">
              <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xl shadow-slate-200">
                <BrainCircuit size={28} />
              </div>
              <div>
                <h3 className="font-bold text-2xl text-slate-900 tracking-tight">{t('Experience Dump', '经历倾倒')}</h3>
                <p className="text-slate-500 text-base font-light">{t('Tell us your story. Don\'t worry about formatting.', '讲述你的故事。不要担心格式。')}</p>
              </div>
            </div>

            <div className="relative group">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t("e.g., I worked at Google for 3 years as a Senior Software Engineer. I led the migration to microservices...", "例如：我在 Google 工作了 3 年，担任高级软件工程师。我领导了向微服务的迁移...")}
                className="w-full h-96 p-8 bg-slate-50/50 border border-slate-200 rounded-3xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all resize-none font-sans text-slate-800 placeholder:text-slate-300 leading-relaxed text-xl shadow-inner"
              />
              
              <div className="absolute bottom-8 right-8 flex items-center gap-4">
                {isRecording && (
                  <motion.div 
                    className="flex items-center gap-2 px-5 py-2.5 bg-red-50 border border-red-100 rounded-full text-red-600 text-[10px] font-bold uppercase tracking-[0.2em] shadow-lg shadow-red-100"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <div className="w-2 h-2 bg-red-600 rounded-full animate-ping" />
                    {t('Listening', '正在聆听')}
                  </motion.div>
                )}
                <motion.button
                  onClick={toggleRecording}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={`w-20 h-20 rounded-3xl flex items-center justify-center transition-all shadow-2xl ${
                    isRecording 
                      ? 'bg-red-600 text-white ring-8 ring-red-50' 
                      : 'bg-slate-900 text-white hover:bg-slate-800 ring-8 ring-slate-50'
                  }`}
                >
                  {isRecording ? <MicOff size={28} /> : <Mic size={28} />}
                </motion.button>
              </div>
            </div>

            <div className="mt-10 flex justify-between items-center">
              <button
                onClick={() => setText(t("I have 5 years of experience in React and Node.js. I worked at TechCorp where I built a real-time dashboard that increased user engagement by 20%. I also have a BS in Computer Science from Stanford.", "我有 5 年 React 和 Node.js 的经验。我曾在 TechCorp 工作，在那里我构建了一个实时仪表板，使用户参与度提高了 20%。我还拥有斯坦福大学的计算机科学学士学位。"))}
                className="text-[10px] font-bold text-slate-400 hover:text-slate-900 uppercase tracking-[0.2em] transition-all flex items-center gap-2"
              >
                <Zap size={12} />
                {t('Load Example', '加载示例')}
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading || !text.trim()}
                className="btn-primary flex items-center gap-3 min-w-[200px] justify-center"
              >
                {loading && (
                  <div className="particle-container">
                    <div className="particle-line" />
                  </div>
                )}
                {loading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    {t('Structuring...', '整理中...')}
                  </>
                ) : (
                  <>
                    <Sparkles size={20} />
                    {t('Refine Experience', '精炼经历')}
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-16">
            <div 
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) {
                  const event = { target: { files: [file] } } as any;
                  handleFileUpload(event);
                }
              }}
              className="border-2 border-dashed border-slate-200 rounded-[3rem] p-24 flex flex-col items-center justify-center gap-8 hover:border-sky-400 hover:bg-sky-50/30 transition-all cursor-pointer group relative overflow-hidden shadow-inner"
            >
              <motion.div 
                className="w-28 h-28 rounded-[2rem] bg-slate-100 flex items-center justify-center text-slate-400 group-hover:text-white group-hover:bg-slate-900 transition-all shadow-lg"
                whileHover={{ rotate: 10, scale: 1.1 }}
              >
                {loading ? <Loader2 size={48} className="animate-spin" /> : <Upload size={48} />}
              </motion.div>
              <div className="text-center">
                <p className="text-2xl font-bold text-slate-900 mb-3 tracking-tight">{t('Drop your resume here', '将简历拖放到此处')}</p>
                <p className="text-sm text-slate-400 font-medium">{t('Support PDF and Images', '支持 PDF 和图片')}</p>
              </div>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                className="hidden" 
                accept=".pdf,image/*"
              />
              
              {loading && (
                <div className="absolute inset-0 bg-white/90 backdrop-blur-md flex flex-col items-center justify-center gap-6">
                  <div className="relative">
                    <Loader2 size={64} className="animate-spin text-slate-900" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-2 h-2 bg-sky-500 rounded-full animate-ping" />
                    </div>
                  </div>
                  <div className="w-full max-w-sm px-6 space-y-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-900 text-center">
                      {uploadStage === 'uploading' ? t('Uploading File', '正在上传文件') : t('Analyzing Document', '正在分析文档')}
                    </p>
                    <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-900 rounded-full transition-all duration-300"
                        style={{ width: `${uploadStage === 'uploading' ? uploadProgress : 100}%` }}
                      />
                    </div>
                    <p className="text-center text-xs font-semibold text-slate-600">
                      {uploadStage === 'uploading' ? `${uploadProgress}%` : t('Upload complete, processing...', '上传完成，正在处理...')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {[
          { icon: <Mic size={24} />, title: t('Voice First', '语音优先'), desc: t('Just talk to the AI. It will filter out the "ums" and "likes" automatically.', '直接与 AI 对话。它会自动过滤掉“嗯”、“那个”等口水话。') },
          { icon: <Upload size={24} />, title: t('Legacy Support', '旧版支持'), desc: t('Upload your old PDF resume to give the AI a head start.', '上传你的旧 PDF 简历，让 AI 有个良好的开端。') },
          { icon: <Sparkles size={24} />, title: t('Clean Output', '整洁输出'), desc: t("We'll present a structured document for your review before moving on.", "在继续之前，我们将呈现一份结构化文档供你审阅。") }
        ].map((item, i) => (
          <motion.div 
            key={i} 
            className="p-10 rounded-[2.5rem] border border-slate-200 bg-white shadow-soft group hover:shadow-2xl hover:-translate-y-2 transition-all duration-500"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 + 0.5 }}
          >
            <div className="w-14 h-14 bg-slate-50 text-slate-900 rounded-2xl flex items-center justify-center mb-8 group-hover:bg-slate-900 group-hover:text-white transition-all duration-500 shadow-inner">
              {item.icon}
            </div>
            <h4 className="font-bold text-xl text-slate-900 mb-3 tracking-tight">{item.title}</h4>
            <p className="text-sm text-slate-500 leading-relaxed font-light">{item.desc}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
