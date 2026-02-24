/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BrainCircuit, 
  FileText, 
  Stethoscope, 
  Sparkles, 
  Check, 
  ArrowLeft,
  Terminal,
  Settings,
  Key,
  X,
  Eye,
  EyeOff,
  ChevronDown,
  Wifi
} from 'lucide-react';
import { geminiService } from './services/geminiService';
import { AppStep, MasterDocument, Critique } from './types';
import Step1_Dump from './components/Step1_Dump';
import Step2_JD from './components/Step2_JD';
import Step3_Diagnosis from './components/Step3_Diagnosis';
import Step4_Polish from './components/Step4_Polish';

interface ApiConfig {
  id: string;
  name: string;
  provider: string;
  model: string;
  apiKey: string;
  apiUrl: string;
}

const API_CONFIG_STORAGE_KEY = 'ctrl-oc-api-configs';

const PROVIDER_PRESETS: Record<string, { defaultApiUrl: string; commonModels: string[] }> = {
  'Google Gemini': {
    defaultApiUrl: 'https://generativelanguage.googleapis.com',
    commonModels: ['gemini-2.0-flash', 'gemini-3-flash-preview', 'gemini-3.1-pro-preview', 'gemini-2.5-flash']
  },
  'Moonshot Kimi': {
    defaultApiUrl: 'https://api.moonshot.cn/v1',
    commonModels: ['kimi-k2-0711-preview', 'moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k']
  },
  'Zhipu AI': {
    defaultApiUrl: 'https://open.bigmodel.cn/api/paas/v4',
    commonModels: ['glm-4.5', 'glm-4-plus', 'glm-4-air', 'glm-4-flash']
  },
  Qwen: {
    defaultApiUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    commonModels: ['qwen-max', 'qwen-plus', 'qwen-turbo', 'qwen2.5-72b-instruct']
  }
};

const DEFAULT_PROVIDER = 'Google Gemini';

const getProviderPreset = (provider: string) => PROVIDER_PRESETS[provider] || PROVIDER_PRESETS[DEFAULT_PROVIDER];

const createEmptyConfig = (provider: string = DEFAULT_PROVIDER): ApiConfig => {
  const preset = getProviderPreset(provider);
  return {
    id: '',
    name: '',
    provider,
    model: preset.commonModels[0] || '',
    apiKey: '',
    apiUrl: preset.defaultApiUrl
  };
};

const createDefaultConfig = (): ApiConfig => ({
  id: 'default',
  name: 'Default Gemini API',
  provider: DEFAULT_PROVIDER,
  model: 'gemini-3-flash-preview',
  apiKey: '',
  apiUrl: PROVIDER_PRESETS[DEFAULT_PROVIDER].defaultApiUrl
});

