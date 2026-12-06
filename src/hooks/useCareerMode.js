import { useAuth } from '../context/AuthContext';
import { useDemo } from '../context/DemoContext';

export function useCareerMode() {
  const demo = useDemo();
  const auth = useAuth();

  if (demo?.isDemo) {
    return {
      isDemo: true,
      prefix: '/demo',
      profile: demo.profile,
      academicSummary: demo.academicSummary,
      isAdmin: false,
      isConfigured: true,
      demo,
      auth,
    };
  }

  return {
    isDemo: false,
    prefix: '',
    profile: auth.profile,
    academicSummary: auth.academicSummary,
    isAdmin: auth.isAdmin,
    isConfigured: auth.isConfigured,
    demo: null,
    auth,
  };
}

