'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClientSupabaseClient } from '@/lib/supabase'

export default function AuthCallbackPage() {
  const router = useRouter()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('Processing your sign in...')

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        const supabase = createClientSupabaseClient()
        
        // Wait a moment for Supabase to process the auth callback
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        // Get the current session
        const { data, error } = await supabase.auth.getSession()
        
        if (error) {
          console.error('Auth session error:', error)
          setStatus('error')
          setMessage('Sign in failed. Please try again.')
          return
        }

        if (data.session?.user) {
          const user = data.session.user
          
          // Create or update profile
          const { error: profileError } = await supabase
            .from('profiles')
            .upsert({
              id: user.id,
              email: user.email!,
              display_name: user.user_metadata?.display_name || null,
              updated_at: new Date().toISOString()
            })

          if (profileError) {
            console.error('Profile error details:', profileError)
            setStatus('error')
            setMessage(`Profile error: ${profileError.message}`)
            return
          }

          setStatus('success')
          setMessage('Successfully signed in! Redirecting...')
          
          // Redirect after short delay
          setTimeout(() => {
            router.push('/recipes')
          }, 1500)
        } else {
          setStatus('error')
          setMessage('No session found. Please try signing in again.')
        }
      } catch (error) {
        console.error('Callback error:', error)
        setStatus('error')
        setMessage('Something went wrong. Please try again.')
      }
    }

    handleAuthCallback()
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full text-center">
        <div className="card">
          <div className="text-4xl mb-4">
            {status === 'loading' && '⏳'}
            {status === 'success' && '✅'}
            {status === 'error' && '❌'}
          </div>
          
          <h2 className="text-2xl font-bold mb-2">
            {status === 'loading' && 'Signing you in...'}
            {status === 'success' && 'Welcome!'}
            {status === 'error' && 'Oops!'}
          </h2>
          
          <p className="text-gray-600 mb-4">{message}</p>
          
          {status === 'error' && (
            <a href="/login" className="btn-primary">
              Try Again
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
