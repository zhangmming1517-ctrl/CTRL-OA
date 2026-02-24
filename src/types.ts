export interface Experience {
  id: string;
  title: string;
  company: string;
  period: string;
  description: string;
  achievements: string[];
}

export interface MasterDocument {
  personalInfo: {
    name: string;
    email: string;
    phone: string;
    links: string[];
  };
  experiences: Experience[];
  education: {
    school: string;
    degree: string;
    period: string;
  }[];
  skills: string[];
}

export interface Critique {
  level: 'Fatal' | 'Important' | 'Minor';
  message: string;
  advice: string;
}

export interface ResumeDraft {
  content: string;
  critiques: Critique[];
}

export type AppStep = 'dump' | 'jd' | 'diagnosis' | 'polish';

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

