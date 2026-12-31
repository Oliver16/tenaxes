'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { User, Session, AuthError } from '@supabase/supabase-js'
import { supabase, Profile, Role } from '@/lib/supabase'
import { getUserRoles } from '@/lib/roles'

interface AuthContextType {
  user: User | null
  profile: Profile | null
  session: Session | null
  loading: boolean
  signUp: (email: string, password: string) => Promise<{ error: AuthError | null }>
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>
  requestPasswordReset: (email: string) => Promise<{ error: AuthError | null }>
  signOut: () => Promise<void>
  isAdmin: boolean
  roles: Role[]
  hasRole: (roleId: string) => boolean
  isModerator: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [roles, setRoles] = useState<Role[]>([])

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      if (session?.user) {
        fetchProfile(session.user.id)
      } else {
        setLoading(false)
      }
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoading(true)
      setSession(session)
      setUser(session?.user ?? null)
      if (session?.user) {
        setProfile(null)
        setRoles([])
        fetchProfile(session.user.id)
      } else {
        setProfile(null)
        setRoles([])
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const fetchProfile = async (userId: string) => {
    try {
      const [{ data, error }, userRoles] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        getUserRoles(userId)
      ])

      if (error) throw error
      setProfile(data || null)
      setRoles(userRoles)
    } catch (error) {
      console.error('Error fetching profile:', error)
      setProfile(null)
      setRoles([])
    } finally {
      setLoading(false)
    }
  }

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    return { error }
  }

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    return { error }
  }

  const requestPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/recovery`,
    })
    return { error }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const hasRoleCheck = (roleId: string) => {
    return roles.some(role => role.id === roleId)
  }

  const value = {
    user,
    profile,
    session,
    loading,
    signUp,
    signIn,
    requestPasswordReset,
    signOut,
    isAdmin: (profile?.is_admin ?? false) || hasRoleCheck('admin'),
    roles,
    hasRole: hasRoleCheck,
    isModerator: hasRoleCheck('admin') || hasRoleCheck('moderator'),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