export default function App() {
  const [step, setStep] = useState<AppStep>('dump');
  const [masterDoc, setMasterDoc] = useState<MasterDocument | null>(null);
  const [jd, setJd] = useState('');
  const [resume, setResume] = useState('');
  const [critiques, setCritiques] = useState<Critique[]>([]);
  const [isFinal, setIsFinal] = useState(false);
  const [lang, setLang] = useState<'en-US' | 'zh-CN'>('en-US');
  
  const [showSettings, setShowSettings] = useState(false);
  const [apiConfigs, setApiConfigs] = useState<ApiConfig[]>([createDefaultConfig()]);
  const [activeConfigId, setActiveConfigId] = useState<string>('default');
  const [editingConfig, setEditingConfig] = useState<ApiConfig>(createEmptyConfig());
  const [showApiKey, setShowApiKey] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [testMessage, setTestMessage] = useState('');
  const [testSuccess, setTestSuccess] = useState<boolean | null>(null);

  const selectedProviderPreset = getProviderPreset(editingConfig.provider);
  const isCustomModel = !selectedProviderPreset.commonModels.includes(editingConfig.model);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(API_CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { apiConfigs?: ApiConfig[]; activeConfigId?: string };
        if (Array.isArray(parsed.apiConfigs) && parsed.apiConfigs.length > 0) {
          setApiConfigs(parsed.apiConfigs);
          const activeExists = parsed.apiConfigs.some(config => config.id === parsed.activeConfigId);
          setActiveConfigId(activeExists ? parsed.activeConfigId || parsed.apiConfigs[0].id : parsed.apiConfigs[0].id);
        }
      }
    } catch (error) {
      console.error('Failed to restore API configs from localStorage:', error);
    } finally {
      setSettingsLoaded(true);
    }
  }, []);

  useEffect(() => {
    const activeConfig = apiConfigs.find(config => config.id === activeConfigId);
    if (activeConfig) {
      geminiService.configure(activeConfig.apiKey, activeConfig.model, activeConfig.apiUrl, activeConfig.provider);
    }
  }, [apiConfigs, activeConfigId]);

  useEffect(() => {
    if (!settingsLoaded) return;
    localStorage.setItem(
      API_CONFIG_STORAGE_KEY,
      JSON.stringify({
        apiConfigs,
        activeConfigId
      })
    );
  }, [apiConfigs, activeConfigId, settingsLoaded]);

  const steps: { id: AppStep; label: string; icon: React.ReactNode }[] = [
    { id: 'dump', label: lang === 'zh-CN' ? '经历倾倒' : 'Experience Dump', icon: <BrainCircuit size={18} /> },
    { id: 'jd', label: lang === 'zh-CN' ? 'JD 分析' : 'JD Analysis', icon: <FileText size={18} /> },
    { id: 'diagnosis', label: lang === 'zh-CN' ? '简历诊断' : 'Diagnosis', icon: <Stethoscope size={18} /> },
    { id: 'polish', label: lang === 'zh-CN' ? '最终打磨' : 'Polish', icon: <Sparkles size={18} /> },
  ];

  const handleBack = () => {
    if (step === 'jd') setStep('dump');
    if (step === 'diagnosis') setStep('jd');
    if (step === 'polish') {
      setStep('diagnosis');
      setIsFinal(false);
    }
  };

  const t = (en: string, zh: string) => (lang === 'zh-CN' ? zh : en);

  const saveSettings = () => {
    const normalizedConfig: ApiConfig = {
      ...editingConfig,
      name: editingConfig.name.trim(),
      model: editingConfig.model.trim(),
      apiKey: editingConfig.apiKey.trim(),
      apiUrl: editingConfig.apiUrl.trim()
    };

    let newConfigs = [...apiConfigs];
    let nextActiveId = activeConfigId;
    if (normalizedConfig.id) {
      newConfigs = newConfigs.map(c => c.id === normalizedConfig.id ? normalizedConfig : c);
    } else {
      const newConfig = { ...normalizedConfig, id: Date.now().toString() };
      newConfigs.push(newConfig);
      nextActiveId = newConfig.id;
    }

    setApiConfigs(newConfigs);
    setActiveConfigId(nextActiveId);
    setEditingConfig(createEmptyConfig());
  };

  const activateConfig = (id: string) => {
    setActiveConfigId(id);
    const config = apiConfigs.find(c => c.id === id);
    if (config) {
      setEditingConfig(config);
    }
  };

  const deleteConfig = (id: string) => {
    const newConfigs = apiConfigs.filter(c => c.id !== id);
    setApiConfigs(newConfigs);
    if (newConfigs.length === 0) {
      setActiveConfigId('');
    } else if (activeConfigId === id) {
      setActiveConfigId(newConfigs[0].id);
    }
    if (editingConfig.id === id) {
      setEditingConfig(createEmptyConfig());
    }
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setTestMessage('');
    setTestSuccess(null);
    try {
      const result = await geminiService.testConnection(
        editingConfig.provider,
        editingConfig.apiKey.trim(),
        editingConfig.model.trim(),
        editingConfig.apiUrl.trim()
      );
      setTestSuccess(result.success);
      setTestMessage(result.message);
    } catch (error) {
      setTestSuccess(false);
      setTestMessage(error instanceof Error ? error.message : t('Connection failed', '连接失败'));
    } finally {
      setTestingConnection(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 relative overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-sky-50/50 to-transparent pointer-events-none" />
      <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] bg-sky-100/30 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-5%] w-[30%] h-[30%] bg-emerald-50/30 blur-[100px] rounded-full pointer-events-none" />

      {/* API Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              {/* Header */}
              <div className="p-10 pb-6 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xl shadow-slate-200">
                    <Key size={24} />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                      {t('API Configuration', 'API 配置')}
                    </h2>
                    <p className="text-slate-500 mt-1 text-sm font-light">
                      {t('Configure your AI API credentials', '配置您的 AI API 凭据')}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowSettings(false)}
                  className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-900"
                >
                  <X size={24} />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-10 space-y-10 custom-scrollbar">
                <div className="space-y-8">
                  {/* Config Name */}
                  <div className="space-y-3">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-1.5">
                      {t('Configuration Name', '配置名称')} <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="text"
                      value={editingConfig.name}
                      onChange={(e) => setEditingConfig({...editingConfig, name: e.target.value})}
                      placeholder={t('e.g.: Kimi Production Key', '例如：Kimi 生产环境 Key')}
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all text-slate-900 placeholder:text-slate-300 text-base shadow-inner"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    {/* Provider */}
                    <div className="space-y-3">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-1.5">
                        {t('Provider', '提供商')} <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <select 
                          value={editingConfig.provider}
                          onChange={(e) => {
                            const provider = e.target.value;
                            const preset = getProviderPreset(provider);
                            setEditingConfig({
                              ...editingConfig,
                              provider,
                              apiUrl: preset.defaultApiUrl,
                              model: preset.commonModels[0] || ''
                            });
                          }}
                          className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all text-slate-900 appearance-none cursor-pointer text-base shadow-inner"
                        >
                          {Object.keys(PROVIDER_PRESETS).map((providerName) => (
                            <option key={providerName} value={providerName}>{providerName}</option>
                          ))}
                        </select>
                        <ChevronDown size={20} className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      </div>
                    </div>

                    {/* API URL */}
                    <div className="space-y-3">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-1.5">
                        {t('API URL', 'API URL')} <span className="text-red-500">*</span>
                      </label>
                      <input 
                        type="text"
                        value={editingConfig.apiUrl}
                        onChange={(e) => setEditingConfig({...editingConfig, apiUrl: e.target.value})}
                          placeholder="https://api.example.com/v1"
                        className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all text-slate-900 placeholder:text-slate-300 text-base shadow-inner"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    {/* Model */}
                    <div className="space-y-3">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-1.5">
                        {t('Model', '模型')} <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <select 
                          value={isCustomModel ? '__custom__' : editingConfig.model}
                          onChange={(e) => {
                            const model = e.target.value;
                            if (model === '__custom__') {
                              setEditingConfig({...editingConfig, model: ''});
                              return;
                            }
                            setEditingConfig({...editingConfig, model});
                          }}
                          className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all text-slate-900 appearance-none cursor-pointer text-base shadow-inner"
                        >
                          {selectedProviderPreset.commonModels.map((model) => (
                            <option key={model} value={model}>{model}</option>
                          ))}
                          <option value="__custom__">{t('Custom model...', '自定义模型...')}</option>
                        </select>
                        <ChevronDown size={20} className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      </div>
                      {(isCustomModel || !editingConfig.model) && (
                        <input
                          type="text"
                          value={editingConfig.model}
                          onChange={(e) => setEditingConfig({...editingConfig, model: e.target.value})}
                          placeholder={t('Enter custom model name', '输入自定义模型名称')}
                          className="w-full mt-3 px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all text-slate-900 placeholder:text-slate-300 text-base shadow-inner"
                        />
                      )}
                    </div>

                    {/* API Key */}
                    <div className="space-y-3">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-1.5">
                        {t('API Key', 'API Key')} <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <input 
                          type={showApiKey ? "text" : "password"}
                          value={editingConfig.apiKey}
                          onChange={(e) => setEditingConfig({...editingConfig, apiKey: e.target.value})}
                          placeholder={t('Enter your API Key', '输入您的 API Key')}
                          className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-sky-100 focus:border-sky-400 outline-none transition-all text-slate-900 placeholder:text-slate-300 pr-14 text-base shadow-inner"
                        />
                        <button 
                          onClick={() => setShowApiKey(!showApiKey)}
                          className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 transition-colors"
                        >
                          {showApiKey ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <button 
                      onClick={handleTestConnection}
                      disabled={!editingConfig.apiKey.trim() || !editingConfig.model.trim() || !editingConfig.apiUrl.trim() || testingConnection}
                      className="flex items-center gap-2 px-6 py-3 bg-slate-50 text-slate-400 rounded-xl font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-slate-100 transition-all active:scale-[0.98]"
                    >
                      <Wifi size={16} />
                      {testingConnection ? t('Testing...', '测试中...') : t('Test Connection', '测试连接')}
                    </button>
                    <div className="flex gap-4">
                      {editingConfig.id && (
                        <button 
                          onClick={() => setEditingConfig({
                            ...createEmptyConfig()
                          })}
                          className="px-6 py-3 bg-slate-50 text-slate-600 rounded-xl font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-slate-100 transition-all active:scale-[0.98]"
                        >
                          {t('New', '新建')}
                        </button>
                      )}
                      <button 
                        onClick={saveSettings}
                        disabled={!editingConfig.name.trim() || !editingConfig.apiKey.trim() || !editingConfig.model.trim() || !editingConfig.apiUrl.trim()}
                        className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-[0.98] disabled:opacity-50"
                      >
                        {editingConfig.id ? t('Update', '更新') : t('Save', '保存')}
                      </button>
                    </div>
                  </div>
                  {testMessage && (
                    <p className={`text-xs ${testSuccess ? 'text-emerald-600' : 'text-red-500'}`}>
                      {testMessage}
                    </p>
                  )}
                </div>

                <div className="pt-10 border-t border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900 mb-6 uppercase tracking-widest">{t('Configured APIs', '已配置的 API')}</h3>
                  <div className="space-y-3">
                    {apiConfigs.length === 0 && (
                      <div className="p-5 border rounded-3xl bg-slate-50 border-slate-100 text-slate-500 text-sm">
                        {t('No configured APIs yet. Create one above.', '暂无已配置 API，请先在上方创建。')}
                      </div>
                    )}
                    {apiConfigs.map((config) => (
                      <div 
                        key={config.id} 
                        className={`p-5 border rounded-3xl flex items-center justify-between group transition-all duration-300 ${
                          activeConfigId === config.id 
                            ? 'bg-indigo-50/50 border-indigo-200 shadow-sm' 
                            : 'bg-slate-50 border-slate-100 hover:bg-white hover:shadow-md'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <button 
                            onClick={() => activateConfig(config.id)}
                            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 ${
                              activeConfigId === config.id 
                                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                                : 'bg-white text-slate-300 group-hover:text-slate-600'
                            }`}
                            title={t('Activate', '启用')}
                          >
                            <Wifi size={18} />
                          </button>
                          <div className="cursor-pointer" onClick={() => activateConfig(config.id)}>
                            <div className="flex items-center gap-3">
                              <span className="font-bold text-slate-900 text-sm">{config.name}</span>
                              <div className="flex gap-1.5">
                                <span className="px-2 py-0.5 bg-slate-200/50 text-slate-500 text-[8px] font-bold uppercase tracking-wider rounded">
                                  {config.provider}
                                </span>
                                {activeConfigId === config.id && (
                                  <span className="px-2 py-0.5 bg-indigo-600 text-white text-[8px] font-bold uppercase tracking-wider rounded shadow-sm">
                                    Active
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5 font-mono truncate max-w-[200px]">{config.model}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => setEditingConfig(config)}
                            className="p-2 text-slate-300 hover:text-slate-600 transition-colors"
                            title={t('Edit', '编辑')}
                          >
                            <Key size={16} />
                          </button>
                          <button 
                            onClick={() => deleteConfig(config.id)}
                            className="p-2 text-slate-300 hover:text-red-500 transition-colors"
                            title={t('Delete', '删除')}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
                <button 
                  onClick={() => setShowSettings(false)}
                  className="px-8 py-3 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-slate-50 transition-all active:scale-[0.98]"
                >
                  {t('Close', '关闭')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="bg-white/70 backdrop-blur-xl border-b border-slate-200/60 sticky top-0 z-50 no-print">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <motion.div 
            className="flex items-center gap-2"
            whileHover={{ scale: 1.02 }}
          >
            <div className="w-9 h-9 bg-slate-900 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-slate-200">C</div>
            <h1 className="text-xl font-bold tracking-tighter text-slate-900">CTRL OC</h1>
          </motion.div>

          <div className="flex items-center gap-4">
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/60">
              <button
                onClick={() => setLang('en-US')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  lang === 'en-US' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                EN
              </button>
              <button
                onClick={() => setLang('zh-CN')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  lang === 'zh-CN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                中文
              </button>
            </div>
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all"
              title={t('API Settings', 'API 设置')}
            >
              <Key size={20} />
            </button>
            {step !== 'dump' && (
              <button
                onClick={handleBack}
                className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all"
                title={t('Back', '返回')}
              >
                <ArrowLeft size={20} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-16 relative z-10">
        <motion.div 
          className="mb-12"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <div className="flex flex-wrap items-center gap-10 mb-8">
            <div className="inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full bg-sky-50 border border-sky-100 text-sm font-bold text-sky-600 uppercase tracking-[0.2em] shadow-sm">
              <Terminal size={16} />
              {t('Step', '步骤')} {steps.findIndex(s => s.id === step) + 1} / 4
            </div>

            {/* Progress Indicator Moved Here */}
            <nav className="flex items-center gap-8">
              {steps.map((s, idx) => (
                <div key={s.id} className="flex items-center gap-4">
                  <motion.div 
                    className={`step-indicator !w-10 !h-10 !text-xs !rounded-xl ${
                      step === s.id ? 'step-indicator-active' : 
                      steps.findIndex(x => x.id === step) > idx ? 'step-indicator-complete' : 
                      'step-indicator-pending'
                    }`}
                    initial={false}
                    animate={{
                      scale: step === s.id ? 1.1 : 1,
                    }}
                  >
                    {steps.findIndex(x => x.id === step) > idx ? <Check size={18} strokeWidth={4} /> : idx + 1}
                  </motion.div>
                  <span className={`text-xs font-bold uppercase tracking-[0.2em] ${
                    step === s.id ? 'text-slate-900' : 'text-slate-400'
                  }`}>
                    {s.label}
                  </span>
                  {idx < steps.length - 1 && <div className="w-6 h-px bg-slate-200" />}
                </div>
              ))}
            </nav>
          </div>
          <h1 className="text-5xl font-bold text-slate-900 tracking-tight mb-4">
            {steps.find(s => s.id === step)?.label}
          </h1>
          <div className="text-slate-500 text-xl max-w-2xl leading-relaxed font-light">
            {step === 'dump' && t("Start by dumping everything you've ever done. Don't worry about formatting, just get it all out.", "从倾倒你做过的所有事情开始。不要担心格式，全部写下来。")}
            {step === 'jd' && t("Paste the job description you're targeting. We'll find the perfect match between your skills and their needs.", "粘贴你目标职位的 JD。我们将寻找你的技能与他们需求之间的完美匹配。")}
            {step === 'diagnosis' && t("Here's why your resume might fail. Brutal honesty is the first step to success.", "这里是你的简历可能失败的原因。残酷的诚实是成功的第一步。")}
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 30, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -30, filter: "blur(10px)" }}
            transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
          >
            {step === 'dump' && (
              <Step1_Dump 
                lang={lang}
                onComplete={(doc) => {
                  setMasterDoc(doc);
                  setStep('jd');
                }} 
              />
            )}
            {step === 'jd' && masterDoc && (
              <Step2_JD 
                lang={lang}
                masterDoc={masterDoc}
                onComplete={(resumeText, jdText) => {
                  setResume(resumeText);
                  setJd(jdText);
                  setStep('diagnosis');
                }}
              />
            )}
            {step === 'diagnosis' && (
              <Step3_Diagnosis 
                lang={lang}
                resume={resume}
                jd={jd}
                onComplete={(newCritiques, finalResume) => {
                  setCritiques(newCritiques);
                  if (finalResume) {
                    setResume(finalResume);
                    setIsFinal(true);
                  } else {
                    setIsFinal(false);
                  }
                  setStep('polish');
                }}
              />
            )}
            {step === 'polish' && (
              <Step4_Polish 
                lang={lang}
                initialResume={resume}
                jd={jd}
                critiques={critiques}
                isFinal={isFinal}
                onBack={handleBack}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 py-8 bg-zinc-50">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <p className="text-zinc-400 text-sm">
            CTRL © 2026 — Built for those who take control of their career.
          </p>
        </div>
      </footer>
    </div>
  );
}
