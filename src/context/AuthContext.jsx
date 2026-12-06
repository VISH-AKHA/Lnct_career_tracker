import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [academicSummary, setAcademicSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId) => {
    if (!supabase || !userId) {
      setProfile(null);
      setAcademicSummary(null);
      return null;
    }

    // 1. Check Admin / TPO table first
    const { data: adminRow } = await supabase
      .from('admin_users')
      .select('*')
      .eq('id', userId)
      .eq('is_active', true)
      .maybeSingle();

    if (adminRow) {
      const adminProfile = { ...adminRow, role: 'admin' };
      setProfile(adminProfile);
      setAcademicSummary(null);
      return adminProfile;
    }

    // 2. Otherwise load Student record
    const { data: studentRow, error: studentError } = await supabase
      .from('students')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (studentError || !studentRow) {
      if (studentError) console.error('Error loading student profile:', studentError.message);
      setProfile(null);
      setAcademicSummary(null);
      return null;
    }

    const studentProfile = { ...studentRow, role: 'student' };
    setProfile(studentProfile);

    const { data: summary } = await supabase
      .from('student_academic_summary')
      .select('*')
      .eq('student_id', userId)
      .maybeSingle();
    setAcademicSummary(summary || null);

    return studentProfile;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const currentSession = data?.session ?? null;
      setSession(currentSession);
      if (currentSession?.user?.id) {
        await loadProfile(currentSession.user.id);
      }
      if (mounted) setLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user?.id) {
        await loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
        setAcademicSummary(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase is not configured. Check .env.local.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    let loadedProfile = null;
    if (data?.user?.id) {
      loadedProfile = await loadProfile(data.user.id);
    }
    return { ...data, profile: loadedProfile };
  };

  const signUpStudent = async ({
    email,
    password,
    full_name,
    enrollment_no,
    course,
    branch,
    admission_year,
    graduation_year,
    current_semester,
  }) => {
    if (!supabase) throw new Error('Supabase is not configured. Check .env.local.');
    const cleanEnrollment = enrollment_no?.trim().toUpperCase();
    if (!cleanEnrollment) {
      throw new Error('Enrollment number is required for student registration.');
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          full_name: full_name.trim(),
          enrollment_no: cleanEnrollment,
          course: course || 'B.Tech',
          branch,
          admission_year,
          graduation_year,
          current_semester,
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const requestPasswordReset = async (email) => {
    if (!supabase) throw new Error('Supabase is not configured. Check .env.local.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword) => {
    if (!supabase) throw new Error('Supabase is not configured. Check .env.local.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setAcademicSummary(null);
  };

  const updateProfile = async (updates) => {
    if (!supabase || !profile?.id) throw new Error('Not authenticated');
    if (profile.role !== 'student') throw new Error('Only student profiles can be edited here.');

    // Strip immutable identity/role fields before sending update
    const allowedFields = [
      'full_name',
      'course',
      'branch',
      'admission_year',
      'graduation_year',
      'current_semester',
      'active_backlogs',
      'phone',
      'bio',
      'linkedin_url',
      'github_url',
    ];
    const safeUpdates = {};
    for (const key of allowedFields) {
      if (updates[key] !== undefined) {
        safeUpdates[key] = updates[key];
      }
    }

    const { data, error } = await supabase
      .from('students')
      .update(safeUpdates)
      .eq('id', profile.id)
      .select()
      .single();
    if (error) throw error;

    await loadProfile(profile.id);
    return data;
  };

  const refreshProfile = async () => {
    if (session?.user?.id) {
      await loadProfile(session.user.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        academicSummary,
        loading,
        isConfigured: isSupabaseConfigured,
        isAdmin: profile?.role === 'admin',
        isStudent: profile?.role === 'student',
        signIn,
        signUpStudent,
        requestPasswordReset,
        updatePassword,
        signOut,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
